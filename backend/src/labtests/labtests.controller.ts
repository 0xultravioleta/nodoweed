import { Controller, Get, Post, Param, Body } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { LabTestsService } from './labtests.service';
import { CreateLabTestDto } from './dto/create-labtest.dto';

@ApiTags('labtests')
@Controller('labtests')
export class LabTestsController {
  constructor(private readonly labTestsService: LabTestsService) {}

  @Post()
  @ApiOperation({ summary: 'Register a lab test result (LAB role)' })
  async create(@Body() dto: CreateLabTestDto) {
    return this.labTestsService.create(dto);
  }

  @Get('batch/:batchId')
  @ApiOperation({ summary: 'Get all tests for a batch' })
  async findByBatch(@Param('batchId') batchId: string) {
    return this.labTestsService.findByBatch(parseInt(batchId, 10));
  }

  @Get('batch/:batchId/stats')
  @ApiOperation({ summary: 'Get THC statistics for a batch' })
  async getStats(@Param('batchId') batchId: string) {
    return this.labTestsService.getStats(parseInt(batchId, 10));
  }
}
