import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Socket } from 'socket.io-client';
import { Api, nextEvent, type Person } from './api.js';

interface Message {
  id: string;
  content: string;
  senderId: string;
}

describe('chats', () => {
  let api: Api;
  let owner: Person;
  let member: Person;
  let stranger: Person;
  let groupId: string;
  let ownerSocket: Socket;
  let memberSocket: Socket;

  const send = (socket: Socket, content: unknown): Promise<Message> =>
    socket.timeout(2000).emitWithAck('sendMessage', { groupId, content });

  beforeAll(async () => {
    api = await Api.start();
    owner = await api.createPerson();
    member = await api.createPerson();
    stranger = await api.createPerson();
  });
  afterAll(() => api.stop());

  beforeEach(async () => {
    groupId = await api.createGroup(owner, { initialMembers: [member.id] });
    ownerSocket = await api.connect(owner.token);
    memberSocket = await api.connect(member.token);
    await ownerSocket.emitWithAck('joinRoom', { groupId });
    await memberSocket.emitWithAck('joinRoom', { groupId });
  });

  it('refuses connections without a valid token', async () => {
    await expect(api.connect('nope')).rejects.toThrow('Unauthorized');
  });

  it('only answers the allowed websites', async () => {
    const check = (origin: string) =>
      api
        .as(null, 'get', '/socket.io/?EIO=4&transport=polling')
        .set('Origin', origin);
    const allowed = await check('https://chat.example.com').expect(200);
    const other = await check('https://other.example.com').expect(200);
    expect(allowed.headers).toHaveProperty(
      'access-control-allow-origin',
      'https://chat.example.com',
    );
    expect(other.headers).not.toHaveProperty('access-control-allow-origin');
  });

  it('delivers messages and stores them encrypted', async () => {
    const received = nextEvent<Message>(memberSocket, 'newMessage');
    const sent = await send(ownerSocket, 'See you at 9');
    expect(await received).toEqual(sent);
    expect(sent).toMatchObject({
      content: 'See you at 9',
      senderId: owner.id,
    });

    const stored = await api.connection.collection('messages').find().toArray();
    expect(stored.length).toBeGreaterThan(0);
    expect(JSON.stringify(stored)).not.toContain('See you');
  });

  it('never sends account details with a message', async () => {
    const received = nextEvent<Message>(memberSocket, 'newMessage');
    await send(ownerSocket, 'Hello');
    expect(Object.keys(await received).sort()).toEqual([
      'content',
      'createdAt',
      'groupId',
      'id',
      'senderId',
    ]);
  });

  it('pages through older messages', async () => {
    for (const content of ['one', 'two', 'three']) {
      await send(ownerSocket, content);
    }
    const path = `/groups/${groupId}/messages`;
    const first = await api.as(member, 'get', `${path}?limit=2`).expect(200);
    expect(first.body.map(({ content }: Message) => content)).toEqual([
      'three',
      'two',
    ]);
    const second = await api
      .as(member, 'get', `${path}?before=${first.body[1].id}`)
      .expect(200);
    expect(second.body.map(({ content }: Message) => content)).toEqual(['one']);
    await api.as(stranger, 'get', path).expect(403);
    await api.as(member, 'get', `${path}?limit=1000`).expect(400);
  });

  it('keeps strangers out of the room', async () => {
    const socket = await api.connect(stranger.token);
    const attempts = {
      joinRoom: { groupId },
      sendMessage: { groupId, content: 'let me in' },
    };
    for (const [event, body] of Object.entries(attempts)) {
      const problem = nextEvent(socket, 'exception');
      socket.emit(event, body);
      expect(await problem).toMatchObject({ statusCode: 403 });
    }
  });

  it('rejects messages that are not text', async () => {
    const problem = nextEvent(ownerSocket, 'exception');
    ownerSocket.emit('sendMessage', { groupId, content: { $gt: '' } });
    expect(await problem).toMatchObject({ statusCode: 400 });
  });

  it('stops delivering messages to someone who was removed', async () => {
    const removed = nextEvent(memberSocket, 'removedFromGroup');
    const received: Message[] = [];
    memberSocket.on('newMessage', (message: Message) => received.push(message));

    await api
      .as(owner, 'delete', `/groups/${groupId}/members/${member.id}`)
      .expect(204);
    expect(await removed).toEqual({ groupId });

    await send(ownerSocket, 'Are they gone?');
    await ownerSocket.emitWithAck('joinRoom', { groupId });
    await memberSocket.emitWithAck('leaveRoom', { groupId });
    expect(received).toEqual([]);
  });
});
