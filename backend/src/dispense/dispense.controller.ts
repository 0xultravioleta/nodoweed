import { Controller, Get, Post, Param, Body, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { DispenseService } from './dispense.service';
import { DispenseDto } from './dto/dispense.dto';

@ApiTags('dispense')
@Controller('dispense')
export class DispenseController {
  constructor(private readonly dispenseService: DispenseService) {}

  @Post()
  @ApiOperation({ summary: 'Dispense a product to a patient (ONG role)' })
  async dispense(@Body() dto: DispenseDto) {
    return this.dispenseService.dispense(dto);
  }

  @Get('check')
  @ApiOperation({ summary: 'Check if a product can be dispensed to a patient' })
  @ApiQuery({ name: 'patientIdHash', type: String })
  @ApiQuery({ name: 'batchId', type: Number })
  async checkDispensability(
    @Query('patientIdHash') patientIdHash: string,
    @Query('batchId') batchId: string,
  ) {
    return this.dispenseService.checkDispensability(patientIdHash, parseInt(batchId, 10));
  }

  @Get('available/:patientIdHash')
  @ApiOperation({ summary: 'Get available products for a patient based on their chemotype' })
  async getAvailableProducts(@Param('patientIdHash') patientIdHash: string) {
    return this.dispenseService.getAvailableProducts(patientIdHash);
  }

  @Get('history/:patientIdHash')
  @ApiOperation({ summary: 'Get dispensation history for a patient' })
  async getPatientDispensations(@Param('patientIdHash') patientIdHash: string) {
    return this.dispenseService.getPatientDispensations(patientIdHash);
  }
}
