import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import compression from 'compression';
import helmet from 'helmet';
import type { Server, ServerOptions } from 'socket.io';
import { type Environment, parseOrigins } from './config/environment.js';

class CorsIoAdapter extends IoAdapter {
  constructor(
    app: NestExpressApplication,
    private readonly origins: string[],
  ) {
    super(app);
  }

  override createIOServer(port?: number, options?: ServerOptions): Server {
    return super.createIOServer(port, {
      ...options,
      cors: { origin: this.origins },
    } as ServerOptions);
  }
}

export const setUpApp = (app: NestExpressApplication): void => {
  const config = app.get<ConfigService<Environment, true>>(ConfigService);
  const origins = parseOrigins(config.get('CORS_ORIGINS', { infer: true }));

  app.use(helmet());
  app.use(compression());
  app.enableCors({ origin: origins });
  app.useWebSocketAdapter(new CorsIoAdapter(app, origins));
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.enableShutdownHooks();

  const document = SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle('Chat platform API')
      .setDescription('Private and public group chats')
      .setVersion('2.0')
      .addBearerAuth()
      .build(),
  );
  SwaggerModule.setup('docs', app, document);
};
