import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsInt, Min, IsOptional } from 'class-validator';

export class DispenseDto {
  @ApiProperty({ example: '0xabc...', description: 'Patient ID hash' })
  @IsString()
  patientIdHash: string;

  @ApiProperty({ example: 1, description: 'Batch ID to dispense' })
  @IsInt()
  @Min(1)
  batchId: number;

  @ApiProperty({ example: 5000, description: 'Amount to dispense' })
  @IsInt()
  @Min(1)
  amount: number;

  @ApiProperty({ example: '0xong...', description: 'ONG/dispensary address' })
  @IsString()
  dispensedBy: string;

  @ApiProperty({ required: false, description: 'Additional metadata hash' })
  @IsString()
  @IsOptional()
  metadataHash?: string;
}
