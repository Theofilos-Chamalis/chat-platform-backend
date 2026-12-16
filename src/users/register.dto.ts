import { IsEmail, MaxLength, MinLength } from 'class-validator';

export class RegisterDto {
  /** @example 'maria@example.com' */
  @IsEmail()
  email: string;

  /** @example 'correct horse battery staple' */
  @MinLength(8)
  @MaxLength(72)
  password: string;
}
