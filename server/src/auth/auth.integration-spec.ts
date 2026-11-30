import * as bcrypt from 'bcrypt';
import request from 'supertest';
import { IntegrationTestSetup } from '../../test/integration-test-setup';

function findCookie(headers: unknown, name: string): string {
  if (!Array.isArray(headers)) {
    throw new Error('Expected Set-Cookie headers');
  }
  const cookie = headers.find(
    (value: unknown): value is string =>
      typeof value === 'string' && value.startsWith(`${name}=`),
  );
  if (!cookie) {
    throw new Error(`Missing ${name} cookie`);
  }
  return cookie;
}

describe('AuthController (integration)', () => {
  let setup: IntegrationTestSetup;
  const credentials = {
    email: 'auth-test@example.invalid',
    password: 'test-password-123',
  };

  beforeAll(async () => {
    setup = await IntegrationTestSetup.create();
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

  describe('POST /auth/register', () => {
    it('registers a user with a hashed password and rejects duplicates', async () => {
      await request(setup.getHttpServer())
        .post('/auth/register')
        .send(credentials)
        .expect(201)
        .expect(
          `Registered successfully user with email: ${credentials.email}`,
        );

      const db = setup.getConnection().db;
      if (!db) {
        throw new Error('Integration test database is not connected');
      }
      const user = await db
        .collection('users')
        .findOne({ email: credentials.email });
      const passwordHash: unknown = user?.password;
      if (typeof passwordHash !== 'string') {
        throw new Error('Expected a stored password hash');
      }
      expect(passwordHash).not.toBe(credentials.password);
      expect(await bcrypt.compare(credentials.password, passwordHash)).toBe(
        true,
      );

      await request(setup.getHttpServer())
        .post('/auth/register')
        .send(credentials)
        .expect(409);
      expect(
        await db
          .collection('users')
          .countDocuments({ email: credentials.email }),
      ).toBe(1);
    });

    it('rejects invalid registration data', async () => {
      await request(setup.getHttpServer())
        .post('/auth/register')
        .send({ email: 'not-an-email', password: 'short' })
        .expect(400);

      const db = setup.getConnection().db;
      if (!db) {
        throw new Error('Integration test database is not connected');
      }
      expect(
        await db.collection('users').countDocuments({ email: 'not-an-email' }),
      ).toBe(0);
    });
  });

  describe('login and authenticated routes', () => {
    beforeEach(async () => {
      await request(setup.getHttpServer())
        .post('/auth/register')
        .send(credentials)
        .expect(201);
    });

    it('rejects an incorrect password', async () => {
      await request(setup.getHttpServer())
        .post('/auth/login')
        .send({ ...credentials, password: 'wrong-password' })
        .expect(401);
    });

    it('logs in, accesses the profile, refreshes, and revokes refresh on logout', async () => {
      const login = await request(setup.getHttpServer())
        .post('/auth/login')
        .send(credentials)
        .expect(200);
      expect(login.body).toEqual(
        expect.objectContaining({ email: credentials.email }),
      );
      expect(login.body).not.toHaveProperty('password');
      const accessCookie = findCookie(
        login.headers['set-cookie'],
        'accessToken',
      );
      const refreshCookie = findCookie(
        login.headers['set-cookie'],
        'refreshToken',
      );
      for (const cookie of [accessCookie, refreshCookie]) {
        expect(cookie).toContain('HttpOnly');
        expect(cookie).toContain('Secure');
        expect(cookie).toContain('SameSite=Lax');
      }

      const db = setup.getConnection().db;
      if (!db) {
        throw new Error('Integration test database is not connected');
      }
      const user = await db
        .collection('users')
        .findOne({ email: credentials.email });
      const storedRefresh: unknown = user?.refreshToken;
      if (typeof storedRefresh !== 'string') {
        throw new Error('Expected a stored refresh token hash');
      }
      const refreshValue = refreshCookie
        .split(';')[0]
        .slice('refreshToken='.length);
      expect(storedRefresh).not.toBe(refreshValue);
      expect(await bcrypt.compare(refreshValue, storedRefresh)).toBe(true);

      const profile = await request(setup.getHttpServer())
        .get('/auth/profile')
        .set('Cookie', accessCookie.split(';')[0])
        .expect(200);
      expect(profile.body).toEqual(
        expect.objectContaining({ email: credentials.email }),
      );
      expect(profile.body).not.toHaveProperty('password');

      const refreshed = await request(setup.getHttpServer())
        .get('/auth/refresh')
        .set('Cookie', refreshCookie.split(';')[0])
        .expect(200);
      const newRefreshCookie = findCookie(
        refreshed.headers['set-cookie'],
        'refreshToken',
      );
      findCookie(refreshed.headers['set-cookie'], 'accessToken');

      const logout = await request(setup.getHttpServer())
        .post('/auth/logout')
        .set('Cookie', accessCookie.split(';')[0])
        .expect(200);
      expect(findCookie(logout.headers['set-cookie'], 'accessToken')).toContain(
        'Expires=',
      );
      expect(
        findCookie(logout.headers['set-cookie'], 'refreshToken'),
      ).toContain('Expires=');

      const loggedOut = await db
        .collection('users')
        .findOne({ email: credentials.email });
      expect(loggedOut?.refreshToken).toBe('');
      await request(setup.getHttpServer())
        .get('/auth/refresh')
        .set('Cookie', newRefreshCookie.split(';')[0])
        .expect(403);
    });
  });

  it.each([
    ['get', '/auth/profile'],
    ['get', '/auth/refresh'],
    ['post', '/auth/logout'],
  ] as const)('rejects unauthenticated %s %s', async (method, path) => {
    await request(setup.getHttpServer())[method](path).expect(401);
  });
});
