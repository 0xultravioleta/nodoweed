import { Controller, Get, Post, Param, Body, Query, Patch } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { GeneticsService } from './genetics.service';
import { CreateGeneticDto } from './dto/create-genetic.dto';

@ApiTags('genetics')
@Controller('genetics')
export class GeneticsController {
  constructor(private readonly geneticsService: GeneticsService) {}

  @Post()
  @ApiOperation({ summary: 'Register a new genetic strain (breeder role)' })
  async create(@Body() dto: CreateGeneticDto) {
    return this.geneticsService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'List all genetics' })
  @ApiQuery({ name: 'status', required: false, enum: ['PENDING', 'APPROVED', 'REJECTED'] })
  @ApiQuery({ name: 'chemotype', required: false, type: Number })
  async findAll(
    @Query('status') status?: string,
    @Query('chemotype') chemotype?: string,
  ) {
    return this.geneticsService.findAll({
      status,
      chemotype: chemotype ? parseInt(chemotype, 10) : undefined,
    });
  }

  @Get(':geneticId')
  @ApiOperation({ summary: 'Get genetic details by ID' })
  async findOne(@Param('geneticId') geneticId: string) {
    return this.geneticsService.findOne(geneticId);
  }

  @Patch(':geneticId/approve')
  @ApiOperation({ summary: 'Approve a genetic (regulator role)' })
  async approve(@Param('geneticId') geneticId: string) {
    return this.geneticsService.approve(geneticId);
  }

  @Patch(':geneticId/reject')
  @ApiOperation({ summary: 'Reject a genetic (regulator role)' })
  async reject(@Param('geneticId') geneticId: string) {
    return this.geneticsService.reject(geneticId);
  }
}
