import { ConflictException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { hash } from 'bcrypt';
import type { Model } from 'mongoose';
import { isDuplicateKey } from '../common/duplicate-key.js';
import { User, type UserDocument } from './user.schema.js';

const HASH_ROUNDS = 12;

export interface PublicUser {
  id: string;
  email: string;
}

@Injectable()
export class UsersService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<User>,
  ) {}

  async register(email: string, password: string): Promise<PublicUser> {
    try {
      const user = await this.userModel.create({
        email,
        password: await hash(password, HASH_ROUNDS),
      });
      return { id: user.id, email: user.email };
    } catch (error) {
      if (isDuplicateKey(error)) {
        throw new ConflictException('This email is already registered');
      }
      throw error;
    }
  }

  async findPublic(ids: string[]): Promise<PublicUser[]> {
    const users = await this.userModel.find({ _id: { $in: ids } });
    return users.map(({ id, email }) => ({ id, email }));
  }

  async exists(id: string): Promise<boolean> {
    return (await this.userModel.exists({ _id: id })) !== null;
  }

  findWithPassword(email: string): Promise<UserDocument | null> {
    return this.userModel
      .findOne({ email: email.trim().toLowerCase() })
      .select('+password')
      .exec();
  }
}
