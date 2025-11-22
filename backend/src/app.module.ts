import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { BlockchainModule } from './blockchain/blockchain.module';
import { GeneticsModule } from './genetics/genetics.module';
import { BatchesModule } from './batches/batches.module';
import { LabTestsModule } from './labtests/labtests.module';
import { CertificationsModule } from './certifications/certifications.module';
import { PrescriptionsModule } from './prescriptions/prescriptions.module';
import { DispenseModule } from './dispense/dispense.module';
import { IndexerModule } from './indexer/indexer.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    PrismaModule,
    BlockchainModule,
    GeneticsModule,
    BatchesModule,
    LabTestsModule,
    CertificationsModule,
    PrescriptionsModule,
    DispenseModule,
    IndexerModule,
  ],
})
export class AppModule {}
