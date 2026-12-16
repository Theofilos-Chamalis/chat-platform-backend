import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { concatMap, type Subscription } from 'rxjs';
import { EncryptionService } from '../common/encryption.service.js';
import { GroupsService } from '../groups/groups.service.js';
import type { MessagePageDto } from './dto/message-page.dto.js';
import { Message, type MessageDocument } from './schemas/message.schema.js';

@Injectable()
export class ChatsService implements OnModuleInit, OnModuleDestroy {
  private subscription: Subscription;

  constructor(
    @InjectModel(Message.name) private readonly messageModel: Model<Message>,
    private readonly groupsService: GroupsService,
    private readonly encryptionService: EncryptionService,
  ) {}

  onModuleInit(): void {
    this.subscription = this.groupsService.groupDeleted
      .pipe(
        concatMap(({ groupId }) =>
          this.messageModel.deleteMany({ group: groupId }),
        ),
      )
      .subscribe();
  }

  onModuleDestroy(): void {
    this.subscription.unsubscribe();
  }

  async send(groupId: string, senderId: string, content: string) {
    await this.groupsService.getAsMember(groupId, senderId);
    const message = await this.messageModel.create({
      group: groupId,
      sender: senderId,
      encryptedContent: this.encryptionService.encrypt(content, groupId),
    });
    return this.read(message);
  }

  async findPage(
    groupId: string,
    userId: string,
    { before, limit }: MessagePageDto,
  ) {
    await this.groupsService.getAsMember(groupId, userId);
    const messages = await this.messageModel
      .find({ group: groupId, ...(before && { _id: { $lt: before } }) })
      .sort({ _id: -1 })
      .limit(limit);
    return messages.map((message) => this.read(message));
  }

  private read({
    id,
    group,
    sender,
    encryptedContent,
    createdAt,
  }: MessageDocument) {
    const groupId = String(group);
    return {
      id: id as string,
      groupId,
      senderId: String(sender),
      content: this.encryptionService.decrypt(encryptedContent, groupId),
      createdAt,
    };
  }
}
