import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  UseGuards,
  ParseEnumPipe,
  Req,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';
import { QuestionService } from './question.service';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Question } from './entities/question.entity';
import { FindByQueryResponseDto } from './dto/findByQueryResponse.dto';
import { FindByIdResponseDto } from './dto/findByIdResponse.dto';
import { CreateQuestionDto } from './dto/create-question.dto';
import { AccessTokenGuard } from '../auth/guards/access-token-guard';
import { ParseObjectIdPipe } from '@nestjs/mongoose';
import { QuestionSort } from './question-sort.enum';
import { UpdateQuestionDto } from './dto/update-question.dto';
import type { Request } from 'express';
import type { SafeUser } from '../auth/auth.service';
import { Types } from 'mongoose';

@Controller('question')
export class QuestionController {
  constructor(private readonly questionService: QuestionService) {}

  @Post()
  @UseGuards(AccessTokenGuard)
  // Swagger
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Create a question',
    description:
      'Create a question using an access token and return the created question. The author must match the authenticated user. The server sets posted_on at creation time, overriding any client-supplied value.',
  })
  @ApiBody({ type: CreateQuestionDto })
  @ApiCreatedResponse({
    description: 'The question has been successfully created.',
    type: Question,
  })
  @ApiBadRequestResponse({
    description: 'Failed due to a validation error.',
    example: {
      statusCode: 400,
      message: ['title must be a string'],
      error: 'Bad Request',
    },
  })
  @ApiUnauthorizedResponse({
    description: 'The access token is missing or invalid.',
    example: { statusCode: 401, message: 'Unauthorized' },
  })
  @ApiForbiddenResponse({
    description: 'The author does not match the authenticated user.',
  })
  @ApiNotFoundResponse({
    description: 'No user with the provided author ID was found.',
  })
  create(
    @Body() createQuestionDto: CreateQuestionDto,
    @Req() request: Request & { user: SafeUser },
  ) {
    if (!request.user) {
      throw new UnauthorizedException();
    }

    if (!request.user._id.equals(createQuestionDto.author)) {
      throw new ForbiddenException('The author must be the authenticated user');
    }

    return this.questionService.create(createQuestionDto);
  }

  @Get()
  // Swagger
  @ApiOperation({
    summary: 'Get all questions by selected query',
    description: 'Get all questions with some data being populated',
  })
  @ApiQuery({
    name: 'filter',
    required: true,
    enum: QuestionSort,
    description: 'Query options',
  })
  @ApiOkResponse({
    type: FindByQueryResponseDto,
    isArray: true,
  })
  @ApiBadRequestResponse({
    description: 'The filter is missing or is not a supported query option.',
  })
  async findAll(
    @Query('filter', new ParseEnumPipe(QuestionSort)) filter: QuestionSort,
  ) {
    return this.questionService.findAll(filter);
  }

  @Get(':id')
  @UseGuards(AccessTokenGuard)
  // Swagger
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Get question by its ID',
    description:
      'Get a single question by id with populated values. Returns 400 if the id is not a valid ObjectId and 404 if no question with this id exists.',
  })
  @ApiParam({
    name: 'id',
    description: 'MongoDB ObjectId (24-character hex string)',
    example: '656b4777d89e223b1e928c33',
  })
  @ApiOkResponse({
    type: FindByIdResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Provided id is not a valid ObjectId.',
    example: { statusCode: 400, message: 'Invalid id', error: 'Bad Request' },
  })
  @ApiUnauthorizedResponse({
    description: 'The access token is missing or invalid.',
    example: { statusCode: 401, message: 'Unauthorized' },
  })
  @ApiNotFoundResponse({
    description: 'No question with provided id was found.',
    example: { statusCode: 404, error: 'Question not found' },
  })
  async findOne(@Param('id', ParseObjectIdPipe) id: Types.ObjectId) {
    return this.questionService.findOne(id);
  }

  @Patch(':id')
  @UseGuards(AccessTokenGuard)
  // Swagger
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Update a question',
    description:
      'Update editable question fields as the author and return the updated question. Fields may be omitted but cannot be null. Protected fields are ignored.',
  })
  @ApiParam({
    name: 'id',
    description: 'MongoDB ObjectId (24-character hex string)',
    example: '656b4777d89e223b1e928c33',
  })
  @ApiBody({ type: UpdateQuestionDto })
  @ApiOkResponse({
    description: 'The question has been successfully updated.',
    type: Question,
  })
  @ApiBadRequestResponse({
    description: 'The question ID or an update field is invalid.',
  })
  @ApiUnauthorizedResponse({
    description: 'The access token is missing or invalid.',
    example: { statusCode: 401, message: 'Unauthorized' },
  })
  @ApiForbiddenResponse({
    description: 'The authenticated user is not the author of the question.',
  })
  @ApiNotFoundResponse({
    description: 'No question with the provided ID was found.',
  })
  update(
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Body() updateQuestionDto: UpdateQuestionDto,
    @Req() request: Request & { user: SafeUser },
  ) {
    if (!request.user) {
      throw new UnauthorizedException();
    }

    return this.questionService.update(
      id,
      request.user._id.toHexString(),
      updateQuestionDto,
    );
  }

  @Delete(':id')
  @UseGuards(AccessTokenGuard)
  // Swagger
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Delete a question',
    description:
      'Delete a question as the author. Associated answers are deleted before the question.',
  })
  @ApiParam({
    name: 'id',
    description: 'MongoDB ObjectId (24-character hex string)',
    example: '656b4777d89e223b1e928c33',
  })
  @ApiOkResponse({
    description: 'The question and its associated answers were deleted.',
  })
  @ApiBadRequestResponse({
    description: 'The question ID is not a valid ObjectId.',
  })
  @ApiUnauthorizedResponse({
    description: 'The access token is missing or invalid.',
    example: { statusCode: 401, message: 'Unauthorized' },
  })
  @ApiForbiddenResponse({
    description: 'The authenticated user is not the author of the question.',
  })
  @ApiNotFoundResponse({
    description: 'No question with the provided ID was found.',
  })
  remove(
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Req() request: Request & { user: SafeUser },
  ) {
    if (!request.user) {
      throw new UnauthorizedException();
    }
    return this.questionService.remove(id, request.user._id.toHexString());
  }
}
