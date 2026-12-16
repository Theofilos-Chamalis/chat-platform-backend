import { ConfigService } from '@nestjs/config';
import { describe, expect, it } from 'vitest';
import { EncryptionService } from '../src/common/encryption.service.js';

const create = (key: string) =>
  new EncryptionService(new ConfigService({ ENCRYPTION_KEY: key }));

describe('EncryptionService', () => {
  const service = create('a'.repeat(64));

  it('reads back what it encrypted', () => {
    const encrypted = service.encrypt('Γεια σου 👋', 'group-1');
    expect(encrypted).not.toContain('Γεια');
    expect(service.decrypt(encrypted, 'group-1')).toBe('Γεια σου 👋');
  });

  it('never gives the same result twice', () => {
    expect(service.encrypt('hi', 'group-1')).not.toBe(
      service.encrypt('hi', 'group-1'),
    );
  });

  it('rejects changed data, another group and another key', () => {
    const encrypted = service.encrypt('hi', 'group-1');
    const bytes = Buffer.from(encrypted, 'base64');
    bytes[bytes.length - 1]! ^= 1;

    expect(() =>
      service.decrypt(bytes.toString('base64'), 'group-1'),
    ).toThrow();
    expect(() => service.decrypt(encrypted, 'group-2')).toThrow();
    expect(() =>
      create('b'.repeat(64)).decrypt(encrypted, 'group-1'),
    ).toThrow();
  });
});
