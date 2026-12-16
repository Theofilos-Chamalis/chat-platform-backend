import { IsMongoId } from 'class-validator';

export class MemberDto {
  /** @example '60f7e6c9b5d5d8a0c4f5a3b2' */
  @IsMongoId()
  userId: string;
}
