import * as bcrypt from 'bcrypt';
import request from 'supertest';
import { sampleData, sampleIds } from '../../test/fixtures/sample-data';
import { IntegrationTestSetup } from '../../test/integration-test-setup';
import { CreateUserDto } from './dto/create-user.dto';
import { UserService } from './user.service';

describe('User (integration)', () => {
  let setup: IntegrationTestSetup;
  let service: UserService;
  let authorization: string;

  beforeAll(async () => {
    setup = await IntegrationTestSetup.create();
    service = setup.getApp().get(UserService);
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

  describe('internal user service methods', () => {
    it('creates a user and finds it by email', async () => {
      const dto = Object.assign(new CreateUserDto(), {
        email: 'create-test@example.invalid',
        password: 'password123',
        first_name: 'Created',
      });

      const created = await service.create(dto);
      const found = await service.findByEmail(dto.email);

      expect(found).toEqual(
        expect.objectContaining({
          _id: created._id,
          email: dto.email,
          first_name: dto.first_name,
          password: dto.password,
        }),
      );
      await expect(
        service.findByEmail('missing@example.invalid'),
      ).resolves.toBeNull();
    });

    it('registers a user with a hashed password and rejects duplicates', async () => {
      const dto = {
        email: 'register-test@example.invalid',
        password: 'password123',
      };
      const registered = await service.register(dto);
      const found = await service.findByEmail(dto.email);

      expect(found?._id).toEqual(registered._id);
      expect(found?.password).not.toBe(dto.password);
      if (!found?.password) {
        throw new Error('Expected the registered password hash');
      }
      expect(await bcrypt.compare(dto.password, found.password)).toBe(true);
      await expect(service.register(dto)).rejects.toMatchObject({
        status: 409,
      });
    });
  });

  describe('GET /user', () => {
    it('returns users without passwords', async () => {
      const response = await request(setup.getHttpServer())
        .get('/user')
        .set('Authorization', authorization)
        .expect(200);

      const body: unknown = response.body;
      if (!Array.isArray(body)) {
        throw new Error('Expected an array of users');
      }
      const users: unknown[] = body;
      expect(users).toHaveLength(sampleData.users.length);
      expect(users).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            _id: sampleIds.author.toHexString(),
            email: sampleData.users[0].email,
          }),
          expect.objectContaining({
            _id: sampleIds.answerAuthor.toHexString(),
            email: sampleData.users[1].email,
          }),
        ]),
      );
      users.forEach((user) => expect(user).not.toHaveProperty('password'));
    });
  });

  describe('GET /user/:id', () => {
    it('returns a user with populated relations and without the password', async () => {
      const response = await request(setup.getHttpServer())
        .get(`/user/${sampleIds.author.toHexString()}`)
        .set('Authorization', authorization)
        .expect(200);

      expect(response.body).toEqual(
        expect.objectContaining({
          _id: sampleIds.author.toHexString(),
          email: sampleData.users[0].email,
          questions: [
            expect.objectContaining({
              _id: sampleIds.question.toHexString(),
              title: sampleData.questions[0].title,
            }),
          ],
          saved_tags: [
            expect.objectContaining({
              _id: sampleIds.tag.toHexString(),
              name: sampleData.tags[0].name,
            }),
          ],
          answers: [],
        }),
      );
      expect(response.body).not.toHaveProperty('password');
    });

    it('returns an empty response for a nonexistent user', async () => {
      const response = await request(setup.getHttpServer())
        .get('/user/65a000000000000000000099')
        .set('Authorization', authorization)
        .expect(200);

      expect(response.text).toBe('');
    });
  });

  describe('PATCH /user/:id', () => {
    it('updates and returns the user', async () => {
      const response = await request(setup.getHttpServer())
        .patch(`/user/${sampleIds.answerAuthor.toHexString()}`)
        .set('Authorization', authorization)
        .send({ first_name: 'Updated' })
        .expect(200);

      expect(response.body).toEqual(
        expect.objectContaining({
          _id: sampleIds.answerAuthor.toHexString(),
          first_name: 'Updated',
        }),
      );
      const updated = await service.findOne(
        sampleIds.answerAuthor.toHexString(),
      );
      expect(updated?.first_name).toBe('Updated');
    });

    it('returns 404 for a nonexistent user', async () => {
      await request(setup.getHttpServer())
        .patch('/user/65a000000000000000000099')
        .set('Authorization', authorization)
        .send({ first_name: 'Updated' })
        .expect(404);
    });

    it('rejects invalid update data', async () => {
      await request(setup.getHttpServer())
        .patch(`/user/${sampleIds.answerAuthor.toHexString()}`)
        .set('Authorization', authorization)
        .send({ first_name: 123 })
        .expect(400);

      const unchanged = await service.findOne(
        sampleIds.answerAuthor.toHexString(),
      );
      expect(unchanged?.first_name).toBe(sampleData.users[1].first_name);
    });
  });

  describe('DELETE /user/:id', () => {
    it('deletes the user and returns no content', async () => {
      await request(setup.getHttpServer())
        .delete(`/user/${sampleIds.answerAuthor.toHexString()}`)
        .set('Authorization', authorization)
        .expect(204);

      await expect(
        service.findOne(sampleIds.answerAuthor.toHexString()),
      ).resolves.toBeNull();
    });

    it('returns 404 for a nonexistent user', async () => {
      await request(setup.getHttpServer())
        .delete('/user/65a000000000000000000099')
        .set('Authorization', authorization)
        .expect(404);
    });
  });

  it.each([
    ['get', '/user'],
    ['get', `/user/${sampleIds.author.toHexString()}`],
    ['patch', `/user/${sampleIds.author.toHexString()}`],
    ['delete', `/user/${sampleIds.answerAuthor.toHexString()}`],
  ] as const)('rejects unauthenticated %s %s', async (method, path) => {
    await request(setup.getHttpServer())[method](path).expect(401);
  });

  it.each(['get', 'patch', 'delete'] as const)(
    'rejects invalid IDs for %s /user/:id',
    async (method) => {
      await request(setup.getHttpServer())
        [method]('/user/invalid-id')
        .set('Authorization', authorization)
        .expect(400);
    },
  );
});
