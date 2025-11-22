import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsInt, Min, Max, IsOptional } from 'class-validator';

export class CreateGeneticDto {
  @ApiProperty({ example: '0x1234...', description: 'Breeder wallet address' })
  @IsString()
  breederAddress: string;

  @ApiProperty({ example: "Charlotte's Web", description: 'Genetic strain name' })
  @IsString()
  name: string;

  @ApiProperty({ example: 3, description: 'Chemotype (1=THC, 2=Mixed, 3=CBD)' })
  @IsInt()
  @Min(1)
  @Max(3)
  chemotype: number;

  @ApiProperty({ example: 'AR', description: 'Country code' })
  @IsString()
  countryCode: string;

  @ApiProperty({ required: false, description: 'INASE certificate hash (IPFS)' })
  @IsString()
  @IsOptional()
  inaseCertHash?: string;
}
