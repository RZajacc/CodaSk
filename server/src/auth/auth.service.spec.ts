import { ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import { Types } from 'mongoose';
import { UserService } from '../user/user.service';
import { AuthService } from './auth.service';

jest.mock('bcrypt', () => ({
  compare: jest.fn(),
  genSalt: jest.fn(),
  hash: jest.fn(),
}));

describe('AuthService', () => {
  let service: AuthService;
  const userService = {
    findByEmail: jest.fn(),
    findOne: jest.fn(),
    register: jest.fn(),
    update: jest.fn(),
  };
  const jwtService = { signAsync: jest.fn() };
  const configService = { get: jest.fn() };
  const compare = jest.mocked<
    (data: string, encrypted: string) => Promise<boolean>
  >(bcrypt.compare);
  const genSalt = jest.mocked<() => Promise<string>>(bcrypt.genSalt);
  const hash = jest.mocked<(data: string, salt: string) => Promise<string>>(
    bcrypt.hash,
  );
  const userId = new Types.ObjectId('65a000000000000000000001');
  const user = {
    _id: userId,
    email: 'user@example.invalid',
    password: 'hashed-password',
    refreshToken: 'hashed-refresh-token',
  };
  const tokens = { accessToken: 'access-token', refreshToken: 'refresh-token' };

  beforeEach(async () => {
    jest.resetAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UserService, useValue: userService },
        { provide: JwtService, useValue: jwtService },
        { provide: ConfigService, useValue: configService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  describe('validateUser', () => {
    it('returns the user without the password when credentials match', async () => {
      userService.findByEmail.mockResolvedValue(user);
      compare.mockResolvedValue(true);

      const result = await service.validateUser(user.email, 'password');

      expect(userService.findByEmail).toHaveBeenCalledWith(user.email);
      expect(compare).toHaveBeenCalledWith('password', user.password);
      expect(result).toEqual({
        _id: userId,
        email: user.email,
        refreshToken: user.refreshToken,
      });
      expect(result).not.toHaveProperty('password');
    });

    it('returns null when the user does not exist', async () => {
      userService.findByEmail.mockResolvedValue(null);

      await expect(
        service.validateUser(user.email, 'password'),
      ).resolves.toBeNull();
      expect(compare).not.toHaveBeenCalled();
    });

    it('returns null when the password does not match', async () => {
      userService.findByEmail.mockResolvedValue(user);
      compare.mockResolvedValue(false);

      await expect(
        service.validateUser(user.email, 'wrong'),
      ).resolves.toBeNull();
    });
  });

  describe('register', () => {
    it('returns the user created by the user service', async () => {
      const dto = { email: user.email, password: 'password' };
      userService.register.mockResolvedValue(user);

      await expect(service.register(dto)).resolves.toBe(user);
      expect(userService.register).toHaveBeenCalledWith(dto);
    });
  });

  describe('login', () => {
    it('issues tokens and stores the refresh token', async () => {
      const getTokens = jest
        .spyOn(service, 'getTokens')
        .mockResolvedValue(tokens);
      const updateRefreshToken = jest
        .spyOn(service, 'updateRefreshToken')
        .mockResolvedValue(undefined);

      await expect(
        service.login(userId.toHexString(), user.email),
      ).resolves.toBe(tokens);
      expect(getTokens).toHaveBeenCalledWith(userId.toHexString(), user.email);
      expect(updateRefreshToken).toHaveBeenCalledWith(
        userId.toHexString(),
        tokens.refreshToken,
      );
    });

    it('propagates a failure to store the refresh token', async () => {
      const error = new Error('Database unavailable');
      jest.spyOn(service, 'getTokens').mockResolvedValue(tokens);
      jest.spyOn(service, 'updateRefreshToken').mockRejectedValue(error);

      await expect(
        service.login(userId.toHexString(), user.email),
      ).rejects.toBe(error);
    });
  });

  describe('logout', () => {
    it('clears the stored refresh token', async () => {
      userService.update.mockResolvedValue(user);

      await expect(service.logout(userId.toHexString())).resolves.toBe(
        'Logging out successful',
      );
      expect(userService.update).toHaveBeenCalledWith(userId.toHexString(), {
        refreshToken: '',
      });
    });
  });

  describe('refreshTokens', () => {
    it.each([null, { ...user, refreshToken: '' }])(
      'rejects a missing user or stored refresh token',
      async (storedUser) => {
        userService.findOne.mockResolvedValue(storedUser);

        await expect(
          service.refreshTokens(userId.toHexString(), tokens.refreshToken),
        ).rejects.toThrow(ForbiddenException);
        expect(compare).not.toHaveBeenCalled();
      },
    );

    it('rejects a mismatched refresh token', async () => {
      userService.findOne.mockResolvedValue(user);
      compare.mockResolvedValue(false);

      await expect(
        service.refreshTokens(userId.toHexString(), 'wrong-token'),
      ).rejects.toThrow(ForbiddenException);
      expect(userService.update).not.toHaveBeenCalled();
    });

    it('issues and stores new tokens when the refresh token matches', async () => {
      userService.findOne.mockResolvedValue(user);
      compare.mockResolvedValue(true);
      const getTokens = jest
        .spyOn(service, 'getTokens')
        .mockResolvedValue(tokens);
      const updateRefreshToken = jest
        .spyOn(service, 'updateRefreshToken')
        .mockResolvedValue(undefined);

      await expect(
        service.refreshTokens(userId.toHexString(), 'old-token'),
      ).resolves.toBe(tokens);
      expect(compare).toHaveBeenCalledWith('old-token', user.refreshToken);
      expect(getTokens).toHaveBeenCalledWith(userId.toHexString(), user.email);
      expect(updateRefreshToken).toHaveBeenCalledWith(
        userId.toHexString(),
        tokens.refreshToken,
      );
    });
  });

  describe('updateRefreshToken', () => {
    it('stores a salted hash rather than the raw refresh token', async () => {
      genSalt.mockResolvedValue('salt');
      hash.mockResolvedValue('new-hash');

      await service.updateRefreshToken(
        userId.toHexString(),
        tokens.refreshToken,
      );

      expect(hash).toHaveBeenCalledWith(tokens.refreshToken, 'salt');
      expect(userService.update).toHaveBeenCalledWith(userId.toHexString(), {
        refreshToken: 'new-hash',
      });
    });
  });

  describe('getTokens', () => {
    it('signs access and refresh tokens with their respective configuration', async () => {
      const values: Record<string, string> = {
        'auth.accessToken.secret': 'access-secret',
        'auth.accessToken.expiresIn': '15m',
        'auth.refreshToken.secret': 'refresh-secret',
        'auth.refreshToken.expiresIn': '7d',
      };
      configService.get.mockImplementation((key: string) => values[key]);
      jwtService.signAsync
        .mockResolvedValueOnce(tokens.accessToken)
        .mockResolvedValueOnce(tokens.refreshToken);

      await expect(
        service.getTokens(userId.toHexString(), user.email),
      ).resolves.toEqual(tokens);
      const payload = { sub: userId.toHexString(), email: user.email };
      expect(jwtService.signAsync).toHaveBeenNthCalledWith(1, payload, {
        secret: 'access-secret',
        expiresIn: '15m',
      });
      expect(jwtService.signAsync).toHaveBeenNthCalledWith(2, payload, {
        secret: 'refresh-secret',
        expiresIn: '7d',
      });
    });
  });
});
