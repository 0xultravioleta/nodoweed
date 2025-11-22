import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsInt, Min, Max, IsOptional } from 'class-validator';

export class CreateLabTestDto {
  @ApiProperty({ example: '0xlab...', description: 'Lab wallet address' })
  @IsString()
  labAddress: string;

  @ApiProperty({ example: 1, description: 'Batch ID to test' })
  @IsInt()
  @Min(1)
  batchId: number;

  @ApiProperty({ required: false, description: 'IPFS hash of lab report' })
  @IsString()
  @IsOptional()
  reportHash?: string;

  @ApiProperty({ example: 180, description: 'Total THC × 10 (e.g., 180 = 18.0%)' })
  @IsInt()
  @Min(0)
  @Max(1000)
  thcTotal: number;

  @ApiProperty({ example: 50, description: 'Total CBD × 10 (e.g., 50 = 5.0%)' })
  @IsInt()
  @Min(0)
  @Max(1000)
  cbdTotal: number;

  @ApiProperty({ example: 1, description: 'Sample index (1, 2, or 3)' })
  @IsInt()
  @Min(1)
  @Max(3)
  sampleIndex: number;

  @ApiProperty({ required: false, description: 'Sample weight in grams × 100' })
  @IsInt()
  @IsOptional()
  sampleWeight?: number;
}
