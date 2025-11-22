import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { BlockchainService } from '../blockchain/blockchain.service';
import { ethers } from 'ethers';

@Injectable()
export class IndexerService implements OnModuleInit {
  private readonly logger = new Logger(IndexerService.name);
  private isRunning = false;
  private pollInterval: number;

  constructor(
    private configService: ConfigService,
    private prisma: PrismaService,
    private blockchain: BlockchainService,
  ) {
    this.pollInterval = this.configService.get<number>('INDEXER_POLL_INTERVAL') || 5000;
  }

  async onModuleInit() {
    // Start indexer in background
    this.startIndexer();
  }

  async startIndexer() {
    if (this.isRunning) return;

    this.isRunning = true;
    this.logger.log('Starting event indexer...');

    while (this.isRunning) {
      try {
        await this.indexEvents();
      } catch (error) {
        this.logger.error('Indexer error:', error);
      }

      await this.sleep(this.pollInterval);
    }
  }

  stopIndexer() {
    this.isRunning = false;
  }

  private async indexEvents() {
    const currentBlock = await this.blockchain.getProvider().getBlockNumber();

    // Index each contract's events
    await Promise.all([
      this.indexGeneticsEvents(currentBlock),
      this.indexBatchEvents(currentBlock),
      this.indexLabTestEvents(currentBlock),
      this.indexCertificationEvents(currentBlock),
      this.indexPrescriptionEvents(currentBlock),
      this.indexDispenseEvents(currentBlock),
    ]);
  }

  private async getLastBlock(contractName: string): Promise<number> {
    const state = await this.prisma.syncState.findUnique({
      where: { contractName },
    });

    if (state) {
      return state.lastBlock;
    }

    const startBlock = this.configService.get<number>('INDEXER_START_BLOCK') || 0;
    return startBlock;
  }

  private async updateLastBlock(contractName: string, blockNumber: number) {
    await this.prisma.syncState.upsert({
      where: { contractName },
      create: { contractName, lastBlock: blockNumber },
      update: { lastBlock: blockNumber },
    });
  }

  private async indexGeneticsEvents(currentBlock: number) {
    if (!this.blockchain.geneticsRegistry) return;

    const contractName = 'GeneticsRegistry';
    const lastBlock = await this.getLastBlock(contractName);

    if (lastBlock >= currentBlock) return;

    const filter = this.blockchain.geneticsRegistry.filters.GeneticRegistered();
    const events = await this.blockchain.geneticsRegistry.queryFilter(
      filter,
      lastBlock + 1,
      currentBlock,
    );

    for (const event of events) {
      const args = (event as ethers.EventLog).args;
      await this.prisma.genetic.upsert({
        where: { geneticId: args[0] },
        create: {
          geneticId: args[0],
          breederAddress: args[1],
          name: args[2],
          chemotype: Number(args[3]),
          countryCode: args[4],
          status: 'PENDING',
          txHash: event.transactionHash,
          blockNumber: event.blockNumber,
        },
        update: {},
      });

      this.logger.log(`Indexed GeneticRegistered: ${args[2]}`);
    }

    // Index status updates
    const statusFilter = this.blockchain.geneticsRegistry.filters.GeneticStatusUpdated();
    const statusEvents = await this.blockchain.geneticsRegistry.queryFilter(
      statusFilter,
      lastBlock + 1,
      currentBlock,
    );

    for (const event of statusEvents) {
      const args = (event as ethers.EventLog).args;
      const statusMap: Record<number, 'PENDING' | 'APPROVED' | 'REJECTED'> = {
        0: 'PENDING',
        1: 'APPROVED',
        2: 'REJECTED',
      };

      await this.prisma.genetic.update({
        where: { geneticId: args[0] },
        data: { status: statusMap[Number(args[2])] },
      });

      this.logger.log(`Indexed GeneticStatusUpdated: ${args[0]} -> ${statusMap[Number(args[2])]}`);
    }

    await this.updateLastBlock(contractName, currentBlock);
  }

  private async indexBatchEvents(currentBlock: number) {
    if (!this.blockchain.batchToken) return;

    const contractName = 'BatchToken';
    const lastBlock = await this.getLastBlock(contractName);

    if (lastBlock >= currentBlock) return;

    const filter = this.blockchain.batchToken.filters.BatchCreated();
    const events = await this.blockchain.batchToken.queryFilter(
      filter,
      lastBlock + 1,
      currentBlock,
    );

    const batchTypeMap: Record<number, string> = {
      0: 'SEED', 1: 'CLONE', 2: 'CROP', 3: 'HARVEST', 4: 'INFLORESCENCE',
      5: 'EXTRACT_VHO', 6: 'EXTRACT_RCO', 7: 'EXTRACT_RESIN', 8: 'CRUDE_OIL',
      9: 'DISTILLATE', 10: 'ISOLATE', 11: 'PRODUCT_MEDICINAL', 12: 'PRODUCT_INDUSTRIAL',
    };

    for (const event of events) {
      const args = (event as ethers.EventLog).args;

      try {
        await this.prisma.batch.upsert({
          where: { batchId: Number(args[0]) },
          create: {
            batchId: Number(args[0]),
            batchType: batchTypeMap[Number(args[1])] as any,
            geneticId: args[2],
            creatorAddress: args[3],
            amount: BigInt(args[4].toString()),
            parentBatchId: Number(args[5]) || null,
            txHash: event.transactionHash,
            blockNumber: event.blockNumber,
          },
          update: {},
        });

        this.logger.log(`Indexed BatchCreated: #${args[0]}`);
      } catch (error) {
        this.logger.warn(`Failed to index batch ${args[0]}: ${error}`);
      }
    }

    await this.updateLastBlock(contractName, currentBlock);
  }

  private async indexLabTestEvents(currentBlock: number) {
    if (!this.blockchain.labTestRegistry) return;

    const contractName = 'LabTestRegistry';
    const lastBlock = await this.getLastBlock(contractName);

    if (lastBlock >= currentBlock) return;

    const filter = this.blockchain.labTestRegistry.filters.LabTestRegistered();
    const events = await this.blockchain.labTestRegistry.queryFilter(
      filter,
      lastBlock + 1,
      currentBlock,
    );

    for (const event of events) {
      const args = (event as ethers.EventLog).args;

      try {
        await this.prisma.labTest.upsert({
          where: { testId: Number(args[0]) },
          create: {
            testId: Number(args[0]),
            batchId: Number(args[1]),
            labAddress: args[2],
            thcTotal: Number(args[3]),
            cbdTotal: Number(args[4]),
            sampleIndex: Number(args[5]),
            reportHash: '',
            txHash: event.transactionHash,
            blockNumber: event.blockNumber,
          },
          update: {},
        });

        this.logger.log(`Indexed LabTestRegistered: #${args[0]} for batch #${args[1]}`);
      } catch (error) {
        this.logger.warn(`Failed to index lab test ${args[0]}: ${error}`);
      }
    }

    await this.updateLastBlock(contractName, currentBlock);
  }

  private async indexCertificationEvents(currentBlock: number) {
    if (!this.blockchain.certificationRegistry) return;

    const contractName = 'CertificationRegistry';
    const lastBlock = await this.getLastBlock(contractName);

    if (lastBlock >= currentBlock) return;

    // Index certified batches
    const certifiedFilter = this.blockchain.certificationRegistry.filters.BatchCertified();
    const certifiedEvents = await this.blockchain.certificationRegistry.queryFilter(
      certifiedFilter,
      lastBlock + 1,
      currentBlock,
    );

    for (const event of certifiedEvents) {
      const args = (event as ethers.EventLog).args;

      await this.prisma.certification.upsert({
        where: { batchId: Number(args[0]) },
        create: {
          batchId: Number(args[0]),
          status: 'CERTIFIED',
          thcCertified: Number(args[1]),
          cbdCertified: Number(args[2]),
          testCount: Number(args[3]),
          certifiedBy: args[4],
          txHash: event.transactionHash,
          blockNumber: event.blockNumber,
        },
        update: {
          status: 'CERTIFIED',
          thcCertified: Number(args[1]),
          cbdCertified: Number(args[2]),
        },
      });

      this.logger.log(`Indexed BatchCertified: #${args[0]}`);
    }

    // Index inconsistent batches
    const inconsistentFilter = this.blockchain.certificationRegistry.filters.BatchMarkedInconsistent();
    const inconsistentEvents = await this.blockchain.certificationRegistry.queryFilter(
      inconsistentFilter,
      lastBlock + 1,
      currentBlock,
    );

    for (const event of inconsistentEvents) {
      const args = (event as ethers.EventLog).args;

      await this.prisma.certification.upsert({
        where: { batchId: Number(args[0]) },
        create: {
          batchId: Number(args[0]),
          status: 'INCONSISTENT',
          testCount: 0,
          txHash: event.transactionHash,
          blockNumber: event.blockNumber,
        },
        update: { status: 'INCONSISTENT' },
      });

      this.logger.log(`Indexed BatchMarkedInconsistent: #${args[0]}`);
    }

    await this.updateLastBlock(contractName, currentBlock);
  }

  private async indexPrescriptionEvents(currentBlock: number) {
    if (!this.blockchain.prescriptionRegistry) return;

    const contractName = 'PrescriptionRegistry';
    const lastBlock = await this.getLastBlock(contractName);

    if (lastBlock >= currentBlock) return;

    const filter = this.blockchain.prescriptionRegistry.filters.PrescriptionIssued();
    const events = await this.blockchain.prescriptionRegistry.queryFilter(
      filter,
      lastBlock + 1,
      currentBlock,
    );

    for (const event of events) {
      const args = (event as ethers.EventLog).args;

      await this.prisma.prescription.upsert({
        where: { patientIdHash: args[0] },
        create: {
          patientIdHash: args[0],
          chemotypeAllowed: Number(args[1]),
          validFrom: new Date(Number(args[2]) * 1000),
          validUntil: new Date(Number(args[3]) * 1000),
          active: true,
          issuedBy: args[4],
          txHash: event.transactionHash,
          blockNumber: event.blockNumber,
        },
        update: {
          chemotypeAllowed: Number(args[1]),
          validUntil: new Date(Number(args[3]) * 1000),
          active: true,
        },
      });

      this.logger.log(`Indexed PrescriptionIssued: ${args[0].slice(0, 10)}...`);
    }

    // Index revocations
    const revokeFilter = this.blockchain.prescriptionRegistry.filters.PrescriptionRevoked();
    const revokeEvents = await this.blockchain.prescriptionRegistry.queryFilter(
      revokeFilter,
      lastBlock + 1,
      currentBlock,
    );

    for (const event of revokeEvents) {
      const args = (event as ethers.EventLog).args;

      await this.prisma.prescription.update({
        where: { patientIdHash: args[0] },
        data: { active: false },
      });

      this.logger.log(`Indexed PrescriptionRevoked: ${args[0].slice(0, 10)}...`);
    }

    await this.updateLastBlock(contractName, currentBlock);
  }

  private async indexDispenseEvents(currentBlock: number) {
    if (!this.blockchain.ongDispense) return;

    const contractName = 'OngDispense';
    const lastBlock = await this.getLastBlock(contractName);

    if (lastBlock >= currentBlock) return;

    const filter = this.blockchain.ongDispense.filters.ProductDispensed();
    const events = await this.blockchain.ongDispense.queryFilter(
      filter,
      lastBlock + 1,
      currentBlock,
    );

    for (const event of events) {
      const args = (event as ethers.EventLog).args;

      try {
        await this.prisma.dispensation.upsert({
          where: { dispensationId: Number(args[0]) },
          create: {
            dispensationId: Number(args[0]),
            patientIdHash: args[1],
            batchId: Number(args[2]),
            amount: BigInt(args[3].toString()),
            chemotype: Number(args[4]),
            dispensedBy: args[5],
            txHash: event.transactionHash,
            blockNumber: event.blockNumber,
          },
          update: {},
        });

        this.logger.log(`Indexed ProductDispensed: #${args[0]}`);
      } catch (error) {
        this.logger.warn(`Failed to index dispensation ${args[0]}: ${error}`);
      }
    }

    await this.updateLastBlock(contractName, currentBlock);
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
