import { IsMongoId } from 'class-validator';

export class RoomDto {
  @IsMongoId()
  groupId: string;
}
