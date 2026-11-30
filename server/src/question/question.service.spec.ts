import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import { QuestionService } from './question.service';
import { Question } from './entities/question.entity';
import { CreateQuestionDto } from './dto/create-question.dto';
import { UserService } from '../user/user.service';

const exec = jest.fn();
const lean = jest.fn(() => ({ exec }));
const populate = jest.fn(() => ({ lean }));

const questionModel = {
  create: jest.fn(),
  find: jest.fn(),
  findById: jest.fn(() => ({ populate })),
};
const userService = { findOne: jest.fn() };

describe('QuestionService', () => {
  let service: QuestionService;

  beforeEach(async () => {
    jest.clearAllMocks();
    questionModel.create.mockReset();
    userService.findOne.mockReset();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        QuestionService,
        { provide: getModelToken(Question.name), useValue: questionModel },
        { provide: UserService, useValue: userService },
      ],
    }).compile();

    service = module.get<QuestionService>(QuestionService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    const authorId = '656b4777d89e223b1e928c33';
    const createQuestionDto: CreateQuestionDto = {
      author: new Types.ObjectId(authorId),
      posted_on: new Date('2023-12-19T09:40:01.839Z'),
      title: 'How do I test Nest services?',
      problem_description: 'I need to test a service that uses Mongoose.',
      solution_tried: 'I tried mocking the model.',
      module: 'MODULE 3',
    };

    beforeEach(() => {
      userService.findOne.mockResolvedValue({ _id: createQuestionDto.author });
    });

    it('creates a question and returns the created document', async () => {
      const createdQuestion = {
        _id: '658164f13468b3af52b44ff1',
        ...createQuestionDto,
        status: 'unanswered',
      };
      questionModel.create.mockResolvedValue(createdQuestion);

      const result = await service.create(createQuestionDto);

      expect(userService.findOne).toHaveBeenCalledWith(authorId);
      expect(questionModel.create).toHaveBeenCalledTimes(1);
      expect(questionModel.create).toHaveBeenCalledWith(createQuestionDto);
      expect(result).toBe(createdQuestion);
    });

    it('rejects a question whose author does not exist', async () => {
      userService.findOne.mockResolvedValue(null);

      await expect(service.create(createQuestionDto)).rejects.toThrow(
        NotFoundException,
      );
      expect(userService.findOne).toHaveBeenCalledWith(authorId);
      expect(questionModel.create).not.toHaveBeenCalled();
    });

    it('rejects an invalid author id before looking up the user', async () => {
      const invalidQuestion = Object.assign(
        new CreateQuestionDto(),
        createQuestionDto,
        { author: 'invalid-id' },
      );

      await expect(service.create(invalidQuestion)).rejects.toThrow(
        BadRequestException,
      );
      expect(userService.findOne).not.toHaveBeenCalled();
      expect(questionModel.create).not.toHaveBeenCalled();
    });

    it('rejects a missing author before looking up the user', async () => {
      const questionWithoutAuthor = Object.assign(
        new CreateQuestionDto(),
        createQuestionDto,
        { author: undefined },
      );

      await expect(service.create(questionWithoutAuthor)).rejects.toThrow(
        BadRequestException,
      );
      expect(userService.findOne).not.toHaveBeenCalled();
      expect(questionModel.create).not.toHaveBeenCalled();
    });

    it('propagates an author lookup error without creating a question', async () => {
      const error = new Error('User lookup failed');
      userService.findOne.mockRejectedValue(error);

      await expect(service.create(createQuestionDto)).rejects.toBe(error);
      expect(questionModel.create).not.toHaveBeenCalled();
    });

    it('propagates a database error', async () => {
      const error = new Error('Database unavailable');
      questionModel.create.mockRejectedValue(error);

      await expect(service.create(createQuestionDto)).rejects.toBe(error);
    });
  });

  describe('findOne', () => {
    const validId = '656b4777d89e223b1e928c33';
    const question = { _id: validId, title: 'How do I test Nest services?' };

    it('returns the question for an existing id', async () => {
      exec.mockResolvedValue(question);

      await expect(service.findOne(validId)).resolves.toEqual(question);
      expect(questionModel.findById).toHaveBeenCalledWith(validId);
      expect(populate).toHaveBeenCalledTimes(1);
    });

    it('throws for an id that does not exist', async () => {
      exec.mockResolvedValue(null);

      await expect(service.findOne('656b4777d89e223b1e928c99')).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
