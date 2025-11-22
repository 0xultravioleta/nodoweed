import { Module } from '@nestjs/common';
import { GeneticsController } from './genetics.controller';
import { GeneticsService } from './genetics.service';

@Module({
  controllers: [GeneticsController],
  providers: [GeneticsService],
  exports: [GeneticsService],
})
export class GeneticsModule {}
