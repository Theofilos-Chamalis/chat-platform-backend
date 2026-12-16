import { IsIn } from 'class-validator';

export class ResolveJoinRequestDto {
  /** @example 'approve' */
  @IsIn(['approve', 'decline'])
  action: 'approve' | 'decline';
}
