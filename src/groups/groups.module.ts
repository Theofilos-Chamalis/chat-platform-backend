import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { UsersModule } from '../users/users.module.js';
import { GroupsController } from './groups.controller.js';
import { GroupsService } from './groups.service.js';
import { Group, GroupSchema } from './schemas/group.schema.js';
import {
  JoinRequest,
  JoinRequestSchema,
} from './schemas/join-request.schema.js';
import {
  RejoinCooldown,
  RejoinCooldownSchema,
} from './schemas/rejoin-cooldown.schema.js';

@Module({
  imports: [
    UsersModule,
    MongooseModule.forFeature([
      { name: Group.name, schema: GroupSchema },
      { name: JoinRequest.name, schema: JoinRequestSchema },
      { name: RejoinCooldown.name, schema: RejoinCooldownSchema },
    ]),
  ],
  controllers: [GroupsController],
  providers: [GroupsService],
  exports: [GroupsService],
})
export class GroupsModule {}
