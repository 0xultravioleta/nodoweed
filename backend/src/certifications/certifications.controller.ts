import { Controller, Get, Post, Param, Body } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { CertificationsService } from './certifications.service';

@ApiTags('certifications')
@Controller('certifications')
export class CertificationsController {
  constructor(private readonly certificationsService: CertificationsService) {}

  @Post(':batchId')
  @ApiOperation({ summary: 'Certify a batch (REGULATOR role)' })
  async certify(
    @Param('batchId') batchId: string,
    @Body() body: { notes?: string },
  ) {
    return this.certificationsService.certify(parseInt(batchId, 10), body.notes);
  }

  @Get()
  @ApiOperation({ summary: 'List all certifications' })
  async findAll() {
    return this.certificationsService.findAll();
  }

  @Get(':batchId')
  @ApiOperation({ summary: 'Get certification for a batch' })
  async findOne(@Param('batchId') batchId: string) {
    return this.certificationsService.findOne(parseInt(batchId, 10));
  }
}
