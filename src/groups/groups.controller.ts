import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { IsObjectIdPipe } from '@nestjs/mongoose';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUserId } from '../auth/current-user.decorator.js';
import { PageDto } from '../common/page.dto.js';
import { CreateGroupDto } from './dto/create-group.dto.js';
import { MemberDto } from './dto/member.dto.js';
import { ResolveJoinRequestDto } from './dto/resolve-join-request.dto.js';
import { GroupsService } from './groups.service.js';

@ApiTags('Groups')
@ApiBearerAuth()
@Controller('groups')
export class GroupsController {
  constructor(private readonly groupsService: GroupsService) {}

  /** List your groups */
  @Get()
  findMine(@CurrentUserId() userId: string) {
    return this.groupsService.findMine(userId);
  }

  /** Create a group */
  @Post()
  create(@CurrentUserId() userId: string, @Body() body: CreateGroupDto) {
    return this.groupsService.create(body, userId);
  }

  /** List public groups, newest first */
  @Get('public')
  findPublic(@Query() { before }: PageDto) {
    return this.groupsService.findPublic(before);
  }

  /** Get a group and its members */
  @Get(':groupId')
  findOne(
    @CurrentUserId() userId: string,
    @Param('groupId', IsObjectIdPipe) groupId: string,
  ) {
    return this.groupsService.findOne(groupId, userId);
  }

  /** Delete an empty group (owner) */
  @HttpCode(204)
  @Delete(':groupId')
  delete(
    @CurrentUserId() userId: string,
    @Param('groupId', IsObjectIdPipe) groupId: string,
  ) {
    return this.groupsService.delete(groupId, userId);
  }

  /** Join a public group, or ask to join a private one */
  @HttpCode(200)
  @Post(':groupId/join')
  join(
    @CurrentUserId() userId: string,
    @Param('groupId', IsObjectIdPipe) groupId: string,
  ) {
    return this.groupsService.join(groupId, userId);
  }

  /** Leave a group */
  @HttpCode(204)
  @Post(':groupId/leave')
  leave(
    @CurrentUserId() userId: string,
    @Param('groupId', IsObjectIdPipe) groupId: string,
  ) {
    return this.groupsService.leave(groupId, userId);
  }

  /** Give the group to another member (owner) */
  @HttpCode(204)
  @Put(':groupId/owner')
  transferOwnership(
    @CurrentUserId() userId: string,
    @Param('groupId', IsObjectIdPipe) groupId: string,
    @Body() body: MemberDto,
  ) {
    return this.groupsService.transferOwnership(groupId, userId, body.userId);
  }

  /** Add someone to a group */
  @HttpCode(204)
  @Post(':groupId/members')
  addMember(
    @CurrentUserId() userId: string,
    @Param('groupId', IsObjectIdPipe) groupId: string,
    @Body() body: MemberDto,
  ) {
    return this.groupsService.addMember(groupId, userId, body.userId);
  }

  /** Remove a member (owner) */
  @HttpCode(204)
  @Delete(':groupId/members/:memberId')
  kick(
    @CurrentUserId() userId: string,
    @Param('groupId', IsObjectIdPipe) groupId: string,
    @Param('memberId', IsObjectIdPipe) memberId: string,
  ) {
    return this.groupsService.kick(groupId, userId, memberId);
  }

  /** Ban someone (owner) */
  @HttpCode(204)
  @Put(':groupId/bans/:bannedId')
  ban(
    @CurrentUserId() userId: string,
    @Param('groupId', IsObjectIdPipe) groupId: string,
    @Param('bannedId', IsObjectIdPipe) bannedId: string,
  ) {
    return this.groupsService.ban(groupId, userId, bannedId);
  }

  /** Lift a ban (owner) */
  @HttpCode(204)
  @Delete(':groupId/bans/:bannedId')
  unban(
    @CurrentUserId() userId: string,
    @Param('groupId', IsObjectIdPipe) groupId: string,
    @Param('bannedId', IsObjectIdPipe) bannedId: string,
  ) {
    return this.groupsService.unban(groupId, userId, bannedId);
  }

  /** List requests to join (owner) */
  @Get(':groupId/join-requests')
  findJoinRequests(
    @CurrentUserId() userId: string,
    @Param('groupId', IsObjectIdPipe) groupId: string,
  ) {
    return this.groupsService.findJoinRequests(groupId, userId);
  }

  /** Approve or decline a request to join (owner) */
  @HttpCode(204)
  @Patch('join-requests/:requestId')
  resolveJoinRequest(
    @CurrentUserId() userId: string,
    @Param('requestId', IsObjectIdPipe) requestId: string,
    @Body() { action }: ResolveJoinRequestDto,
  ) {
    return this.groupsService.resolveJoinRequest(requestId, userId, action);
  }
}
