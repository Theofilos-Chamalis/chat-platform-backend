import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, Types } from 'mongoose';
import { Subject } from 'rxjs';
import { isDuplicateKey } from '../common/duplicate-key.js';
import { UsersService } from '../users/users.service.js';
import type { CreateGroupDto } from './dto/create-group.dto.js';
import { Group, type GroupDocument } from './schemas/group.schema.js';
import { JoinRequest } from './schemas/join-request.schema.js';
import { RejoinCooldown } from './schemas/rejoin-cooldown.schema.js';

const HOUR = 60 * 60 * 1000;
const REJOIN_COOLDOWN = 48 * HOUR;
const PAGE_SIZE = 50;

const includes = (ids: Types.ObjectId[], id: string): boolean =>
  ids.some((candidate) => candidate.equals(id));

@Injectable()
export class GroupsService {
  readonly memberRemoved = new Subject<{ groupId: string; userId: string }>();
  readonly groupDeleted = new Subject<{ groupId: string }>();

  constructor(
    @InjectModel(Group.name) private readonly groupModel: Model<Group>,
    @InjectModel(JoinRequest.name)
    private readonly joinRequestModel: Model<JoinRequest>,
    @InjectModel(RejoinCooldown.name)
    private readonly cooldownModel: Model<RejoinCooldown>,
    private readonly usersService: UsersService,
  ) {}

  async create(
    { name, type, maxMembers, initialMembers }: CreateGroupDto,
    ownerId: string,
  ) {
    const others = initialMembers.filter((id) => id !== ownerId);
    if (others.length + 1 > maxMembers) {
      throw new ConflictException('There are more members than the group fits');
    }
    const found = await this.usersService.findPublic(others);
    if (found.length !== others.length) {
      throw new NotFoundException('Some of the initial members do not exist');
    }
    const group = await this.groupModel.create({
      name,
      type,
      maxMembers,
      owner: ownerId,
      members: [ownerId, ...others],
    });
    return this.summarize(group);
  }

  async findMine(userId: string) {
    const groups = await this.groupModel
      .find({ members: userId })
      .sort({ _id: -1 });
    return groups.map((group) => this.summarize(group));
  }

  async findPublic(before?: string) {
    const groups = await this.groupModel
      .find({ type: 'public', ...(before && { _id: { $lt: before } }) })
      .sort({ _id: -1 })
      .limit(PAGE_SIZE);
    return groups.map((group) => this.summarize(group));
  }

  async findOne(groupId: string, userId: string) {
    const group = await this.getAsMember(groupId, userId);
    const members = await this.usersService.findPublic(
      group.members.map(String),
    );
    return { ...this.summarize(group), members };
  }

  async getAsMember(groupId: string, userId: string): Promise<GroupDocument> {
    const group = await this.get(groupId);
    if (!includes(group.members, userId)) {
      throw new ForbiddenException('You are not a member of this group');
    }
    return group;
  }

  async join(groupId: string, userId: string) {
    const group = await this.get(groupId);
    this.assertCanBeAdded(group, userId);

    if (group.type === 'public') {
      await this.addToMembers(group, userId);
      return { status: 'joined' as const };
    }

    const cooldown = await this.cooldownModel.findOne({
      group: groupId,
      user: userId,
      expiresAt: { $gt: new Date() },
    });
    if (cooldown) {
      const hours = Math.ceil(
        (cooldown.expiresAt.getTime() - Date.now()) / HOUR,
      );
      throw new ForbiddenException(
        `You left this group recently. Try again in ${hours} hours`,
      );
    }

    try {
      await this.joinRequestModel.create({ group: groupId, user: userId });
    } catch (error) {
      if (isDuplicateKey(error)) {
        throw new ConflictException('You already asked to join this group');
      }
      throw error;
    }
    return { status: 'requested' as const };
  }

  async findJoinRequests(groupId: string, ownerId: string) {
    await this.getAsOwner(groupId, ownerId);
    const requests = await this.joinRequestModel.find({ group: groupId });
    const users = await this.usersService.findPublic(
      requests.map(({ user }) => String(user)),
    );
    const usersById = new Map(users.map((user) => [user.id, user]));
    return requests.map(({ id, user, createdAt }) => ({
      id,
      user: usersById.get(String(user)),
      createdAt,
    }));
  }

  async resolveJoinRequest(
    requestId: string,
    ownerId: string,
    action: 'approve' | 'decline',
  ): Promise<void> {
    const request = await this.joinRequestModel.findById(requestId);
    if (!request) {
      throw new NotFoundException('This join request does not exist');
    }
    const group = await this.getAsOwner(String(request.group), ownerId);
    if (action === 'approve') {
      await this.addToMembers(group, String(request.user));
    }
    await request.deleteOne();
  }

  async addMember(
    groupId: string,
    adderId: string,
    userId: string,
  ): Promise<void> {
    const group = await this.getAsMember(groupId, adderId);
    if (group.type === 'private') {
      this.assertOwner(group, adderId);
    }
    this.assertCanBeAdded(group, userId);
    if (!(await this.usersService.exists(userId))) {
      throw new NotFoundException('This user does not exist');
    }
    await this.addToMembers(group, userId);
    await this.joinRequestModel.deleteOne({ group: groupId, user: userId });
  }

  async leave(groupId: string, userId: string): Promise<void> {
    const group = await this.getAsMember(groupId, userId);
    if (group.owner.equals(userId)) {
      if (group.members.length > 1) {
        throw new ForbiddenException(
          'Transfer the group to another member before you leave',
        );
      }
      await this.deleteGroup(groupId);
      return;
    }
    if (group.type === 'private') {
      await this.cooldownModel.updateOne(
        { group: groupId, user: userId },
        { expiresAt: new Date(Date.now() + REJOIN_COOLDOWN) },
        { upsert: true },
      );
    }
    await this.removeMember(groupId, userId);
  }

  async kick(groupId: string, ownerId: string, userId: string): Promise<void> {
    const group = await this.getAsOwner(groupId, ownerId);
    this.assertNotOwner(group, userId);
    if (!includes(group.members, userId)) {
      throw new NotFoundException('This user is not a member of the group');
    }
    await this.removeMember(groupId, userId);
  }

  async ban(groupId: string, ownerId: string, userId: string): Promise<void> {
    const group = await this.getAsOwner(groupId, ownerId);
    this.assertNotOwner(group, userId);
    if (!(await this.usersService.exists(userId))) {
      throw new NotFoundException('This user does not exist');
    }
    await this.groupModel.updateOne(
      { _id: groupId },
      { $addToSet: { banned: userId } },
    );
    await this.joinRequestModel.deleteOne({ group: groupId, user: userId });
    await this.removeMember(groupId, userId);
  }

  async unban(groupId: string, ownerId: string, userId: string): Promise<void> {
    await this.getAsOwner(groupId, ownerId);
    await this.groupModel.updateOne(
      { _id: groupId },
      { $pull: { banned: userId } },
    );
  }

  async transferOwnership(
    groupId: string,
    ownerId: string,
    newOwnerId: string,
  ): Promise<void> {
    await this.getAsOwner(groupId, ownerId);
    const { matchedCount } = await this.groupModel.updateOne(
      { _id: groupId, owner: ownerId, members: newOwnerId },
      { owner: newOwnerId },
    );
    if (matchedCount === 0) {
      throw new NotFoundException('The new owner must be a member');
    }
  }

  async delete(groupId: string, ownerId: string): Promise<void> {
    const group = await this.getAsOwner(groupId, ownerId);
    if (group.members.length > 1) {
      throw new ForbiddenException('The group still has other members');
    }
    await this.deleteGroup(groupId);
  }

  private async get(groupId: string): Promise<GroupDocument> {
    const group = await this.groupModel.findById(groupId);
    if (!group) {
      throw new NotFoundException('This group does not exist');
    }
    return group;
  }

  private async getAsOwner(
    groupId: string,
    userId: string,
  ): Promise<GroupDocument> {
    const group = await this.get(groupId);
    this.assertOwner(group, userId);
    return group;
  }

  private assertOwner(group: GroupDocument, userId: string): void {
    if (!group.owner.equals(userId)) {
      throw new ForbiddenException('Only the owner of the group can do this');
    }
  }

  private assertNotOwner(group: GroupDocument, userId: string): void {
    if (group.owner.equals(userId)) {
      throw new ForbiddenException('The owner cannot be removed');
    }
  }

  private assertCanBeAdded(group: GroupDocument, userId: string): void {
    if (includes(group.banned, userId)) {
      throw new ForbiddenException('This user is banned from the group');
    }
    if (includes(group.members, userId)) {
      throw new ConflictException('This user is already a member');
    }
  }

  private async addToMembers(
    { _id, maxMembers }: GroupDocument,
    userId: string,
  ): Promise<void> {
    const { modifiedCount } = await this.groupModel.updateOne(
      {
        _id,
        members: { $ne: userId },
        banned: { $ne: userId },
        [`members.${maxMembers - 1}`]: { $exists: false },
      },
      { $push: { members: userId } },
    );
    if (modifiedCount === 0) {
      throw new ConflictException('The group is full');
    }
  }

  private async removeMember(groupId: string, userId: string): Promise<void> {
    await this.groupModel.updateOne(
      { _id: groupId },
      { $pull: { members: userId } },
    );
    this.memberRemoved.next({ groupId, userId });
  }

  private async deleteGroup(groupId: string): Promise<void> {
    await this.groupModel.deleteOne({ _id: groupId });
    await this.joinRequestModel.deleteMany({ group: groupId });
    await this.cooldownModel.deleteMany({ group: groupId });
    this.groupDeleted.next({ groupId });
  }

  private summarize(group: GroupDocument) {
    const { id, name, type, owner, members, maxMembers } = group;
    return {
      id: id as string,
      name,
      type,
      ownerId: String(owner),
      memberCount: members.length,
      maxMembers,
    };
  }
}
