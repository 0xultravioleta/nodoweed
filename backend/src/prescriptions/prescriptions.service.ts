import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { BlockchainService } from '../blockchain/blockchain.service';
import { CreatePrescriptionDto } from './dto/create-prescription.dto';

@Injectable()
export class PrescriptionsService {
  constructor(
    private prisma: PrismaService,
    private blockchain: BlockchainService,
  ) {}

  async create(dto: CreatePrescriptionDto) {
    if (!this.blockchain.prescriptionRegistry) {
      throw new Error('Prescription registry contract not configured');
    }

    // Hash patient ID (in production, use a secure salt stored separately)
    const patientIdHash = this.blockchain.hashPatientId(dto.patientId, dto.salt || 'default-salt');

    const validFrom = Math.floor(new Date(dto.validFrom).getTime() / 1000);
    const validUntil = Math.floor(new Date(dto.validUntil).getTime() / 1000);

    const tx = await this.blockchain.prescriptionRegistry.issuePrescription(
      patientIdHash,
      dto.chemotypeAllowed,
      validFrom,
      validUntil,
    );

    const receipt = await tx.wait();

    const prescription = await this.prisma.prescription.upsert({
      where: { patientIdHash },
      create: {
        patientIdHash,
        chemotypeAllowed: dto.chemotypeAllowed,
        validFrom: new Date(dto.validFrom),
        validUntil: new Date(dto.validUntil),
        active: true,
        issuedBy: dto.issuedBy,
        txHash: receipt.hash,
        blockNumber: receipt.blockNumber,
      },
      update: {
        chemotypeAllowed: dto.chemotypeAllowed,
        validFrom: new Date(dto.validFrom),
        validUntil: new Date(dto.validUntil),
        active: true,
        txHash: receipt.hash,
      },
    });

    return { prescription, patientIdHash, txHash: receipt.hash };
  }

  async revoke(patientIdHash: string) {
    if (!this.blockchain.prescriptionRegistry) {
      throw new Error('Prescription registry contract not configured');
    }

    const tx = await this.blockchain.prescriptionRegistry.revokePrescription(patientIdHash);
    const receipt = await tx.wait();

    const prescription = await this.prisma.prescription.update({
      where: { patientIdHash },
      data: { active: false },
    });

    return { prescription, txHash: receipt.hash };
  }

  async findOne(patientIdHash: string) {
    const prescription = await this.prisma.prescription.findUnique({
      where: { patientIdHash },
      include: {
        dispensations: {
          take: 10,
          orderBy: { dispensedAt: 'desc' },
        },
      },
    });

    if (!prescription) {
      throw new NotFoundException(`Prescription not found`);
    }

    return prescription;
  }

  async checkAccess(patientIdHash: string, chemotype: number) {
    if (!this.blockchain.prescriptionRegistry) {
      throw new Error('Prescription registry contract not configured');
    }

    const canAccess = await this.blockchain.prescriptionRegistry.canAccessChemotype(
      patientIdHash,
      chemotype,
    );

    return { canAccess, patientIdHash, chemotype };
  }
}
