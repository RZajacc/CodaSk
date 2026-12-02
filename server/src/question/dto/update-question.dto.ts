import { ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';
import { CreateQuestionDto } from './create-question.dto';

export class UpdateQuestionDto extends PartialType(
  OmitType(CreateQuestionDto, ['author'] as const),
) {
  @ApiPropertyOptional({ example: 'unanswered' })
  @IsOptional()
  @IsString()
  status?: string;
}
