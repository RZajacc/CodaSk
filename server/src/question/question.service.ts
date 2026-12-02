import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CreateQuestionDto } from './dto/create-question.dto';
import { UpdateQuestionDto } from './dto/update-question.dto';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Question } from './entities/question.entity';
import { Answer } from '../answer/entities/answer.entity';
import { Connection, Model, Types } from 'mongoose';
import { UserService } from '../user/user.service';
import { QuestionSort } from './question-sort.enum';

@Injectable()
export class QuestionService {
  constructor(
    @InjectModel(Question.name) private questionModel: Model<Question>,
    @InjectModel(Answer.name) private answerModel: Model<Answer>,
    @InjectConnection() private readonly connection: Connection,
    private readonly userService: UserService,
  ) {}

  // Fields to populate
  private readonly populateFindByQuery = [
    {
      path: 'author',
      select: ['user_photo', 'first_name'],
    },
    {
      path: 'tags',
      select: ['name'],
    },
  ];

  private readonly populateFindById = [
    {
      path: 'author',
      select: ['user_photo', 'first_name'],
    },
    {
      path: 'answers',
      select: 'message votes posted_on author',
      populate: {
        path: 'author',
        select: 'user_photo first_name',
      },
    },
    {
      path: 'tags',
      select: ['name'],
    },
  ];

  async create(createQuestionDto: CreateQuestionDto) {
    return this.connection.transaction(
      async (session) => {
        const questionId = new Types.ObjectId();
        const authorExists = await this.userService.addQuestion(
          createQuestionDto.author,
          questionId,
          session,
        );
        if (!authorExists) {
          throw new NotFoundException('Author not found');
        }

        // Only persist creation fields; undeclared request properties are not whitelisted.
        const [question] = await this.questionModel.create(
          [
            {
              _id: questionId,
              author: new Types.ObjectId(createQuestionDto.author),
              title: createQuestionDto.title,
              problem_description: createQuestionDto.problem_description,
              solution_tried: createQuestionDto.solution_tried,
              ...(createQuestionDto.module !== undefined && {
                module: createQuestionDto.module,
              }),
              ...(createQuestionDto.github_repo !== undefined && {
                github_repo: createQuestionDto.github_repo,
              }),
              ...(createQuestionDto.tags !== undefined && {
                tags:
                  createQuestionDto.tags?.map((id) => new Types.ObjectId(id)) ??
                  createQuestionDto.tags,
              }),
              posted_on: new Date(),
            },
          ],
          { session },
        );
        return question;
      },
      { readPreference: 'primary' },
    );
  }

  async findAll(filter: QuestionSort) {
    switch (filter) {
      case QuestionSort.All: {
        return this.questionModel
          .find()
          .populate(this.populateFindByQuery)
          .sort({ posted_on: -1 })
          .lean()
          .exec();
      }
      case QuestionSort.Popular: {
        return this.questionModel
          .find()
          .populate(this.populateFindByQuery)
          .sort({ answersCount: -1, posted_on: -1 })
          .lean()
          .exec();
      }
      case QuestionSort.Unanswered: {
        return this.questionModel
          .find()
          .populate(this.populateFindByQuery)
          .sort({ answersCount: 1, posted_on: -1 })
          .lean()
          .exec();
      }
      case QuestionSort.Oldest: {
        return this.questionModel
          .find()
          .populate(this.populateFindByQuery)
          .sort({ posted_on: 1 })
          .lean()
          .exec();
      }
      case QuestionSort.Solved: {
        return this.questionModel
          .find()
          .populate(this.populateFindByQuery)
          .sort({ status: 1 })
          .lean()
          .exec();
      }
      default:
        throw new BadRequestException('Invalid question filter');
    }
  }

  async findOne(id: Types.ObjectId) {
    // Find the question and populate the related author, answers, and tags.
    const question = await this.questionModel
      .findById(id)
      .populate(this.populateFindById)
      .lean()
      .exec();

    // Throw a 404 when no question exists for the provided ID.
    if (!question) {
      throw new NotFoundException('Question not found');
    }

    // Return the question as a plain object from the lean query.
    return question;
  }

  async update(
    id: Types.ObjectId,
    userId: string,
    updateQuestionDto: UpdateQuestionDto,
  ) {
    // Validate that the user ID is a valid ObjectId.
    if (!Types.ObjectId.isValid(userId)) {
      throw new BadRequestException('Invalid user ID');
    }

    const question = await this.questionModel.findById(id).exec();

    // Throw a 404 if the question does not exist.
    if (!question) {
      throw new NotFoundException('Question not found');
    }

    // The author may be stored as an ObjectId or populated as a user.
    const authorId =
      question.author instanceof Types.ObjectId
        ? question.author
        : question.author?._id;

    if (!authorId?.equals(userId)) {
      throw new ForbiddenException('Only the author can update this question');
    }

    // Allow only editable fields; DTO types alone do not filter runtime input.
    const {
      title,
      problem_description,
      solution_tried,
      module,
      github_repo,
      tags,
      status,
    } = updateQuestionDto;
    const updatedQuestion = await this.questionModel
      .findByIdAndUpdate(
        id,
        {
          ...(title !== undefined && { title }),
          ...(problem_description !== undefined && { problem_description }),
          ...(solution_tried !== undefined && { solution_tried }),
          ...(module !== undefined && { module }),
          ...(github_repo !== undefined && { github_repo }),
          ...(tags !== undefined && { tags }),
          ...(status !== undefined && { status }),
        },
        { new: true, runValidators: true },
      )
      .exec();

    // The question may have been deleted after the initial lookup.
    if (!updatedQuestion) {
      throw new NotFoundException('Question not found');
    }

    return updatedQuestion;
  }

  async remove(id: Types.ObjectId, userId: string): Promise<void> {
    // Validate that the client ID is a valid ObjectId.
    if (!Types.ObjectId.isValid(userId)) {
      throw new BadRequestException('Invalid user ID');
    }

    await this.connection.transaction(
      async (session) => {
        const question = await this.questionModel
          .findById(id, null, { session })
          .exec();
        if (!question) {
          throw new NotFoundException('Question not found');
        }

        const authorId =
          question.author instanceof Types.ObjectId
            ? question.author
            : question.author?._id;
        if (!authorId?.equals(userId)) {
          throw new ForbiddenException(
            'Only the author can delete this question',
          );
        }

        await this.answerModel.deleteMany({ question: id }, { session }).exec();

        const deletedQuestion = await this.questionModel
          .findByIdAndDelete(id, { session })
          .exec();
        if (!deletedQuestion) {
          throw new NotFoundException('Question not found');
        }
      },
      { readPreference: 'primary' },
    );
  }
}
