# Chat Platform API

[![Check](https://github.com/Theofilos-Chamalis/chat-platform-backend/actions/workflows/check.yml/badge.svg)](https://github.com/Theofilos-Chamalis/chat-platform-backend/actions/workflows/check.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

The backend of a group chat: accounts, public and private groups, and real-time messages. Built with NestJS 12, MongoDB and Socket.IO.

## What it does

- **Public groups** anyone can join, and **private groups** where the owner approves each request
- **Owner tools:** add, remove and ban members, or hand the group to someone else
- **Real-time messages** over WebSockets, with the history over REST
- **Encryption at rest:** messages are stored with AES-256-GCM
- **Interactive API docs** at `/docs`

## Run it

With Docker:

```bash
git clone https://github.com/Theofilos-Chamalis/chat-platform-backend
cd chat-platform-backend
cp .env.example .env    # then fill in the two secrets
docker compose up --build
```

For development, with Node.js 22.13 or newer:

```bash
npm install
docker compose up mongo --detach
npm run dev
```

Then open http://localhost:4040/docs.

| Variable         | What it is                                                 |
| ---------------- | ---------------------------------------------------------- |
| `PORT`           | Port of the API, `4040` by default                         |
| `MONGODB_URI`    | Address of the database                                    |
| `CORS_ORIGINS`   | Websites that may call the API, separated by commas        |
| `JWT_SECRET`     | Signs access tokens. Create it with `openssl rand -hex 32` |
| `ENCRYPTION_KEY` | Encrypts messages. Create it with `openssl rand -hex 32`   |

The app refuses to start if one of them is missing or too weak. If you lose `ENCRYPTION_KEY`, stored messages can't be read again.

## Real-time messages

Connect with the token from `POST /auth/login`:

```js
import { io } from 'socket.io-client';

const socket = io('http://localhost:4040', { auth: { token } });

socket.on('newMessage', ({ senderId, content }) =>
  console.log(senderId, content),
);

await socket.emitWithAck('joinRoom', { groupId });
await socket.emitWithAck('sendMessage', { groupId, content: 'Hello!' });
```

| You send      | With                   | You get back      |
| ------------- | ---------------------- | ----------------- |
| `joinRoom`    | `{ groupId }`          | `{ groupId }`     |
| `leaveRoom`   | `{ groupId }`          | `{ groupId }`     |
| `sendMessage` | `{ groupId, content }` | the saved message |

| You receive        | When                                              |
| ------------------ | ------------------------------------------------- |
| `newMessage`       | someone wrote in a room you joined                |
| `removedFromGroup` | you left, or were removed or banned               |
| `groupDeleted`     | the group no longer exists                        |
| `exception`        | a request failed, with `statusCode` and `message` |

## How it is built

```mermaid
flowchart LR
    Client -- REST --> Controllers
    Client -- WebSocket --> Gateway
    Controllers --> Services
    Gateway --> Services
    Services --> MongoDB[(MongoDB)]
    Services -- "member removed" --> Gateway
```

| Folder       | What is inside                                               |
| ------------ | ------------------------------------------------------------ |
| `src/auth`   | Login, access tokens and the guard that protects every route |
| `src/users`  | Accounts                                                     |
| `src/groups` | Groups, members, bans and requests to join                   |
| `src/chats`  | Messages and the WebSocket gateway                           |
| `src/common` | Encryption, logging and error handling                       |
| `test`       | API tests against a real, temporary MongoDB                  |

Some rules worth knowing:

- Someone who leaves a private group waits 48 hours before asking to join again.
- Removing or banning someone stops their messages immediately, even on open connections.
- The owner can't leave while others are in the group. If the last person leaves, the group and its messages are deleted.

## Limits

- This is encryption at rest, not end-to-end encryption. The server holds the key and can read messages.
- It runs as a single instance. Running several needs the [Socket.IO Redis adapter](https://socket.io/docs/v4/redis-adapter/) and a shared rate limiter.

## Scripts

```bash
npm test            # API and unit tests
npm run lint
npm run typecheck
npm run format
```

## License

[MIT](LICENSE)
