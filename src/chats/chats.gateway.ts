import { OnModuleDestroy, UseFilters } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Subscription } from 'rxjs';
import type { DefaultEventsMap, Server, Socket } from 'socket.io';
import { AuthService } from '../auth/auth.service.js';
import { WsExceptionFilter } from '../common/ws-exception.filter.js';
import { GroupsService } from '../groups/groups.service.js';
import { ChatsService } from './chats.service.js';
import { RoomDto } from './dto/room.dto.js';
import { SendMessageDto } from './dto/send-message.dto.js';

type ChatSocket = Socket<
  DefaultEventsMap,
  DefaultEventsMap,
  DefaultEventsMap,
  { userId: string }
>;

const groupRoom = (groupId: string) => `group:${groupId}`;
const userRoom = (userId: string) => `user:${userId}`;

@UseFilters(WsExceptionFilter)
@WebSocketGateway({ maxHttpBufferSize: 64 * 1024 })
export class ChatsGateway implements OnGatewayInit, OnModuleDestroy {
  @WebSocketServer()
  private readonly server: Server;

  private readonly subscriptions = new Subscription();

  constructor(
    private readonly authService: AuthService,
    private readonly groupsService: GroupsService,
    private readonly chatsService: ChatsService,
  ) {}

  afterInit(server: Server): void {
    server.use((socket: ChatSocket, next) => {
      this.authenticate(socket).then(
        () => next(),
        () => next(new Error('Unauthorized')),
      );
    });

    this.subscriptions.add(
      this.groupsService.memberRemoved.subscribe(({ groupId, userId }) => {
        server.in(userRoom(userId)).socketsLeave(groupRoom(groupId));
        server.to(userRoom(userId)).emit('removedFromGroup', { groupId });
      }),
    );
    this.subscriptions.add(
      this.groupsService.groupDeleted.subscribe(({ groupId }) => {
        server.to(groupRoom(groupId)).emit('groupDeleted', { groupId });
        server.in(groupRoom(groupId)).socketsLeave(groupRoom(groupId));
      }),
    );
  }

  onModuleDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  @SubscribeMessage('joinRoom')
  async joinRoom(
    @ConnectedSocket() socket: ChatSocket,
    @MessageBody() { groupId }: RoomDto,
  ) {
    await this.groupsService.getAsMember(groupId, socket.data.userId);
    await socket.join(groupRoom(groupId));
    return { groupId };
  }

  @SubscribeMessage('leaveRoom')
  async leaveRoom(
    @ConnectedSocket() socket: ChatSocket,
    @MessageBody() { groupId }: RoomDto,
  ) {
    await socket.leave(groupRoom(groupId));
    return { groupId };
  }

  @SubscribeMessage('sendMessage')
  async sendMessage(
    @ConnectedSocket() socket: ChatSocket,
    @MessageBody() { groupId, content }: SendMessageDto,
  ) {
    const message = await this.chatsService.send(
      groupId,
      socket.data.userId,
      content,
    );
    this.server.to(groupRoom(groupId)).emit('newMessage', message);
    return message;
  }

  private async authenticate(socket: ChatSocket): Promise<void> {
    const { token } = socket.handshake.auth as { token?: unknown };
    if (typeof token !== 'string') {
      throw new Error('Missing token');
    }
    const { sub, exp } = await this.authService.verify(token);
    socket.data.userId = sub;
    await socket.join(userRoom(sub));
    const expiry = setTimeout(
      () => socket.disconnect(true),
      exp * 1000 - Date.now(),
    );
    socket.once('disconnect', () => clearTimeout(expiry));
  }
}
