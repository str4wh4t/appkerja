import { NestFactory } from '@nestjs/core';
import {
  FastifyAdapter,
  NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { Logger, ValidationPipe } from '@nestjs/common';
import { WinstonModule } from 'nest-winston';
import { AppModule } from './app.module.js';
import helmet from '@fastify/helmet';
import fastifyStatic from '@fastify/static';
import * as path from 'path';
import * as fs from 'fs/promises';
import { ConfigService } from '@nestjs/config';
import {
  registerGraphqlUpload,
  registerGraphqlMultipartUploadDrainOnSend,
} from './common/middleware/graphql-upload.middleware.js';
import { UploadService } from './storage/upload.service.js';
import { normalizeGraphqlPath } from './config/configuration.js';
import { createAppWinstonLogger, LOGS_DIR } from './common/logger/app-logger.js';

async function bootstrap() {
  const graphqlPath = normalizeGraphqlPath(process.env.GRAPHQL_PATH);
  const adapter = new FastifyAdapter();
  registerGraphqlUpload(adapter.getInstance(), graphqlPath);

  await fs.mkdir(LOGS_DIR, { recursive: true });

  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    adapter,
    {
      logger: WinstonModule.createLogger({
        instance: createAppWinstonLogger(),
      }),
    },
  );
  const logger = new Logger('Bootstrap');
  const fastify = app.getHttpAdapter().getInstance();

  registerGraphqlMultipartUploadDrainOnSend(fastify, graphqlPath, () =>
    app.get(UploadService),
  );

  const configService = app.get(ConfigService);
  const nodeEnv = configService.get<string>('NODE_ENV') || 'development';

  const uploadDisk = configService.get<string>('UPLOAD_DISK') ?? 'local';
  if (uploadDisk === 'local') {
    const uploadsRoot = path.join(process.cwd(), 'uploads');
    await fs.mkdir(uploadsRoot, { recursive: true });
    await fastify.register(fastifyStatic, {
      root: uploadsRoot,
      prefix: '/uploads/',
      list: false,
      index: false,
      dotfiles: 'deny',
    });
  }

  // Helmet security headers
  // CSP dan HSTS hanya aktif di production (di development dinonaktifkan untuk GraphQL Playground dan kemudahan dev)
  const helmetOptions: Parameters<typeof helmet>[1] = {
    contentSecurityPolicy:
      nodeEnv === 'production'
        ? {
            directives: {
              defaultSrc: ["'self'"],
              styleSrc: ["'self'", "'unsafe-inline'"],
              scriptSrc: ["'self'", "'unsafe-inline'"],
              imgSrc: ["'self'", 'data:', 'https:'],
              connectSrc: ["'self'", 'https://login.microsoftonline.com'],
              fontSrc: ["'self'", 'data:', 'https://fonts.gstatic.com'],
            },
          }
        : false,
    crossOriginEmbedderPolicy: false,
    hsts:
      nodeEnv === 'production'
        ? {
            maxAge: 31536000,
            includeSubDomains: true,
            preload: true,
          }
        : false,
  };
  await app.register(helmet, helmetOptions);

  // Global validation pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // CORS configuration
  // Di development: Allow all origins untuk GraphQL Playground dan testing
  // Di production: Hanya allow origins dari CORS_ORIGIN env variable
  if (nodeEnv === 'production') {
    const corsOrigin = process.env.CORS_ORIGIN
      ? process.env.CORS_ORIGIN.split(',').map((origin) => origin.trim())
      : [];

    if (corsOrigin.length > 0) {
      app.enableCors({
        origin: (origin, callback) => {
          // Allow requests with no origin (mobile apps, Postman, etc.)
          if (!origin) {
            return callback(null, true);
          }

          // Check if origin is in allowed list
          if (corsOrigin.includes(origin)) {
            callback(null, true);
          } else {
            callback(new Error('Not allowed by CORS'), false);
          }
        },
        credentials: true,
        methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
      });
      logger.log(
        `CORS enabled for production with origins: ${corsOrigin.join(', ')}`,
      );
    } else {
      logger.warn('CORS disabled: No CORS_ORIGIN configured for production');
    }
  } else {
    // Development: Allow all origins untuk GraphQL Playground dan testing
    app.enableCors({
      origin: true, // Allow all origins di development
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    });
    logger.log('CORS enabled in development mode (allow all origins)');
  }

  const port = configService.get<number>('app.port') ?? 3000;
  await app.listen(port, '0.0.0.0');
  logger.log(`Application is running on: http://localhost:${port}`);
  logger.log(`GraphQL Explorer: http://localhost:${port}${graphqlPath}`);
  logger.log(`File logs directory: ${LOGS_DIR}`);
}
bootstrap();
