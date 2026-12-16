import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Api } from './api.js';

describe('accounts', () => {
  let api: Api;

  beforeAll(async () => {
    api = await Api.start();
  });
  afterAll(() => api.stop());

  it('registers, logs in and reads the profile without the password', async () => {
    const person = await api.createPerson();
    const { body } = await api.as(person, 'get', '/users/me').expect(200);
    expect(body).toEqual({ id: person.id, email: 'person1@example.com' });
  });

  it('treats emails as case-insensitive', async () => {
    const account = { email: 'Maria@Example.com', password: 'a long password' };
    await api.as(null, 'post', '/users/register', account).expect(201);
    await api
      .as(null, 'post', '/users/register', {
        ...account,
        email: 'maria@example.com',
      })
      .expect(409);
    await api
      .as(null, 'post', '/auth/login', {
        ...account,
        email: 'MARIA@example.com',
      })
      .expect(200);
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    const password = 'not the password';
    const wrong = await api
      .as(null, 'post', '/auth/login', {
        email: 'person1@example.com',
        password,
      })
      .expect(401);
    const unknown = await api
      .as(null, 'post', '/auth/login', {
        email: 'nobody@example.com',
        password,
      })
      .expect(401);
    expect(wrong.body).toEqual(unknown.body);
  });

  it('rejects missing and invalid tokens', async () => {
    await api.as(null, 'get', '/users/me').expect(401);
    await api.as({ id: '', token: 'nope' }, 'get', '/groups').expect(401);
  });

  it('rejects invalid and unexpected fields', async () => {
    await api
      .as(null, 'post', '/users/register', { email: 'x', password: 'short' })
      .expect(400);
    await api
      .as(null, 'post', '/users/register', {
        email: 'admin@example.com',
        password: 'a long password',
        role: 'admin',
      })
      .expect(400);
  });

  it('reports its health and serves the docs', async () => {
    await api.as(null, 'get', '/health').expect(200, { status: 'ok' });
    await api.as(null, 'get', '/docs').expect(200);
  });
});
