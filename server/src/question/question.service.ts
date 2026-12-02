import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CreateQuestionDto } from './dto/create-question.dto';
import { UpdateQuestionDto } from './dto/update-question.dto';
import { InjectModel } from '@nestjs/mongoose';
import { Question } from './entities/question.entity';
import { Model, Types } from 'mongoose';
import { UserService } from '../user/user.service';
import { QuestionSort } from './question-sort.enum';

@Injectable()
export class QuestionService {
  constructor(
    @InjectModel(Question.name) private questionModel: Model<Question>,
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
    // Confirm the requested author exists before saving the question.
    const user = await this.userService.findOne(createQuestionDto.author);
    if (!user) {
      throw new NotFoundException('Author not found');
    }

    // Convert the author and optional tag IDs to MongoDB ObjectIds, then create the question.
    return this.questionModel.create({
      ...createQuestionDto,
      author: new Types.ObjectId(createQuestionDto.author),
      ...(createQuestionDto.tags != null && {
        tags: createQuestionDto.tags.map((id) => new Types.ObjectId(id)),
      }),
      posted_on: new Date(),
    });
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

  async findOne(id: string) {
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

  update(id: string, userId: string, updateQuestionDto: UpdateQuestionDto) {
    return `This action updates a #${id} question`;
  }

  remove(id: string) {
    return `This action removes a #${id} question`;
  }
}
