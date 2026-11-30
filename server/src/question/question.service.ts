import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateQuestionDto } from './dto/create-question.dto';
import { UpdateQuestionDto } from './dto/update-question.dto';
import { InjectModel } from '@nestjs/mongoose';
import { Question } from './entities/question.entity';
import { Model } from 'mongoose';
import { UserService } from '../user/user.service';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';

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
    // Resolve the author ID whether the DTO contains a user document or an ID.
    const author = createQuestionDto.author;
    const authorId =
      typeof author === 'object' && author !== null && '_id' in author
        ? String(author._id)
        : String(author);

    // Validate the ID before using it to look up the author.
    new ParseObjectIdPipe().transform(authorId);
    const user = await this.userService.findOne(authorId);

    // Do not create a question for an author that does not exist.
    if (!user) {
      throw new NotFoundException('Author not found');
    }

    // Persist the question after confirming its author is valid.
    return this.questionModel.create(createQuestionDto);
  }

  findAll() {
    return this.questionModel.find().lean().exec();
  }

  async findByQuery(filter: string) {
    switch (filter) {
      case 'All': {
        return this.questionModel
          .find()
          .populate(this.populateFindByQuery)
          .sort({ posted_on: -1 })
          .lean()
          .exec();
      }
      case 'Popular': {
        return this.questionModel
          .find()
          .populate(this.populateFindByQuery)
          .sort({ answersCount: -1, posted_on: -1 })
          .lean()
          .exec();
      }
      case 'Unanswered': {
        return this.questionModel
          .find()
          .populate(this.populateFindByQuery)
          .sort({ answersCount: 1, posted_on: -1 })
          .lean()
          .exec();
      }
      case 'Oldest': {
        return this.questionModel
          .find()
          .populate(this.populateFindByQuery)
          .sort({ posted_on: 1 })
          .lean()
          .exec();
      }
      case 'Solved': {
        return this.questionModel
          .find()
          .populate(this.populateFindByQuery)
          .sort({ status: 1 })
          .lean()
          .exec();
      }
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

  update(id: number, updateQuestionDto: UpdateQuestionDto) {
    return `This action updates a #${id} question`;
  }

  remove(id: number) {
    return `This action removes a #${id} question`;
  }
}
