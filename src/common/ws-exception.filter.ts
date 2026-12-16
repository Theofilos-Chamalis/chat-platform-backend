import {
  ArgumentsHost,
  Catch,
  HttpException,
  Logger,
  WsExceptionFilter as NestWsExceptionFilter,
} from '@nestjs/common';
import type { Socket } from 'socket.io';

@Catch()
export class WsExceptionFilter implements NestWsExceptionFilter {
  private readonly logger = new Logger('WebSocket');

  catch(exception: unknown, host: ArgumentsHost): void {
    const client = host.switchToWs().getClient<Socket>();
    if (exception instanceof HttpException) {
      client.emit('exception', this.describe(exception));
      return;
    }
    this.logger.error(exception);
    client.emit('exception', {
      statusCode: 500,
      message: 'Something went wrong',
    });
  }

  private describe(exception: HttpException): object {
    const response = exception.getResponse();
    return typeof response === 'string'
      ? { statusCode: exception.getStatus(), message: response }
      : response;
  }
}
