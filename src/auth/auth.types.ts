import type { Request } from 'express';

export interface TokenPayload {
  sub: string;
  exp: number;
}

export interface AuthenticatedRequest extends Request {
  userId: string;
}
