import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { type HydratedDocument, SchemaTypes, Types } from 'mongoose';

export const GROUP_TYPES = ['public', 'private'] as const;
export type GroupType = (typeof GROUP_TYPES)[number];

@Schema({ timestamps: true })
export class Group {
  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ type: String, enum: GROUP_TYPES, required: true })
  type: GroupType;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: true })
  owner: Types.ObjectId;

  @Prop({ type: [SchemaTypes.ObjectId], ref: 'User', index: true })
  members: Types.ObjectId[];

  @Prop({ type: [SchemaTypes.ObjectId], ref: 'User' })
  banned: Types.ObjectId[];

  @Prop({ required: true, min: 2 })
  maxMembers: number;
}

export type GroupDocument = HydratedDocument<Group>;
export const GroupSchema = SchemaFactory.createForClass(Group);
GroupSchema.index({ type: 1, _id: -1 });
