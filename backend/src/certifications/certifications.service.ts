import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { BlockchainService } from '../blockchain/blockchain.service';

@Injectable()
export class CertificationsService {
  constructor(
    private prisma: PrismaService,
    private blockchain: BlockchainService,
  ) {}

  async certify(batchId: number, notes?: string) {
    if (!this.blockchain.certificationRegistry) {
      throw new Error('Certification registry contract not configured');
    }

    const tx = await this.blockchain.certificationRegistry.certifyBatch(
      batchId,
      notes || '',
    );

    const receipt = await tx.wait();

    // Check if certified or marked inconsistent
    const certifiedEvent = receipt.logs.find((log: any) => {
      try {
        const parsed = this.blockchain.certificationRegistry!.interface.parseLog(log);
        return parsed?.name === 'BatchCertified';
      } catch {
        return false;
      }
    });

    const inconsistentEvent = receipt.logs.find((log: any) => {
      try {
        const parsed = this.blockchain.certificationRegistry!.interface.parseLog(log);
        return parsed?.name === 'BatchMarkedInconsistent';
      } catch {
        return false;
      }
    });

    let certification;

    if (certifiedEvent) {
      const parsed = this.blockchain.certificationRegistry.interface.parseLog(certifiedEvent);
      certification = await this.prisma.certification.upsert({
        where: { batchId },
        create: {
          batchId,
          status: 'CERTIFIED',
          thcCertified: Number(parsed?.args[1]),
          cbdCertified: Number(parsed?.args[2]),
          testCount: Number(parsed?.args[3]),
          certifiedBy: parsed?.args[4],
          notes,
          txHash: receipt.hash,
          blockNumber: receipt.blockNumber,
        },
        update: {
          status: 'CERTIFIED',
          thcCertified: Number(parsed?.args[1]),
          cbdCertified: Number(parsed?.args[2]),
          testCount: Number(parsed?.args[3]),
          certifiedBy: parsed?.args[4],
          notes,
          txHash: receipt.hash,
        },
      });
    } else if (inconsistentEvent) {
      const parsed = this.blockchain.certificationRegistry.interface.parseLog(inconsistentEvent);
      certification = await this.prisma.certification.upsert({
        where: { batchId },
        create: {
          batchId,
          status: 'INCONSISTENT',
          testCount: 0,
          notes: `THC variance too high: ${Number(parsed?.args[1]) / 10}% - ${Number(parsed?.args[2]) / 10}%`,
          txHash: receipt.hash,
          blockNumber: receipt.blockNumber,
        },
        update: {
          status: 'INCONSISTENT',
          notes: `THC variance too high: ${Number(parsed?.args[1]) / 10}% - ${Number(parsed?.args[2]) / 10}%`,
          txHash: receipt.hash,
        },
      });
    }

    return { certification, txHash: receipt.hash };
  }

  async findOne(batchId: number) {
    const certification = await this.prisma.certification.findUnique({
      where: { batchId },
      include: {
        batch: {
          include: {
            genetic: true,
            labTests: true,
          },
        },
      },
    });

    if (!certification) {
      throw new NotFoundException(`Certification for batch ${batchId} not found`);
    }

    return certification;
  }

  async findAll() {
    return this.prisma.certification.findMany({
      include: {
        batch: {
          include: {
            genetic: true,
          },
        },
      },
      orderBy: { certifiedAt: 'desc' },
    });
  }
}
