import { Controller, Get, Param, Query } from '@nestjs/common';
import { IsObjectIdPipe } from '@nestjs/mongoose';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUserId } from '../auth/current-user.decorator.js';
import { ChatsService } from './chats.service.js';
import { MessagePageDto } from './dto/message-page.dto.js';

@ApiTags('Messages')
@ApiBearerAuth()
@Controller('groups/:groupId/messages')
export class ChatsController {
  constructor(private readonly chatsService: ChatsService) {}

  /** Read messages, newest first */
  @Get()
  findPage(
    @CurrentUserId() userId: string,
    @Param('groupId', IsObjectIdPipe) groupId: string,
    @Query() page: MessagePageDto,
  ) {
    return this.chatsService.findPage(groupId, userId, page);
  }
}
