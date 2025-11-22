import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsInt, Min, Max, IsDateString, IsOptional } from 'class-validator';

export class CreatePrescriptionDto {
  @ApiProperty({ example: 'patient-123', description: 'Patient unique identifier (will be hashed)' })
  @IsString()
  patientId: string;

  @ApiProperty({ required: false, description: 'Salt for hashing (use secure salt in production)' })
  @IsString()
  @IsOptional()
  salt?: string;

  @ApiProperty({ example: 3, description: 'Allowed chemotype (1=THC, 2=Mixed, 3=CBD)' })
  @IsInt()
  @Min(1)
  @Max(3)
  chemotypeAllowed: number;

  @ApiProperty({ example: '2024-01-01T00:00:00Z', description: 'Valid from date' })
  @IsDateString()
  validFrom: string;

  @ApiProperty({ example: '2024-12-31T23:59:59Z', description: 'Valid until date' })
  @IsDateString()
  validUntil: string;

  @ApiProperty({ example: '0xdoctor...', description: 'Medical issuer address' })
  @IsString()
  issuedBy: string;
}
