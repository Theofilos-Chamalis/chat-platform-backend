import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { SchemaTypes, Types } from 'mongoose';

@Schema()
export class RejoinCooldown {
  @Prop({ type: SchemaTypes.ObjectId, ref: 'Group', required: true })
  group: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: true })
  user: Types.ObjectId;

  @Prop({ required: true, expires: 0 })
  expiresAt: Date;
}

export const RejoinCooldownSchema =
  SchemaFactory.createForClass(RejoinCooldown);
RejoinCooldownSchema.index({ group: 1, user: 1 }, { unique: true });
