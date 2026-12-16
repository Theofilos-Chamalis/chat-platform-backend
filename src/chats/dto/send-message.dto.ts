import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { RoomDto } from './room.dto.js';

export class SendMessageDto extends RoomDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(4000)
  content: string;
}
