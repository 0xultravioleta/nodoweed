import { Controller, Get, Post, Patch, Param, Body, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { PrescriptionsService } from './prescriptions.service';
import { CreatePrescriptionDto } from './dto/create-prescription.dto';

@ApiTags('prescriptions')
@Controller('prescriptions')
export class PrescriptionsController {
  constructor(private readonly prescriptionsService: PrescriptionsService) {}

  @Post()
  @ApiOperation({ summary: 'Issue a new prescription (MEDICAL role)' })
  async create(@Body() dto: CreatePrescriptionDto) {
    return this.prescriptionsService.create(dto);
  }

  @Get(':patientIdHash')
  @ApiOperation({ summary: 'Get prescription by patient ID hash' })
  async findOne(@Param('patientIdHash') patientIdHash: string) {
    return this.prescriptionsService.findOne(patientIdHash);
  }

  @Patch(':patientIdHash/revoke')
  @ApiOperation({ summary: 'Revoke a prescription (MEDICAL role)' })
  async revoke(@Param('patientIdHash') patientIdHash: string) {
    return this.prescriptionsService.revoke(patientIdHash);
  }

  @Get(':patientIdHash/check-access')
  @ApiOperation({ summary: 'Check if patient can access a chemotype' })
  @ApiQuery({ name: 'chemotype', type: Number })
  async checkAccess(
    @Param('patientIdHash') patientIdHash: string,
    @Query('chemotype') chemotype: string,
  ) {
    return this.prescriptionsService.checkAccess(patientIdHash, parseInt(chemotype, 10));
  }
}
