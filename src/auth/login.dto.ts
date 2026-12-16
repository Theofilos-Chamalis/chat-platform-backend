import { IsEmail, IsString } from 'class-validator';

export class LoginDto {
  /** @example 'maria@example.com' */
  @IsEmail()
  email: string;

  /** @example 'correct horse battery staple' */
  @IsString()
  password: string;
}
