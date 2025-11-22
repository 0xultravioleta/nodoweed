import { Module } from '@nestjs/common';
import { DispenseController } from './dispense.controller';
import { DispenseService } from './dispense.service';

@Module({
  controllers: [DispenseController],
  providers: [DispenseService],
  exports: [DispenseService],
})
export class DispenseModule {}
