import { IsIn, IsNotEmpty, IsOptional, IsString, Matches, MinLength } from 'class-validator';

export class UpsertAiTierConfigDto {
  @IsString()
  @IsOptional()
  @IsIn(['gemini'])
  provider?: 'gemini';

  @IsString()
  @IsNotEmpty()
  @Matches(/^gemini-[a-z0-9._-]+$/i, {
    message: 'Only Gemini model identifiers starting with "gemini-" are supported.',
  })
  modelId: string;

  @IsString()
  @IsOptional()
  @MinLength(12, {
    message: 'API key appears too short. Enter a valid Google Gemini API key.',
  })
  apiKey?: string;
}
