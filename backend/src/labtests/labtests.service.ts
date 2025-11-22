import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { BlockchainService } from '../blockchain/blockchain.service';
import { CreateLabTestDto } from './dto/create-labtest.dto';
import { ethers } from 'ethers';

@Injectable()
export class LabTestsService {
  constructor(
    private prisma: PrismaService,
    private blockchain: BlockchainService,
  ) {}

  async create(dto: CreateLabTestDto) {
    if (!this.blockchain.labTestRegistry) {
      throw new Error('Lab test registry contract not configured');
    }

    const reportHash = dto.reportHash
      ? ethers.keccak256(ethers.toUtf8Bytes(dto.reportHash))
      : ethers.ZeroHash;

    const tx = await this.blockchain.labTestRegistry.registerTest(
      dto.batchId,
      reportHash,
      dto.thcTotal,
      dto.cbdTotal,
      dto.sampleIndex,
      dto.sampleWeight || 0,
    );

    const receipt = await tx.wait();

    // Extract test ID from event
    const event = receipt.logs.find((log: any) => {
      try {
        const parsed = this.blockchain.labTestRegistry!.interface.parseLog(log);
        return parsed?.name === 'LabTestRegistered';
      } catch {
        return false;
      }
    });

    const parsed = this.blockchain.labTestRegistry.interface.parseLog(event);
    const testId = Number(parsed?.args[0]);

    const labTest = await this.prisma.labTest.create({
      data: {
        testId,
        batchId: dto.batchId,
        labAddress: dto.labAddress,
        reportHash: dto.reportHash,
        thcTotal: dto.thcTotal,
        cbdTotal: dto.cbdTotal,
        sampleIndex: dto.sampleIndex,
        sampleWeight: dto.sampleWeight,
        txHash: receipt.hash,
        blockNumber: receipt.blockNumber,
      },
    });

    return labTest;
  }

  async findByBatch(batchId: number) {
    return this.prisma.labTest.findMany({
      where: { batchId },
      orderBy: { sampleIndex: 'asc' },
    });
  }

  async getStats(batchId: number) {
    const tests = await this.prisma.labTest.findMany({
      where: { batchId },
    });

    if (tests.length === 0) {
      return { min: 0, max: 0, avg: 0, count: 0 };
    }

    const thcValues = tests.map((t) => t.thcTotal);
    const min = Math.min(...thcValues);
    const max = Math.max(...thcValues);
    const avg = Math.round(thcValues.reduce((a, b) => a + b, 0) / tests.length);

    return { min, max, avg, count: tests.length };
  }
}
