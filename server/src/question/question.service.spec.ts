import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { QuestionService } from './question.service';
import { Question } from './entities/question.entity';
import { CreateQuestionDto } from './dto/create-question.dto';

const exec = jest.fn();
const lean = jest.fn(() => ({ exec }));
const populate = jest.fn(() => ({ lean }));

const questionModel = {
  create: jest.fn(),
  find: jest.fn(),
  findById: jest.fn(() => ({ populate })),
};

describe('QuestionService', () => {
  let service: QuestionService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        QuestionService,
        { provide: getModelToken(Question.name), useValue: questionModel },
      ],
    }).compile();

    service = module.get<QuestionService>(QuestionService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    const createQuestionDto: CreateQuestionDto = {
      posted_on: new Date('2023-12-19T09:40:01.839Z'),
      title: 'How do I test Nest services?',
      problem_description: 'I need to test a service that uses Mongoose.',
      solution_tried: 'I tried mocking the model.',
      module: 'MODULE 3',
    };

    it('creates a question and returns the created document', async () => {
      const createdQuestion = {
        _id: '658164f13468b3af52b44ff1',
        ...createQuestionDto,
        status: 'unanswered',
      };
      questionModel.create.mockResolvedValue(createdQuestion);

      const result = await service.create(createQuestionDto);

      expect(questionModel.create).toHaveBeenCalledTimes(1);
      expect(questionModel.create).toHaveBeenCalledWith(createQuestionDto);
      expect(result).toBe(createdQuestion);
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
