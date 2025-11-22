import { Controller, Get, Post, Param, Body, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { BatchesService } from './batches.service';
import { CreateBatchDto } from './dto/create-batch.dto';

@ApiTags('batches')
@Controller('batches')
export class BatchesController {
  constructor(private readonly batchesService: BatchesService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new batch (ONG/breeder/grower role)' })
  async create(@Body() dto: CreateBatchDto) {
    return this.batchesService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'List all batches' })
  @ApiQuery({ name: 'geneticId', required: false })
  @ApiQuery({ name: 'batchType', required: false })
  async findAll(
    @Query('geneticId') geneticId?: string,
    @Query('batchType') batchType?: string,
  ) {
    return this.batchesService.findAll({ geneticId, batchType });
  }

  @Get(':batchId')
  @ApiOperation({ summary: 'Get batch details including genetics, tests, and certification' })
  async findOne(@Param('batchId') batchId: string) {
    return this.batchesService.findOne(parseInt(batchId, 10));
  }
}
