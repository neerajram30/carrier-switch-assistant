import { PartialType } from '@nestjs/mapped-types';
import { IsIn, ValidateIf } from 'class-validator';
import { CreateCareerProfileDto } from './create-career-profile.dto.js';

export class UpdateCareerProfileDto extends PartialType(CreateCareerProfileDto) {
  @ValidateIf((_, value) => value !== undefined)
  @IsIn(['keep', 'clear'])
  roadmapAction?: 'keep' | 'clear';
}
