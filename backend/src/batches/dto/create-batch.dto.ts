import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsInt, Min, Max, IsOptional, IsNumber } from 'class-validator';

export class CreateBatchDto {
  @ApiProperty({ example: '0x1234...', description: 'Creator wallet address' })
  @IsString()
  creatorAddress: string;

  @ApiProperty({ example: 4, description: 'Batch type (0=Seed, 4=Inflorescence, 11=ProductMedicinal, etc.)' })
  @IsInt()
  @Min(0)
  @Max(12)
  batchType: number;

  @ApiProperty({ example: '0xabc...', description: 'Associated genetic ID' })
  @IsString()
  geneticId: string;

  @ApiProperty({ required: false, description: 'IPFS metadata hash' })
  @IsString()
  @IsOptional()
  metadataHash?: string;

  @ApiProperty({ example: 500000, description: 'Amount in smallest units (e.g., milligrams)' })
  @IsNumber()
  @Min(1)
  amount: number;

  @ApiProperty({ required: false, description: 'Parent batch ID for derived batches' })
  @IsInt()
  @IsOptional()
  parentBatchId?: number;

  @ApiProperty({ required: false, description: 'Weight in grams' })
  @IsNumber()
  @IsOptional()
  weightGrams?: number;
}
