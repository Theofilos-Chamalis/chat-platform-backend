import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsMongoId,
  IsNotEmpty,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { GROUP_TYPES, type GroupType } from '../schemas/group.schema.js';

export class CreateGroupDto {
  /** @example 'Weekend hikers' */
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  /**
   * Anyone can join a public group. Private groups need the owner's approval.
   * @example 'public'
   */
  @IsIn(GROUP_TYPES)
  type: GroupType;

  @ApiPropertyOptional()
  @IsInt()
  @Min(2)
  @Max(500)
  maxMembers: number = 100;

  /** Ids of people to add right away */
  @ApiPropertyOptional()
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(499)
  @IsMongoId({ each: true })
  initialMembers: string[] = [];
}
