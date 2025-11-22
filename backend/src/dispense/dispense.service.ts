import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { BlockchainService } from '../blockchain/blockchain.service';
import { DispenseDto } from './dto/dispense.dto';
import { ethers } from 'ethers';

@Injectable()
export class DispenseService {
  constructor(
    private prisma: PrismaService,
    private blockchain: BlockchainService,
  ) {}

  async dispense(dto: DispenseDto) {
    if (!this.blockchain.ongDispense) {
      throw new Error('Dispense contract not configured');
    }

    // Check dispensability first
    const [canDispense, reason] = await this.blockchain.ongDispense.checkDispensability(
      dto.patientIdHash,
      dto.batchId,
    );

    if (!canDispense) {
      throw new BadRequestException(`Cannot dispense: ${reason}`);
    }

    const metadataHash = dto.metadataHash
      ? ethers.keccak256(ethers.toUtf8Bytes(dto.metadataHash))
      : ethers.ZeroHash;

    const tx = await this.blockchain.ongDispense.dispense(
      dto.patientIdHash,
      dto.batchId,
      dto.amount,
      metadataHash,
    );

    const receipt = await tx.wait();

    // Extract dispensation ID from event
    const event = receipt.logs.find((log: any) => {
      try {
        const parsed = this.blockchain.ongDispense!.interface.parseLog(log);
        return parsed?.name === 'ProductDispensed';
      } catch {
        return false;
      }
    });

    const parsed = this.blockchain.ongDispense.interface.parseLog(event);
    const dispensationId = Number(parsed?.args[0]);
    const chemotype = Number(parsed?.args[4]);

    const dispensation = await this.prisma.dispensation.create({
      data: {
        dispensationId,
        patientIdHash: dto.patientIdHash,
        batchId: dto.batchId,
        amount: BigInt(dto.amount),
        chemotype,
        dispensedBy: dto.dispensedBy,
        metadataHash: dto.metadataHash,
        txHash: receipt.hash,
        blockNumber: receipt.blockNumber,
      },
    });

    return { dispensation, txHash: receipt.hash };
  }

  async checkDispensability(patientIdHash: string, batchId: number) {
    if (!this.blockchain.ongDispense) {
      throw new Error('Dispense contract not configured');
    }

    const [canDispense, reason] = await this.blockchain.ongDispense.checkDispensability(
      patientIdHash,
      batchId,
    );

    return { canDispense, reason };
  }

  async getAvailableProducts(patientIdHash: string) {
    // Get prescription
    const prescription = await this.prisma.prescription.findUnique({
      where: { patientIdHash },
    });

    if (!prescription || !prescription.active) {
      return [];
    }

    // Get certified batches of matching chemotype
    const batches = await this.prisma.batch.findMany({
      where: {
        certification: {
          status: 'CERTIFIED',
        },
        genetic: {
          chemotype: prescription.chemotypeAllowed,
        },
      },
      include: {
        genetic: true,
        certification: true,
      },
    });

    return batches;
  }

  async getPatientDispensations(patientIdHash: string) {
    return this.prisma.dispensation.findMany({
      where: { patientIdHash },
      include: {
        batch: {
          include: {
            genetic: true,
          },
        },
      },
      orderBy: { dispensedAt: 'desc' },
    });
  }
}
