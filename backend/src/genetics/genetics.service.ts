import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { BlockchainService } from '../blockchain/blockchain.service';
import { CreateGeneticDto } from './dto/create-genetic.dto';
import { ethers } from 'ethers';

@Injectable()
export class GeneticsService {
  constructor(
    private prisma: PrismaService,
    private blockchain: BlockchainService,
  ) {}

  async create(dto: CreateGeneticDto) {
    if (!this.blockchain.geneticsRegistry) {
      throw new Error('Genetics registry contract not configured');
    }

    // Call smart contract
    const inaseCertHash = dto.inaseCertHash
      ? ethers.keccak256(ethers.toUtf8Bytes(dto.inaseCertHash))
      : ethers.ZeroHash;

    const tx = await this.blockchain.geneticsRegistry.registerGenetic(
      dto.name,
      dto.chemotype,
      dto.countryCode,
      inaseCertHash,
    );

    const receipt = await tx.wait();

    // Extract genetic ID from event
    const event = receipt.logs.find((log: any) => {
      try {
        const parsed = this.blockchain.geneticsRegistry!.interface.parseLog(log);
        return parsed?.name === 'GeneticRegistered';
      } catch {
        return false;
      }
    });

    const parsed = this.blockchain.geneticsRegistry.interface.parseLog(event);
    const geneticId = parsed?.args[0];

    // Save to database
    const genetic = await this.prisma.genetic.create({
      data: {
        geneticId: geneticId,
        breederAddress: dto.breederAddress,
        name: dto.name,
        chemotype: dto.chemotype,
        countryCode: dto.countryCode,
        inaseCertHash: dto.inaseCertHash,
        txHash: receipt.hash,
        blockNumber: receipt.blockNumber,
      },
    });

    return genetic;
  }

  async findAll(params?: { status?: string; chemotype?: number }) {
    const where: any = {};

    if (params?.status) {
      where.status = params.status;
    }
    if (params?.chemotype) {
      where.chemotype = params.chemotype;
    }

    return this.prisma.genetic.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(geneticId: string) {
    const genetic = await this.prisma.genetic.findUnique({
      where: { geneticId },
      include: {
        batches: {
          take: 10,
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!genetic) {
      throw new NotFoundException(`Genetic ${geneticId} not found`);
    }

    return genetic;
  }

  async approve(geneticId: string) {
    if (!this.blockchain.geneticsRegistry) {
      throw new Error('Genetics registry contract not configured');
    }

    const tx = await this.blockchain.geneticsRegistry.approveGenetic(geneticId);
    const receipt = await tx.wait();

    const genetic = await this.prisma.genetic.update({
      where: { geneticId },
      data: { status: 'APPROVED' },
    });

    return { genetic, txHash: receipt.hash };
  }

  async reject(geneticId: string) {
    if (!this.blockchain.geneticsRegistry) {
      throw new Error('Genetics registry contract not configured');
    }

    const tx = await this.blockchain.geneticsRegistry.rejectGenetic(geneticId);
    const receipt = await tx.wait();

    const genetic = await this.prisma.genetic.update({
      where: { geneticId },
      data: { status: 'REJECTED' },
    });

    return { genetic, txHash: receipt.hash };
  }
}
