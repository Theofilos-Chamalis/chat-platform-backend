import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { compare } from 'bcrypt';
import { UsersService } from '../users/users.service.js';
import type { TokenPayload } from './auth.types.js';

const UNKNOWN_USER_HASH =
  '$2b$12$HgHjQiFBrXb4DggtNgNqG.3SpywrAGTkC4vOJSaCNZAVZ1KjtmaVi';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
  ) {}

  async login(
    email: string,
    password: string,
  ): Promise<{ accessToken: string }> {
    const user = await this.usersService.findWithPassword(email);
    const matches = await compare(
      password,
      user?.password ?? UNKNOWN_USER_HASH,
    );
    if (!user || !matches) {
      throw new UnauthorizedException('Wrong email or password');
    }
    return { accessToken: await this.jwtService.signAsync({ sub: user.id }) };
  }

  async verify(token: string): Promise<TokenPayload> {
    const payload = await this.jwtService
      .verifyAsync<TokenPayload>(token)
      .catch(() => null);
    if (!payload || !(await this.usersService.exists(payload.sub))) {
      throw new UnauthorizedException();
    }
    return payload;
  }
}
