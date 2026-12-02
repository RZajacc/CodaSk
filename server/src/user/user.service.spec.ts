import { ConflictException, HttpStatus } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import { CreateUserDto } from './dto/create-user.dto';
import { User } from './entities/user.entity';
import { UserService } from './user.service';

jest.mock('bcrypt', () => ({
  genSalt: jest.fn(),
  hash: jest.fn(),
}));

const save = jest.fn();
const exec = jest.fn();
const query = {
  select: jest.fn().mockReturnThis(),
  populate: jest.fn().mockReturnThis(),
  lean: jest.fn().mockReturnThis(),
  exec,
};
const userModel = Object.assign(
  jest.fn(() => ({ save })),
  {
    find: jest.fn(),
    findOne: jest.fn(),
    findByIdAndUpdate: jest.fn(),
    findByIdAndDelete: jest.fn(),
  },
);

describe('UserService', () => {
  let service: UserService;
  const genSalt = jest.mocked<() => Promise<string>>(bcrypt.genSalt);
  const hash = jest.mocked<(data: string, salt: string) => Promise<string>>(
    bcrypt.hash,
  );
  const id = '65a000000000000000000001';
  const user = { _id: id, email: 'user@example.invalid' };
  const relations = [
    { path: 'questions' },
    { path: 'answers' },
    { path: 'saved_tags' },
  ];

  beforeEach(async () => {
    jest.clearAllMocks();
    save.mockReset();
    exec.mockReset();
    genSalt.mockReset();
    hash.mockReset();
    userModel.find.mockReturnValue(query);
    userModel.findOne.mockReturnValue(query);
    userModel.findByIdAndUpdate.mockReturnValue(query);
    userModel.findByIdAndDelete.mockReturnValue(query);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UserService,
        { provide: getModelToken(User.name), useValue: userModel },
      ],
    }).compile();

    service = module.get<UserService>(UserService);
  });

  describe('create', () => {
    it('saves and returns the created user', async () => {
      const dto = Object.assign(new CreateUserDto(), {
        email: user.email,
        password: 'password',
      });
      save.mockResolvedValue(user);

      await expect(service.create(dto)).resolves.toBe(user);
      expect(userModel).toHaveBeenCalledWith(dto);
      expect(save).toHaveBeenCalledTimes(1);
    });

    it('propagates save errors', async () => {
      const error = new Error('Database unavailable');
      save.mockRejectedValue(error);

      await expect(service.create(new CreateUserDto())).rejects.toBe(error);
    });
  });

  describe('findAll', () => {
    it('returns users without passwords', async () => {
      const users = [user];
      exec.mockResolvedValue(users);

      await expect(service.findAll()).resolves.toBe(users);
      expect(userModel.find).toHaveBeenCalledWith();
      expect(query.select).toHaveBeenCalledWith('-password');
      expect(query.lean).toHaveBeenCalled();
    });

    it('propagates database errors', async () => {
      const error = new Error('Database unavailable');
      exec.mockRejectedValue(error);

      await expect(service.findAll()).rejects.toBe(error);
    });
  });

  describe('findByEmail', () => {
    it('returns the user with populated relations', async () => {
      exec.mockResolvedValue(user);

      await expect(service.findByEmail(user.email)).resolves.toBe(user);
      expect(userModel.findOne).toHaveBeenCalledWith({ email: user.email });
      expect(query.populate).toHaveBeenCalledWith(relations);
      expect(query.lean).toHaveBeenCalled();
    });

    it('returns null when the user does not exist', async () => {
      exec.mockResolvedValue(null);

      await expect(service.findByEmail(user.email)).resolves.toBeNull();
    });
  });

  describe('findOne', () => {
    it('returns a user without the password and with populated relations', async () => {
      exec.mockResolvedValue(user);

      await expect(service.findOne(id)).resolves.toBe(user);
      expect(userModel.findOne).toHaveBeenCalledWith({ _id: id });
      expect(query.select).toHaveBeenCalledWith('-password');
      expect(query.populate).toHaveBeenCalledWith(relations);
      expect(query.lean).toHaveBeenCalled();
    });

    it('returns null when the user does not exist', async () => {
      exec.mockResolvedValue(null);

      await expect(service.findOne(id)).resolves.toBeNull();
    });

    it('propagates database errors', async () => {
      const error = new Error('Database unavailable');
      exec.mockRejectedValue(error);

      await expect(service.findOne(id)).rejects.toBe(error);
    });
  });

  describe('register', () => {
    const dto = { email: 'new@example.invalid', password: 'password123' };
    const registeredAt = new Date('2024-02-01T10:00:00.000Z');

    beforeEach(() => {
      jest.useFakeTimers().setSystemTime(registeredAt);
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it('hashes the password and saves the new user', async () => {
      jest.spyOn(service, 'findByEmail').mockResolvedValue(null);
      genSalt.mockResolvedValue('salt');
      hash.mockResolvedValue('password-hash');
      save.mockResolvedValue(user);

      await expect(service.register(dto)).resolves.toBe(user);
      expect(genSalt).toHaveBeenCalledTimes(1);
      expect(hash).toHaveBeenCalledWith(dto.password, 'salt');
      expect(userModel).toHaveBeenCalledWith(
        expect.objectContaining({
          email: dto.email,
          password: 'password-hash',
          member_since: registeredAt,
        }),
      );
      expect(save).toHaveBeenCalledTimes(1);
    });

    it('rejects duplicate emails without creating a user', async () => {
      exec.mockResolvedValue(user);

      await expect(service.register(dto)).rejects.toThrow(ConflictException);
      expect(userModel.findOne).toHaveBeenCalledWith({ email: dto.email });
      expect(hash).not.toHaveBeenCalled();
      expect(userModel).not.toHaveBeenCalled();
    });

    it('propagates hashing errors without creating a user', async () => {
      const error = new Error('Hashing failed');
      jest.spyOn(service, 'findByEmail').mockResolvedValue(null);
      genSalt.mockResolvedValue('salt');
      hash.mockRejectedValue(error);

      await expect(service.register(dto)).rejects.toBe(error);
      expect(userModel).not.toHaveBeenCalled();
    });
  });

  describe('update', () => {
    it('returns the updated user', async () => {
      const dto = { first_name: 'Updated' };
      exec.mockResolvedValue(user);

      await expect(service.update(id, dto)).resolves.toBe(user);
      expect(userModel.findByIdAndUpdate).toHaveBeenCalledWith(id, dto, {
        new: true,
      });
    });

    it('returns 404 when the user does not exist', async () => {
      exec.mockResolvedValue(null);

      await expect(service.update(id, {})).rejects.toMatchObject({
        status: HttpStatus.NOT_FOUND,
        message: 'User not found',
      });
    });

    it('propagates database errors', async () => {
      const error = new Error('Database unavailable');
      exec.mockRejectedValue(error);

      await expect(service.update(id, {})).rejects.toBe(error);
    });
  });

  describe('remove', () => {
    it('deletes the user', async () => {
      exec.mockResolvedValue(user);

      await expect(service.remove(id)).resolves.toBeUndefined();
      expect(userModel.findByIdAndDelete).toHaveBeenCalledWith(id);
    });

    it('throws when the user does not exist', async () => {
      exec.mockResolvedValue(null);

      await expect(service.remove(id)).rejects.toMatchObject({
        status: HttpStatus.NOT_FOUND,
        message: 'User not found',
      });
    });

    it('propagates database errors', async () => {
      const error = new Error('Database unavailable');
      exec.mockRejectedValue(error);

      await expect(service.remove(id)).rejects.toBe(error);
    });
  });
});
