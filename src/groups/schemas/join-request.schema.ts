import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { type HydratedDocument, SchemaTypes, Types } from 'mongoose';

@Schema({ timestamps: { createdAt: true, updatedAt: false } })
export class JoinRequest {
  @Prop({ type: SchemaTypes.ObjectId, ref: 'Group', required: true })
  group: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: true })
  user: Types.ObjectId;

  createdAt: Date;
}

export type JoinRequestDocument = HydratedDocument<JoinRequest>;
export const JoinRequestSchema = SchemaFactory.createForClass(JoinRequest);
JoinRequestSchema.index({ group: 1, user: 1 }, { unique: true });
