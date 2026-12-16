import { describe, expect, it } from 'vitest';
import {
  parseOrigins,
  validateEnvironment,
} from '../src/config/environment.js';

const valid = {
  MONGODB_URI: 'mongodb://localhost/chat',
  JWT_SECRET: 's'.repeat(32),
  ENCRYPTION_KEY: 'a'.repeat(64),
};

describe('environment', () => {
  it('fills in defaults', () => {
    expect(validateEnvironment(valid)).toMatchObject({ PORT: '4040' });
  });

  it('refuses weak secrets and bad addresses', () => {
    expect(() => validateEnvironment({ ...valid, JWT_SECRET: 'x' })).toThrow(
      'JWT_SECRET',
    );
    expect(() =>
      validateEnvironment({ ...valid, ENCRYPTION_KEY: 'not-hex' }),
    ).toThrow('ENCRYPTION_KEY');
    expect(() =>
      validateEnvironment({ ...valid, MONGODB_URI: 'localhost' }),
    ).toThrow('MONGODB_URI');
  });

  it('splits the list of origins', () => {
    expect(parseOrigins(' https://a.com, https://b.com,')).toEqual([
      'https://a.com',
      'https://b.com',
    ]);
  });
});
