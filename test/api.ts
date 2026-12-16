import { getConnectionToken } from '@nestjs/mongoose';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { ThrottlerStorage } from '@nestjs/throttler';
import type { Connection } from 'mongoose';
import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { io, type Socket } from 'socket.io-client';
import request from 'supertest';
import { inject } from 'vitest';

export interface Person {
  id: string;
  token: string;
}

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';

export class Api {
  private readonly sockets: Socket[] = [];
  private people = 0;

  private constructor(private readonly app: NestExpressApplication) {}

  static async start(): Promise<Api> {
    Object.assign(process.env, {
      MONGODB_URI: `${inject('mongoUri')}${randomUUID()}`,
      CORS_ORIGINS: 'https://chat.example.com',
      JWT_SECRET: 'test-secret'.repeat(4),
      ENCRYPTION_KEY: 'ab'.repeat(32),
    });
    const { AppModule } = await import('../src/app.module.js');
    const { setUpApp } = await import('../src/app.setup.js');
    const testingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(ThrottlerStorage)
      .useValue({
        increment: () => ({
          totalHits: 1,
          timeToExpire: 0,
          isBlocked: false,
          timeToBlockExpire: 0,
        }),
      })
      .compile();
    const app = testingModule.createNestApplication<NestExpressApplication>({
      logger: false,
    });
    setUpApp(app);
    await app.listen(0);
    const connection = app.get<Connection>(getConnectionToken());
    await Promise.all(
      Object.values(connection.models).map((model) => model.init()),
    );
    return new Api(app);
  }

  async stop(): Promise<void> {
    this.sockets.forEach((socket) => socket.disconnect());
    await this.app.close();
  }

  get connection(): Connection {
    return this.app.get<Connection>(getConnectionToken());
  }

  as(person: Person | null, method: Method, path: string, body?: object) {
    const call = request(this.app.getHttpServer())[method](path);
    if (person) {
      void call.set('Authorization', `Bearer ${person.token}`);
    }
    return call.send(body);
  }

  async createPerson(): Promise<Person> {
    const account = {
      email: `person${++this.people}@example.com`,
      password: 'a long password',
    };
    const registered = await this.as(
      null,
      'post',
      '/users/register',
      account,
    ).expect(201);
    const loggedIn = await this.as(null, 'post', '/auth/login', account).expect(
      200,
    );
    return { id: registered.body.id, token: loggedIn.body.accessToken };
  }

  async createGroup(owner: Person, body: object = {}): Promise<string> {
    const response = await this.as(owner, 'post', '/groups', {
      name: 'Hikers',
      type: 'public',
      ...body,
    }).expect(201);
    return response.body.id;
  }

  async connect(token: string): Promise<Socket> {
    const { port } = this.app.getHttpServer().address() as AddressInfo;
    const socket = io(`http://127.0.0.1:${port}`, {
      auth: { token },
      reconnection: false,
      forceNew: true,
    });
    this.sockets.push(socket);
    await new Promise<void>((resolve, reject) => {
      socket.once('connect', resolve);
      socket.once('connect_error', reject);
    });
    return socket;
  }
}

export const nextEvent = <T>(socket: Socket, event: string): Promise<T> =>
  new Promise((resolve) => socket.once(event, resolve));
