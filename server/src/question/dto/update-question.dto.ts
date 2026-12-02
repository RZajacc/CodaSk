import { ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import { IsArray, IsMongoId, IsString, ValidateIf } from 'class-validator';
import { CreateQuestionDto } from './create-question.dto';

export class UpdateQuestionDto extends PartialType(
  OmitType(CreateQuestionDto, [
    'author',
    'module',
    'github_repo',
    'tags',
  ] as const),
  { skipNullProperties: false },
) {
  @ApiPropertyOptional({ example: 'MODULE 3' })
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsString()
  module?: string;

  @ApiPropertyOptional({ example: 'myrepo.github' })
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsString()
  github_repo?: string;

  @ApiPropertyOptional({ example: ['6571e499341b66e23bc6b370'] })
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsMongoId({ each: true })
  @IsArray()
  tags?: string[];

  @ApiPropertyOptional({ example: 'unanswered' })
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsString()
  status?: string;
}
