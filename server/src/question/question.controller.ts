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
} from '@nestjs/common';
import { QuestionService } from './question.service';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiCreatedResponse,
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
      'Create a question using an access token and return the created question. The server sets posted_on at creation time, overriding any client-supplied value.',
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
  @ApiNotFoundResponse({
    description: 'No user with the provided author ID was found.',
  })
  create(@Body() createQuestionDto: CreateQuestionDto) {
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
  async findOne(@Param('id', ParseObjectIdPipe) id: string) {
    return this.questionService.findOne(id);
  }

  // @Patch(':id')
  // update(
  //   @Param('id') id: string,
  //   @Body() updateQuestionDto: UpdateQuestionDto,
  // ) {
  //   return this.questionService.update(+id, updateQuestionDto);
  // }
  //
  // @Delete(':id')
  // remove(@Param('id') id: string) {
  //   return this.questionService.remove(+id);
  // }
}
