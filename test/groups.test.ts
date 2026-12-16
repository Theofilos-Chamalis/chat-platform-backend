import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Api, type Person } from './api.js';

describe('groups', () => {
  let api: Api;
  let owner: Person;
  let member: Person;
  let stranger: Person;

  beforeAll(async () => {
    api = await Api.start();
    owner = await api.createPerson();
    member = await api.createPerson();
    stranger = await api.createPerson();
  });
  afterAll(() => api.stop());

  it('shows public groups to everyone but members only to members', async () => {
    const id = await api.createGroup(owner, { initialMembers: [member.id] });
    const list = await api.as(stranger, 'get', '/groups/public').expect(200);
    expect(list.body).toContainEqual({
      id,
      name: 'Hikers',
      type: 'public',
      ownerId: owner.id,
      memberCount: 2,
      maxMembers: 100,
    });
    const group = await api.as(member, 'get', `/groups/${id}`).expect(200);
    expect(group.body.members).toHaveLength(2);
    expect(JSON.stringify(group.body)).not.toContain('$2b$');
    await api.as(stranger, 'get', `/groups/${id}`).expect(403);
  });

  it('keeps private groups out of the public list', async () => {
    const id = await api.createGroup(owner, { type: 'private' });
    const list = await api.as(stranger, 'get', '/groups/public').expect(200);
    expect(list.body.map((group: { id: string }) => group.id)).not.toContain(
      id,
    );
  });

  it('never lets more people in than the group fits', async () => {
    const id = await api.createGroup(owner, { maxMembers: 2 });
    const results = await Promise.all(
      [member, stranger].map((person) =>
        api.as(person, 'post', `/groups/${id}/join`),
      ),
    );
    expect(
      results.map(({ status }) => status).toSorted((a, b) => a - b),
    ).toEqual([200, 409]);
  });

  it('lets the owner approve requests to join a private group', async () => {
    const id = await api.createGroup(owner, { type: 'private' });
    const join = `/groups/${id}/join`;
    await api.as(member, 'post', join).expect(200, { status: 'requested' });
    await api.as(member, 'post', join).expect(409);
    await api.as(member, 'get', `/groups/${id}/join-requests`).expect(403);

    const requests = await api
      .as(owner, 'get', `/groups/${id}/join-requests`)
      .expect(200);
    expect(requests.body[0].user.id).toBe(member.id);
    const path = `/groups/join-requests/${requests.body[0].id}`;
    await api.as(stranger, 'patch', path, { action: 'approve' }).expect(403);
    await api.as(owner, 'patch', path, { action: 'approve' }).expect(204);
    await api.as(owner, 'patch', path, { action: 'approve' }).expect(404);
    await api.as(member, 'get', `/groups/${id}`).expect(200);
  });

  it('makes people wait before they ask to rejoin a private group', async () => {
    const id = await api.createGroup(owner, {
      type: 'private',
      initialMembers: [member.id],
    });
    await api.as(member, 'post', `/groups/${id}/leave`).expect(204);
    const { body } = await api
      .as(member, 'post', `/groups/${id}/join`)
      .expect(403);
    expect(body.message).toContain('48 hours');
  });

  it('keeps banned people out until the ban is lifted', async () => {
    const id = await api.createGroup(owner, { initialMembers: [member.id] });
    const ban = `/groups/${id}/bans/${member.id}`;
    await api.as(member, 'put', `/groups/${id}/bans/${owner.id}`).expect(403);
    await api.as(owner, 'put', ban).expect(204);
    await api.as(member, 'get', `/groups/${id}`).expect(403);
    await api.as(member, 'post', `/groups/${id}/join`).expect(403);
    await api
      .as(owner, 'post', `/groups/${id}/members`, { userId: member.id })
      .expect(403);
    await api.as(owner, 'delete', ban).expect(204);
    await api.as(member, 'post', `/groups/${id}/join`).expect(200);
  });

  it('requires a new owner before the owner leaves', async () => {
    const id = await api.createGroup(owner, { initialMembers: [member.id] });
    await api.as(owner, 'post', `/groups/${id}/leave`).expect(403);
    await api
      .as(owner, 'put', `/groups/${id}/owner`, { userId: stranger.id })
      .expect(404);
    await api
      .as(owner, 'put', `/groups/${id}/owner`, { userId: member.id })
      .expect(204);
    await api.as(owner, 'post', `/groups/${id}/leave`).expect(204);
    await api.as(member, 'post', `/groups/${id}/leave`).expect(204);
    await api.as(member, 'get', `/groups/${id}`).expect(404);
  });

  it('only lets the owner remove members and delete the group', async () => {
    const id = await api.createGroup(owner, { initialMembers: [member.id] });
    const path = `/groups/${id}/members/${member.id}`;
    await api.as(stranger, 'delete', path).expect(403);
    await api.as(owner, 'delete', `/groups/${id}`).expect(403);
    await api.as(owner, 'delete', path).expect(204);
    await api.as(owner, 'delete', path).expect(404);
    await api.as(owner, 'delete', `/groups/${id}`).expect(204);
  });

  it('answers bad ids with a client error', async () => {
    await api.as(owner, 'get', '/groups/not-an-id').expect(400);
    await api.as(owner, 'get', `/groups/${'0'.repeat(24)}`).expect(404);
    await api
      .as(owner, 'post', '/groups', {
        name: 'Ghosts',
        type: 'public',
        initialMembers: ['0'.repeat(24)],
      })
      .expect(404);
  });
});
