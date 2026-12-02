import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { getConnectionToken, getModelToken } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import { QuestionService } from './question.service';
import { Question } from './entities/question.entity';
import { Answer } from '../answer/entities/answer.entity';
import { CreateQuestionDto } from './dto/create-question.dto';
import { UpdateQuestionDto } from './dto/update-question.dto';
import { UserService } from '../user/user.service';
import { QuestionSort } from './question-sort.enum';

const exec = jest.fn();
const lean = jest.fn(() => ({ exec }));
const populate = jest.fn(() => ({ lean }));

const questionModel = {
  create: jest.fn(),
  find: jest.fn(),
  findById: jest.fn(),
  findByIdAndUpdate: jest.fn(),
  findByIdAndDelete: jest.fn(),
};
const answerModel = { deleteMany: jest.fn() };
const session = {};
const connection = { transaction: jest.fn() };
const userService = {
  addQuestion: jest.fn<Promise<boolean>, [string, Types.ObjectId, object]>(),
};

describe('QuestionService', () => {
  let service: QuestionService;

  beforeEach(async () => {
    jest.clearAllMocks();
    questionModel.create.mockReset();
    questionModel.findById.mockReset().mockReturnValue({ populate });
    questionModel.findByIdAndUpdate.mockReset();
    questionModel.findByIdAndDelete.mockReset();
    answerModel.deleteMany.mockReset();
    connection.transaction
      .mockReset()
      .mockImplementation((callback: (session: object) => Promise<void>) =>
        callback(session),
      );
    userService.addQuestion.mockReset();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        QuestionService,
        { provide: getModelToken(Question.name), useValue: questionModel },
        { provide: getModelToken(Answer.name), useValue: answerModel },
        { provide: getConnectionToken(), useValue: connection },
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
    const postedOn = new Date('2024-02-01T10:00:00.000Z');
    const createQuestionDto: CreateQuestionDto = {
      author: authorId,
      title: 'How do I test Nest services?',
      problem_description: 'I need to test a service that uses Mongoose.',
      solution_tried: 'I tried mocking the model.',
      module: 'MODULE 3',
      tags: ['6571e499341b66e23bc6b370'],
    };

    beforeEach(() => {
      jest.useFakeTimers().setSystemTime(postedOn);
      userService.addQuestion.mockResolvedValue(true);
      questionModel.create.mockResolvedValue([{}]);
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it('creates a question and returns the created document', async () => {
      const createdQuestion = {
        _id: '658164f13468b3af52b44ff1',
        ...createQuestionDto,
        posted_on: postedOn,
        status: 'unanswered',
      };
      questionModel.create.mockResolvedValue([createdQuestion]);

      const result = await service.create(createQuestionDto);

      expect(connection.transaction).toHaveBeenCalledWith(expect.any(Function), {
        readPreference: 'primary',
      });
      expect(userService.addQuestion).toHaveBeenCalledWith(
        authorId,
        expect.any(Types.ObjectId),
        session,
      );
      const questionId = userService.addQuestion.mock.calls[0][1];
      expect(questionModel.create).toHaveBeenCalledTimes(1);
      expect(questionModel.create).toHaveBeenCalledWith(
        [
          {
            ...createQuestionDto,
            _id: questionId,
            author: new Types.ObjectId(authorId),
            tags: [new Types.ObjectId('6571e499341b66e23bc6b370')],
            posted_on: postedOn,
          },
        ],
        { session },
      );
      expect(result).toBe(createdQuestion);
    });

    it('creates a question without tags', async () => {
      const questionWithoutTags = { ...createQuestionDto };
      delete questionWithoutTags.tags;

      await service.create(questionWithoutTags);

      expect(questionModel.create).toHaveBeenCalledWith(
        [
          {
            ...questionWithoutTags,
            _id: expect.any(Types.ObjectId),
            author: new Types.ObjectId(authorId),
            posted_on: postedOn,
          },
        ],
        { session },
      );
    });

    it('ignores undeclared fields supplied at runtime', async () => {
      const input = {
        ...createQuestionDto,
        github_repo: 'https://example.com/repo',
        _id: '658164f13468b3af52b44ff1',
        answers: ['65816d209fe28bb962481f28'],
        answersCount: 1,
        saved_by: [authorId],
        status: 'solved',
        posted_on: new Date('2000-01-01T00:00:00.000Z'),
      };

      await service.create(input);

      expect(questionModel.create).toHaveBeenCalledWith(
        [
          {
            ...createQuestionDto,
            _id: expect.any(Types.ObjectId),
            github_repo: input.github_repo,
            author: new Types.ObjectId(authorId),
            tags: [new Types.ObjectId('6571e499341b66e23bc6b370')],
            posted_on: postedOn,
          },
        ],
        { session },
      );
    });

    it('rejects a question whose author does not exist', async () => {
      userService.addQuestion.mockResolvedValue(false);

      await expect(service.create(createQuestionDto)).rejects.toThrow(
        NotFoundException,
      );
      expect(questionModel.create).not.toHaveBeenCalled();
    });

    it('propagates an author update error without creating a question', async () => {
      const error = new Error('User update failed');
      userService.addQuestion.mockRejectedValue(error);

      await expect(service.create(createQuestionDto)).rejects.toBe(error);
      expect(questionModel.create).not.toHaveBeenCalled();
    });

    it('propagates a database error', async () => {
      const error = new Error('Database unavailable');
      questionModel.create.mockRejectedValue(error);

      await expect(service.create(createQuestionDto)).rejects.toBe(error);
    });
  });

  describe('findAll', () => {
    const execute = jest.fn();
    const leanResults = jest.fn(() => ({ exec: execute }));
    const sort = jest.fn(() => ({ lean: leanResults }));
    const populateResults = jest.fn(() => ({ sort }));

    beforeEach(() => {
      execute.mockReset();
      questionModel.find.mockReturnValue({ populate: populateResults });
    });

    it.each([
      [QuestionSort.All, { posted_on: -1 }],
      [QuestionSort.Popular, { answersCount: -1, posted_on: -1 }],
      [QuestionSort.Unanswered, { answersCount: 1, posted_on: -1 }],
      [QuestionSort.Oldest, { posted_on: 1 }],
      [QuestionSort.Solved, { status: 1 }],
    ])('preserves the sort for %s', async (filter, expectedSort) => {
      const questions = [{ title: 'A question' }];
      execute.mockResolvedValue(questions);

      await expect(service.findAll(filter)).resolves.toBe(questions);
      expect(questionModel.find).toHaveBeenCalledWith();
      expect(populateResults).toHaveBeenCalledWith([
        { path: 'author', select: ['user_photo', 'first_name'] },
        { path: 'tags', select: ['name'] },
      ]);
      expect(sort).toHaveBeenCalledWith(expectedSort);
    });

    it('returns an empty list when no questions exist', async () => {
      execute.mockResolvedValue([]);

      await expect(service.findAll(QuestionSort.All)).resolves.toEqual([]);
    });

    it('propagates a database error', async () => {
      const error = new Error('Database unavailable');
      execute.mockRejectedValue(error);

      await expect(service.findAll(QuestionSort.All)).rejects.toBe(error);
    });

    it.each(['invalid', '', 'all'])(
      'rejects unsupported filter %p without querying the database',
      async (filter) => {
        await expect(service.findAll(filter as QuestionSort)).rejects.toThrow(
          BadRequestException,
        );
        expect(questionModel.find).not.toHaveBeenCalled();
      },
    );
  });

  describe('findOne', () => {
    const validId = new Types.ObjectId('656b4777d89e223b1e928c33');
    const question = { _id: validId, title: 'How do I test Nest services?' };

    it('returns the question for an existing id', async () => {
      exec.mockResolvedValue(question);

      await expect(service.findOne(validId)).resolves.toEqual(question);
      expect(questionModel.findById).toHaveBeenCalledWith(validId);
      expect(populate).toHaveBeenCalledWith([
        { path: 'author', select: ['user_photo', 'first_name'] },
        {
          path: 'answers',
          select: 'message votes posted_on author',
          populate: {
            path: 'author',
            select: 'user_photo first_name',
          },
        },
        { path: 'tags', select: ['name'] },
      ]);
    });

    it('throws for an id that does not exist', async () => {
      exec.mockResolvedValue(null);
      const missingId = new Types.ObjectId('656b4777d89e223b1e928c99');

      await expect(service.findOne(missingId)).rejects.toThrow(
        NotFoundException,
      );
      expect(questionModel.findById).toHaveBeenCalledWith(missingId);
    });

    it('propagates a database error', async () => {
      const error = new Error('Database unavailable');
      exec.mockRejectedValue(error);

      await expect(service.findOne(validId)).rejects.toBe(error);
    });
  });

  describe('update', () => {
    const id = new Types.ObjectId('658164f13468b3af52b44ff1');
    const authorId = '656b4777d89e223b1e928c33';
    const otherUserId = '656b4777d89e223b1e928c44';
    const dto: UpdateQuestionDto = { title: 'Updated question' };
    const question = {
      _id: id,
      author: new Types.ObjectId(authorId),
      title: 'Original question',
    };
    const findExec = jest.fn();
    const updateExec = jest.fn();

    beforeEach(() => {
      findExec.mockReset().mockResolvedValue(question);
      updateExec.mockReset();
      questionModel.findById.mockReturnValue({ exec: findExec });
      questionModel.findByIdAndUpdate.mockReturnValue({ exec: updateExec });
    });

    it('rejects a user id that is not a valid ObjectId', async () => {
      await expect(service.update(id, 'invalid-id', dto)).rejects.toThrow(
        BadRequestException,
      );
      expect(questionModel.findById).not.toHaveBeenCalled();
      expect(questionModel.findByIdAndUpdate).not.toHaveBeenCalled();
    });

    it('throws when the question does not exist', async () => {
      findExec.mockResolvedValue(null);

      await expect(service.update(id, authorId, dto)).rejects.toThrow(
        NotFoundException,
      );
      expect(questionModel.findById).toHaveBeenCalledWith(id);
      expect(questionModel.findByIdAndUpdate).not.toHaveBeenCalled();
    });

    it('rejects updates from someone other than the author', async () => {
      await expect(service.update(id, otherUserId, dto)).rejects.toThrow(
        ForbiddenException,
      );
      expect(questionModel.findById).toHaveBeenCalledWith(id);
      expect(questionModel.findByIdAndUpdate).not.toHaveBeenCalled();
    });

    it('compares the id of a populated author', async () => {
      findExec.mockResolvedValue({
        ...question,
        author: { _id: new Types.ObjectId(authorId) },
      });
      const updatedQuestion = { ...question, ...dto };
      updateExec.mockResolvedValue(updatedQuestion);

      await expect(service.update(id, authorId, dto)).resolves.toEqual(
        updatedQuestion,
      );
    });

    it('rejects updates when the author is missing', async () => {
      findExec.mockResolvedValue({ ...question, author: null });

      await expect(service.update(id, authorId, dto)).rejects.toThrow(
        ForbiddenException,
      );
      expect(questionModel.findByIdAndUpdate).not.toHaveBeenCalled();
    });

    it('updates and returns the question for its author', async () => {
      const updatedQuestion = { ...question, ...dto };
      updateExec.mockResolvedValue(updatedQuestion);

      await expect(service.update(id, authorId, dto)).resolves.toEqual(
        updatedQuestion,
      );
      expect(questionModel.findById).toHaveBeenCalledWith(id);
      expect(questionModel.findByIdAndUpdate).toHaveBeenCalledWith(
        id,
        dto,
        expect.objectContaining({ new: true }),
      );
    });

    it('updates all editable fields', async () => {
      const input: UpdateQuestionDto = {
        title: 'Updated title',
        problem_description: 'Updated problem',
        solution_tried: 'Updated solution',
        module: 'MODULE 3',
        github_repo: 'https://example.com/repo',
        tags: ['6571e499341b66e23bc6b370'],
        status: 'solved',
      };
      updateExec.mockResolvedValue({ ...question, ...input });

      await service.update(id, authorId, input);

      expect(questionModel.findByIdAndUpdate).toHaveBeenCalledWith(
        id,
        input,
        expect.objectContaining({ new: true, runValidators: true }),
      );
    });

    it('throws when the question disappears before the update', async () => {
      updateExec.mockResolvedValue(null);

      await expect(service.update(id, authorId, dto)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('does not update protected fields supplied at runtime', async () => {
      const input = {
        ...dto,
        author: otherUserId,
        posted_on: new Date(),
        answers: [],
        answersCount: 0,
        saved_by: [],
        _id: otherUserId,
      };
      updateExec.mockResolvedValue({ ...question, ...dto });

      await service.update(id, authorId, input);

      expect(questionModel.findByIdAndUpdate).toHaveBeenCalledWith(
        id,
        dto,
        expect.objectContaining({ new: true }),
      );
    });

    it('propagates a question lookup error without updating', async () => {
      const error = new Error('Database unavailable');
      findExec.mockRejectedValue(error);

      await expect(service.update(id, authorId, dto)).rejects.toBe(error);
      expect(questionModel.findByIdAndUpdate).not.toHaveBeenCalled();
    });

    it('propagates an update error', async () => {
      const error = new Error('Database unavailable');
      updateExec.mockRejectedValue(error);

      await expect(service.update(id, authorId, dto)).rejects.toBe(error);
    });

    describe('remove', () => {
      const id = new Types.ObjectId('658164f13468b3af52b44ff1');
      const authorId = '656b4777d89e223b1e928c33';
      const otherUserId = '656b4777d89e223b1e928c44';
      const question = {
        _id: id,
        author: new Types.ObjectId(authorId),
        answers: [
          new Types.ObjectId('65816d209fe28bb962481f28'),
          new Types.ObjectId('65816d209fe28bb962481f29'),
        ],
      };
      const findExec = jest.fn();
      const deleteAnswersExec = jest.fn();
      const deleteQuestionExec = jest.fn();

      beforeEach(() => {
        findExec.mockReset().mockResolvedValue(question);
        deleteAnswersExec.mockReset().mockResolvedValue({ deletedCount: 2 });
        deleteQuestionExec.mockReset().mockResolvedValue(question);
        questionModel.findById.mockReturnValue({ exec: findExec });
        answerModel.deleteMany.mockReturnValue({ exec: deleteAnswersExec });
        questionModel.findByIdAndDelete.mockReturnValue({
          exec: deleteQuestionExec,
        });
      });

      it('rejects an invalid client id without deleting anything', async () => {
        await expect(service.remove(id, 'invalid-id')).rejects.toThrow(
          BadRequestException,
        );
        expect(answerModel.deleteMany).not.toHaveBeenCalled();
        expect(questionModel.findByIdAndDelete).not.toHaveBeenCalled();
        expect(connection.transaction).not.toHaveBeenCalled();
      });

      it('throws when the question does not exist', async () => {
        findExec.mockResolvedValue(null);

        await expect(service.remove(id, authorId)).rejects.toThrow(
          NotFoundException,
        );
        expect(questionModel.findById).toHaveBeenCalledWith(id, null, {
          session,
        });
        expect(answerModel.deleteMany).not.toHaveBeenCalled();
        expect(questionModel.findByIdAndDelete).not.toHaveBeenCalled();
      });

      it('rejects deletion by someone other than the author', async () => {
        await expect(service.remove(id, otherUserId)).rejects.toThrow(
          ForbiddenException,
        );
        expect(answerModel.deleteMany).not.toHaveBeenCalled();
        expect(questionModel.findByIdAndDelete).not.toHaveBeenCalled();
      });

      it('finishes deleting the question answers before deleting the question', async () => {
        let answersDeleted = false;
        let answersDeletedBeforeQuestion = false;
        deleteAnswersExec.mockImplementation(async () => {
          await Promise.resolve();
          answersDeleted = true;
          return { deletedCount: 2 };
        });
        questionModel.findByIdAndDelete.mockImplementation(() => {
          answersDeletedBeforeQuestion = answersDeleted;
          return { exec: deleteQuestionExec };
        });

        await service.remove(id, authorId);

        expect(connection.transaction).toHaveBeenCalledTimes(1);
        expect(connection.transaction).toHaveBeenCalledWith(
          expect.any(Function),
          { readPreference: 'primary' },
        );
        expect(questionModel.findById).toHaveBeenCalledWith(id, null, {
          session,
        });
        expect(answerModel.deleteMany).toHaveBeenCalledWith(
          { question: id },
          { session },
        );
        expect(deleteAnswersExec).toHaveBeenCalled();
        expect(questionModel.findByIdAndDelete).toHaveBeenCalledWith(id, {
          session,
        });
        expect(deleteQuestionExec).toHaveBeenCalled();
        expect(answersDeletedBeforeQuestion).toBe(true);
      });

      it('deletes a question that has no answers', async () => {
        findExec.mockResolvedValue({ ...question, answers: [] });
        deleteAnswersExec.mockResolvedValue({ deletedCount: 0 });

        await service.remove(id, authorId);

        expect(questionModel.findByIdAndDelete).toHaveBeenCalledWith(id, {
          session,
        });
        expect(deleteQuestionExec).toHaveBeenCalled();
      });

      it('does not delete the question if deleting its answers fails', async () => {
        const error = new Error('Answer deletion failed');
        deleteAnswersExec.mockRejectedValue(error);

        await expect(service.remove(id, authorId)).rejects.toBe(error);
        expect(questionModel.findByIdAndDelete).not.toHaveBeenCalled();
      });

      it('throws if the question is no longer present when deleted', async () => {
        deleteQuestionExec.mockResolvedValue(null);

        await expect(service.remove(id, authorId)).rejects.toThrow(
          NotFoundException,
        );
      });

      it('propagates a question deletion error', async () => {
        const error = new Error('Question deletion failed');
        deleteQuestionExec.mockRejectedValue(error);

        await expect(service.remove(id, authorId)).rejects.toBe(error);
      });
    });
  });
});
