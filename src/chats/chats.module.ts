import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module.js';
import { EncryptionService } from '../common/encryption.service.js';
import { GroupsModule } from '../groups/groups.module.js';
import { ChatsController } from './chats.controller.js';
import { ChatsGateway } from './chats.gateway.js';
import { ChatsService } from './chats.service.js';
import { Message, MessageSchema } from './schemas/message.schema.js';

@Module({
  imports: [
    AuthModule,
    GroupsModule,
    MongooseModule.forFeature([{ name: Message.name, schema: MessageSchema }]),
  ],
  controllers: [ChatsController],
  providers: [ChatsGateway, ChatsService, EncryptionService],
})
export class ChatsModule {}
