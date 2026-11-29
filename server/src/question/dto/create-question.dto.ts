import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsDateString, IsOptional, IsString } from 'class-validator';
import { Types } from 'mongoose';
import { Tag } from '../../tag/entities/tag.entity';
import { User } from '../../user/entities/user.entity';

export class CreateQuestionDto {
  @ApiPropertyOptional({ example: '656b4777d89e223b1e928c33' })
  @IsOptional()
  author?: Types.ObjectId | User;

  @ApiProperty({ example: '2023-12-19T09:40:01.839+00:00' })
  @IsDateString()
  posted_on: Date;

  @ApiProperty({ example: 'Dont know how to center a div' })
  @IsString()
  title: string;

  @ApiProperty({
    example: 'It renders on top left and i cannot move it to the middle',
  })
  @IsString()
  problem_description: string;

  @ApiProperty({ example: 'I tried asking ChatGPT, he doesnt know either' })
  @IsString()
  solution_tried: string;

  @ApiPropertyOptional({ example: 'MODULE 3' })
  @IsOptional()
  @IsString()
  module?: string;

  @ApiPropertyOptional({ example: 'myrepo.github' })
  @IsOptional()
  @IsString()
  github_repo?: string;

  @ApiPropertyOptional({ example: ['6571e499341b66e23bc6b370'] })
  @IsOptional()
  @IsArray()
  tags?: Types.ObjectId[] | Tag[];
}
