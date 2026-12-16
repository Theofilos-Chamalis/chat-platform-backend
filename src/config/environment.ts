import { plainToInstance } from 'class-transformer';
import {
  IsHexadecimal,
  IsPort,
  IsString,
  Length,
  Matches,
  MinLength,
  validateSync,
} from 'class-validator';

export class Environment {
  @IsPort()
  PORT = '4040';

  @Matches(/^mongodb(\+srv)?:\/\//, {
    message: 'MONGODB_URI must start with mongodb:// or mongodb+srv://',
  })
  MONGODB_URI: string;

  @IsString()
  CORS_ORIGINS = '';

  @MinLength(32)
  JWT_SECRET: string;

  @IsHexadecimal()
  @Length(64, 64, { message: 'ENCRYPTION_KEY must be 64 hex characters' })
  ENCRYPTION_KEY: string;
}

export const validateEnvironment = (
  values: Record<string, unknown>,
): Environment => {
  const environment = plainToInstance(Environment, values, {
    exposeDefaultValues: true,
  });
  const problems = validateSync(environment).flatMap(({ constraints }) =>
    Object.values(constraints ?? {}),
  );
  if (problems.length > 0) {
    throw new Error(`Invalid environment:\n- ${problems.join('\n- ')}`);
  }
  return environment;
};

export const parseOrigins = (value: string): string[] =>
  value
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
