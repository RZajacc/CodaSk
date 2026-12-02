import { getModelToken } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import request from 'supertest';
import { sampleData, sampleIds } from '../../test/fixtures/sample-data';
import { IntegrationTestSetup } from '../../test/integration-test-setup';
import { UserService } from '../user/user.service';
import { Question } from './entities/question.entity';
import { QuestionService } from './question.service';

describe('QuestionController (integration)', () => {
  let setup: IntegrationTestSetup;
  let authorization: string;

  beforeAll(async () => {
    setup = await IntegrationTestSetup.create();
    authorization = await setup.createAuthorizationHeader(
      sampleIds.author.toHexString(),
    );
  });

  beforeEach(async () => {
    await setup.seedDatabase();
  });

  afterEach(async () => {
    await setup?.cleanDatabase();
  });

  afterAll(async () => {
    await setup?.close();
  });

  describe('GET /question', () => {
    const olderId = new Types.ObjectId('65a000000000000000000006');
    const newerId = new Types.ObjectId('65a000000000000000000007');

    beforeEach(async () => {
      const db = setup.getConnection().db;
      if (!db) {
        throw new Error('Integration test database is not connected');
      }

      const questions = db.collection('questions');
      await questions.updateOne(
        { _id: sampleIds.question },
        { $set: { answersCount: 1 } },
      );
      await questions.insertMany([
        {
          ...sampleData.questions[0],
          _id: olderId,
          posted_on: new Date('2023-01-01T00:00:00.000Z'),
          answersCount: 4,
          status: 'solved',
        },
        {
          ...sampleData.questions[0],
          _id: newerId,
          posted_on: new Date('2025-01-01T00:00:00.000Z'),
          answersCount: 0,
          status: 'unanswered',
        },
      ]);
    });

    it.each([
      ['All', [newerId, sampleIds.question, olderId]],
      ['Oldest', [olderId, sampleIds.question, newerId]],
      ['Popular', [olderId, sampleIds.question, newerId]],
      ['Unanswered', [newerId, sampleIds.question, olderId]],
    ])('returns all questions ordered by %s', async (filter, ids) => {
      const response = await request(setup.getHttpServer())
        .get('/question')
        .query({ filter })
        .expect(200);

      const body: unknown = response.body;
      if (!Array.isArray(body)) {
        throw new Error('Expected an array of questions');
      }
      const questions: unknown[] = body;
      expect(questions).toHaveLength(3);
      ids.forEach((id, index) => {
        expect(questions[index]).toEqual(
          expect.objectContaining({ _id: id.toHexString() }),
        );
      });
      expect(questions).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            _id: sampleIds.question.toHexString(),
            author: {
              _id: sampleIds.author.toHexString(),
              first_name: sampleData.users[0].first_name,
            },
            tags: [
              {
                _id: sampleIds.tag.toHexString(),
                name: sampleData.tags[0].name,
              },
            ],
          }),
        ]),
      );
    });

    it('puts solved questions first without excluding other questions', async () => {
      const response = await request(setup.getHttpServer())
        .get('/question')
        .query({ filter: 'Solved' })
        .expect(200);

      expect(response.body).toHaveLength(3);
      expect(response.body).toMatchObject([
        { _id: olderId.toHexString(), status: 'solved' },
        {},
        {},
      ]);
      expect(response.body).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ _id: sampleIds.question.toHexString() }),
          expect.objectContaining({ _id: newerId.toHexString() }),
        ]),
      );
    });

    it.each(['/question', '/question?filter=', '/question?filter=invalid'])(
      'rejects a missing or invalid filter at %s',
      async (url) => {
        await request(setup.getHttpServer()).get(url).expect(400);
      },
    );
  });

  describe('POST /question', () => {
    const question = {
      author: sampleIds.author.toHexString(),
      title: 'How can I test this endpoint?',
      problem_description: 'I want to verify a question is persisted.',
      solution_tried: 'I tried using an integration test.',
      tags: [sampleIds.tag.toHexString()],
    };

    it.each([
      { description: 'without a client timestamp', input: {} },
      {
        description: 'with a client timestamp',
        input: { posted_on: '2000-01-01T00:00:00.000Z' },
      },
    ])(
      'sets and returns the server timestamp $description',
      async ({ input }) => {
        const before = Date.now();
        const response = await request(setup.getHttpServer())
          .post('/question')
          .set('Authorization', authorization)
          .send({ ...question, ...input })
          .expect(201);
        const after = Date.now();

        const db = setup.getConnection().db;
        if (!db) {
          throw new Error('Integration test database is not connected');
        }
        const stored = await db
          .collection('questions')
          .findOne({ title: question.title });

        const postedOn: unknown = stored?.posted_on;
        if (!(postedOn instanceof Date)) {
          throw new Error('Expected the persisted posting date');
        }
        expect(postedOn.getTime()).toBeGreaterThanOrEqual(before);
        expect(postedOn.getTime()).toBeLessThanOrEqual(after);
        expect(stored).toEqual(
          expect.objectContaining({
            author: sampleIds.author,
            tags: [sampleIds.tag],
          }),
        );
        expect(response.body).toEqual(
          expect.objectContaining({
            ...question,
            _id: stored?._id.toHexString(),
            posted_on: postedOn.toISOString(),
          }),
        );

        const author = await db
          .collection('users')
          .findOne({ _id: sampleIds.author });
        expect(author?.questions).toEqual([sampleIds.question, stored?._id]);

        const profile = await request(setup.getHttpServer())
          .get(`/user/${sampleIds.author.toHexString()}`)
          .set('Authorization', authorization)
          .expect(200);
        expect(profile.body).toEqual(
          expect.objectContaining({
            questions: expect.arrayContaining([
              expect.objectContaining({
                _id: stored?._id.toHexString(),
                title: question.title,
              }),
            ]),
          }),
        );
        const user = await setup
          .getApp()
          .get(UserService)
          .findByEmail(sampleData.users[0].email);
        expect(user?.questions).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              _id: stored?._id,
              title: question.title,
            }),
          ]),
        );
      },
    );

    it('rolls back the author reference if creating the question fails', async () => {
      const db = setup.getConnection().db;
      if (!db) {
        throw new Error('Integration test database is not connected');
      }
      const model = setup.getApp().get<Model<Question>>(
        getModelToken(Question.name),
      );
      const error = new Error('Question creation failed');
      const createQuestion = jest
        .spyOn(model, 'create')
        .mockImplementationOnce(() => {
          throw error;
        });

      try {
        await expect(
          setup.getApp().get(QuestionService).create(question),
        ).rejects.toBe(error);
      } finally {
        createQuestion.mockRestore();
      }

      const author = await db
        .collection('users')
        .findOne({ _id: sampleIds.author });
      expect(author?.questions).toEqual([sampleIds.question]);
      expect(await db.collection('questions').countDocuments()).toBe(1);
    });

    it.each([
      { ...question, author: 'invalid-id' },
      { ...question, author: undefined },
      { ...question, tags: ['invalid-id'] },
    ])('rejects invalid IDs before creating a question', async (invalid) => {
      await request(setup.getHttpServer())
        .post('/question')
        .set('Authorization', authorization)
        .send(invalid)
        .expect(400);

      const db = setup.getConnection().db;
      if (!db) {
        throw new Error('Integration test database is not connected');
      }
      expect(await db.collection('questions').countDocuments()).toBe(1);
    });

    it.each([sampleIds.answerAuthor.toHexString(), '65a000000000000000000099'])(
      'rejects a different author without creating a question',
      async (author) => {
        await request(setup.getHttpServer())
          .post('/question')
          .set('Authorization', authorization)
          .send({ ...question, author })
          .expect(403);

        const db = setup.getConnection().db;
        if (!db) {
          throw new Error('Integration test database is not connected');
        }
        expect(await db.collection('questions').countDocuments()).toBe(1);
      },
    );

    it.each([
      { description: 'missing', token: '' },
      { description: 'invalid', token: 'Bearer invalid' },
    ])(
      'rejects a $description access token without creating a question',
      async ({ token }) => {
        const requestBuilder = request(setup.getHttpServer()).post('/question');
        if (token) {
          requestBuilder.set('Authorization', token);
        }
        await requestBuilder.send(question).expect(401);

        const db = setup.getConnection().db;
        if (!db) {
          throw new Error('Integration test database is not connected');
        }
        expect(await db.collection('questions').countDocuments()).toBe(1);
      },
    );
  });

  describe('GET /question/:id', () => {
    it('returns the seeded question with its populated relations', async () => {
      const response = await request(setup.getHttpServer())
        .get(`/question/${sampleIds.question.toHexString()}`)
        .set('Authorization', authorization)
        .expect(200);

      expect(response.body).toEqual(
        expect.objectContaining({
          _id: sampleIds.question.toHexString(),
          title: sampleData.questions[0].title,
          author: {
            _id: sampleIds.author.toHexString(),
            first_name: sampleData.users[0].first_name,
          },
          tags: [
            { _id: sampleIds.tag.toHexString(), name: sampleData.tags[0].name },
          ],
          answers: [
            {
              _id: sampleIds.answer.toHexString(),
              message: sampleData.answers[0].message,
              posted_on: sampleData.answers[0].posted_on.toISOString(),
              votes: [],
              author: {
                _id: sampleIds.answerAuthor.toHexString(),
                first_name: sampleData.users[1].first_name,
              },
            },
          ],
        }),
      );
    });

    it('requires authentication', async () => {
      await request(setup.getHttpServer())
        .get(`/question/${sampleIds.question.toHexString()}`)
        .expect(401);
    });

    it('rejects an invalid id', async () => {
      await request(setup.getHttpServer())
        .get('/question/invalid-id')
        .set('Authorization', authorization)
        .expect(400);
    });

    it('returns 404 for a nonexistent question', async () => {
      await request(setup.getHttpServer())
        .get('/question/65a000000000000000000099')
        .set('Authorization', authorization)
        .expect(404);
    });
  });

  describe('PATCH /question/:id', () => {
    it("updates the author's question while ignoring protected fields", async () => {
      const response = await request(setup.getHttpServer())
        .patch(`/question/${sampleIds.question.toHexString()}`)
        .set('Authorization', authorization)
        .send({
          title: 'Updated question',
          author: sampleIds.answerAuthor.toHexString(),
          posted_on: '2000-01-01T00:00:00.000Z',
        })
        .expect(200);

      expect(response.body).toEqual(
        expect.objectContaining({
          _id: sampleIds.question.toHexString(),
          author: sampleIds.author.toHexString(),
          title: 'Updated question',
          posted_on: sampleData.questions[0].posted_on.toISOString(),
        }),
      );

      const db = setup.getConnection().db;
      if (!db) {
        throw new Error('Integration test database is not connected');
      }
      const stored = await db
        .collection('questions')
        .findOne({ _id: sampleIds.question });
      expect(stored).toEqual(
        expect.objectContaining({
          author: sampleIds.author,
          title: 'Updated question',
          posted_on: sampleData.questions[0].posted_on,
        }),
      );
    });

    it('rejects an authenticated user who is not the author', async () => {
      const otherAuthorization = await setup.createAuthorizationHeader(
        sampleIds.answerAuthor.toHexString(),
      );

      await request(setup.getHttpServer())
        .patch(`/question/${sampleIds.question.toHexString()}`)
        .set('Authorization', otherAuthorization)
        .send({ title: 'Unauthorized update' })
        .expect(403);
    });

    it('requires authentication', async () => {
      await request(setup.getHttpServer())
        .patch(`/question/${sampleIds.question.toHexString()}`)
        .send({ title: 'Updated question' })
        .expect(401);
    });

    it('rejects an invalid question id', async () => {
      await request(setup.getHttpServer())
        .patch('/question/invalid-id')
        .set('Authorization', authorization)
        .send({ title: 'Updated question' })
        .expect(400);
    });

    it('rejects invalid update fields', async () => {
      await request(setup.getHttpServer())
        .patch(`/question/${sampleIds.question.toHexString()}`)
        .set('Authorization', authorization)
        .send({ title: 123 })
        .expect(400);
    });

    it('accepts valid optional fields in a partial update', async () => {
      const update = {
        module: 'MODULE 3',
        github_repo: 'myrepo.github',
        tags: [sampleIds.tag.toHexString()],
        status: 'solved',
      };

      const response = await request(setup.getHttpServer())
        .patch(`/question/${sampleIds.question.toHexString()}`)
        .set('Authorization', authorization)
        .send(update)
        .expect(200);

      expect(response.body).toEqual(expect.objectContaining(update));
    });

    it.each([
      'title',
      'problem_description',
      'solution_tried',
      'module',
      'github_repo',
      'tags',
      'status',
    ])('rejects null for %s', async (field) => {
      const db = setup.getConnection().db;
      if (!db) {
        throw new Error('Integration test database is not connected');
      }
      const original = await db
        .collection('questions')
        .findOne({ _id: sampleIds.question });

      await request(setup.getHttpServer())
        .patch(`/question/${sampleIds.question.toHexString()}`)
        .set('Authorization', authorization)
        .send({ [field]: null })
        .expect(400);

      const stored = await db
        .collection('questions')
        .findOne({ _id: sampleIds.question });
      expect(stored).toEqual(original);
    });

    it('returns 404 for a nonexistent question', async () => {
      await request(setup.getHttpServer())
        .patch('/question/65a000000000000000000099')
        .set('Authorization', authorization)
        .send({ title: 'Updated question' })
        .expect(404);
    });
  });

  describe('question deletion transaction', () => {
    it('deletes the question and its answers without deleting other answers', async () => {
      const db = setup.getConnection().db;
      if (!db) {
        throw new Error('Integration test database is not connected');
      }
      const otherQuestionId = new Types.ObjectId('65a000000000000000000008');
      const otherAnswerId = new Types.ObjectId('65a000000000000000000009');
      await db.collection('answers').insertOne({
        ...sampleData.answers[0],
        _id: otherAnswerId,
        question: otherQuestionId,
      });

      await request(setup.getHttpServer())
        .delete(`/question/${sampleIds.question.toHexString()}`)
        .set('Authorization', authorization)
        .expect(200);

      expect(
        await db.collection('questions').findOne({ _id: sampleIds.question }),
      ).toBeNull();
      expect(
        await db.collection('answers').findOne({ _id: sampleIds.answer }),
      ).toBeNull();
      expect(
        await db.collection('answers').findOne({ _id: otherAnswerId }),
      ).not.toBeNull();
    });

    it('rolls back answer deletion if question deletion fails', async () => {
      const db = setup.getConnection().db;
      if (!db) {
        throw new Error('Integration test database is not connected');
      }
      const model = setup.getApp().get<Model<Question>>(
        getModelToken(Question.name),
      );
      const error = new Error('Question deletion failed');
      const deleteQuestion = jest
        .spyOn(model, 'findByIdAndDelete')
        .mockImplementationOnce(() => {
          throw error;
        });

      try {
        await expect(
          setup
            .getApp()
            .get(QuestionService)
            .remove(sampleIds.question, sampleIds.author.toHexString()),
        ).rejects.toBe(error);
      } finally {
        deleteQuestion.mockRestore();
      }

      expect(
        await db.collection('questions').findOne({ _id: sampleIds.question }),
      ).not.toBeNull();
      expect(
        await db.collection('answers').findOne({ _id: sampleIds.answer }),
      ).not.toBeNull();
    });
  });
});
