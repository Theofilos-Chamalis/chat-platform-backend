import { IsMongoId, IsOptional } from 'class-validator';

export class PageDto {
  /** Id of the last item you already have */
  @IsOptional()
  @IsMongoId()
  before?: string;
}
