/**
 * 文件路径: src/main.ts
 * 功能: NestJS 应用入口
 */

import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { resolveUploadRootDir, shouldServeLocalUploads } from './modules/upload/upload-path.util';

function parseCorsOrigin(value?: string): boolean | string | string[] {
  if (!value || value === '*') {
    return true;
  }

  const origins = value
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  return origins.length === 1 ? origins[0] : origins;
}

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  
  const configService = app.get(ConfigService);
  const nodeEnv = configService.get('NODE_ENV', 'development');
  const swaggerEnabled = nodeEnv !== 'production' || configService.get('SWAGGER_ENABLED') === 'true';
  
  // 本地上传文件仅开发环境默认公开；生产应使用对象存储、私有读或显式反向代理策略。
  if (shouldServeLocalUploads(nodeEnv, configService.get('UPLOAD_PUBLIC_ACCESS'))) {
    app.useStaticAssets(resolveUploadRootDir(configService.get('UPLOAD_DIR')), {
      prefix: '/uploads/',
    });
  }
  
  // 全局前缀
  app.setGlobalPrefix('api');
  
  // 全局验证管道
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );
  
  // CORS 配置
  app.enableCors({
    origin: parseCorsOrigin(configService.get('CORS_ORIGIN', '*')),
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Tenant-Id'],
    credentials: true,
  });
  
  // Swagger 文档配置
  if (swaggerEnabled) {
    const config = new DocumentBuilder()
    .setTitle('Fitness SaaS API')
    .setDescription('健身 SaaS 平台 API 文档')
    .setVersion('1.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        name: 'JWT',
        description: '输入 JWT token',
        in: 'header',
      },
      'JWT-auth',
    )
    .addApiKey(
      {
        type: 'apiKey',
        name: 'X-Tenant-Id',
        in: 'header',
        description: '租户 ID',
      },
      'tenant-header',
    )
    .build();
    
    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api/docs', app, document);
  }
  
  // 启动服务
  const port = configService.get('PORT', 3000);
  await app.listen(port, '127.0.0.1');
  
  console.log(`🚀 Application is running on: http://localhost:${port}/api`);
  if (swaggerEnabled) {
    console.log(`📖 Swagger documentation: http://localhost:${port}/api/docs`);
  }
}

bootstrap();
