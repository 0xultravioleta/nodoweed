import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { BlockchainService } from '../blockchain/blockchain.service';
import { CreateBatchDto } from './dto/create-batch.dto';
import { BatchType } from '@prisma/client';

@Injectable()
export class BatchesService {
  constructor(
    private prisma: PrismaService,
    private blockchain: BlockchainService,
  ) {}

  async create(dto: CreateBatchDto) {
    if (!this.blockchain.batchToken) {
      throw new Error('Batch token contract not configured');
    }

    const tx = await this.blockchain.batchToken.createBatch(
      dto.batchType,
      dto.geneticId,
      dto.metadataHash || '0x' + '0'.repeat(64),
      dto.amount,
      dto.parentBatchId || 0,
    );

    const receipt = await tx.wait();

    // Extract batch ID from event
    const event = receipt.logs.find((log: any) => {
      try {
        const parsed = this.blockchain.batchToken!.interface.parseLog(log);
        return parsed?.name === 'BatchCreated';
      } catch {
        return false;
      }
    });

    const parsed = this.blockchain.batchToken.interface.parseLog(event);
    const batchId = Number(parsed?.args[0]);

    // Map enum to Prisma type
    const batchTypeMap: Record<number, BatchType> = {
      0: 'SEED',
      1: 'CLONE',
      2: 'CROP',
      3: 'HARVEST',
      4: 'INFLORESCENCE',
      5: 'EXTRACT_VHO',
      6: 'EXTRACT_RCO',
      7: 'EXTRACT_RESIN',
      8: 'CRUDE_OIL',
      9: 'DISTILLATE',
      10: 'ISOLATE',
      11: 'PRODUCT_MEDICINAL',
      12: 'PRODUCT_INDUSTRIAL',
    };

    const batch = await this.prisma.batch.create({
      data: {
        batchId,
        batchType: batchTypeMap[dto.batchType],
        geneticId: dto.geneticId,
        metadataHash: dto.metadataHash,
        creatorAddress: dto.creatorAddress,
        amount: BigInt(dto.amount),
        parentBatchId: dto.parentBatchId,
        weightGrams: dto.weightGrams,
        txHash: receipt.hash,
        blockNumber: receipt.blockNumber,
      },
    });

    return batch;
  }

  async findAll(params?: { geneticId?: string; batchType?: string }) {
    const where: any = {};

    if (params?.geneticId) {
      where.geneticId = params.geneticId;
    }
    if (params?.batchType) {
      where.batchType = params.batchType;
    }

    return this.prisma.batch.findMany({
      where,
      include: {
        genetic: true,
        certification: true,
        labTests: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(batchId: number) {
    const batch = await this.prisma.batch.findUnique({
      where: { batchId },
      include: {
        genetic: true,
        certification: true,
        labTests: {
          orderBy: { sampleIndex: 'asc' },
        },
        dispensations: {
          take: 10,
          orderBy: { dispensedAt: 'desc' },
        },
      },
    });

    if (!batch) {
      throw new NotFoundException(`Batch ${batchId} not found`);
    }

    return batch;
  }
}
