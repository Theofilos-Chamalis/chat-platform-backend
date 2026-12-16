import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentUserId } from '../auth/current-user.decorator.js';
import { Public } from '../auth/public.decorator.js';
import { RegisterDto } from './register.dto.js';
import { UsersService } from './users.service.js';

@ApiTags('Users')
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  /** Create an account */
  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('register')
  register(@Body() { email, password }: RegisterDto) {
    return this.usersService.register(email, password);
  }

  /** Get your own profile */
  @ApiBearerAuth()
  @Get('me')
  async me(@CurrentUserId() userId: string) {
    const [user] = await this.usersService.findPublic([userId]);
    return user;
  }
}
