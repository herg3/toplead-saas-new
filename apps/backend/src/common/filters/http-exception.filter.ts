/**
 * 文件路径: src/common/filters/http-exception.filter.ts
 * 功能: 全局异常过滤器
 */

import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { TenantIsolationError } from '../../prisma/tenant.extension';

interface ErrorResponse {
  code: number;
  message: string;
  timestamp: string;
  path: string;
  error?: any;
}

function mapPrismaError(exception: unknown): { status: number; message: string } | null {
  const error = exception as { code?: string; message?: string; name?: string };
  if (!error || typeof error !== 'object') return null;

  if (error.code === 'P2002') {
    return { status: HttpStatus.CONFLICT, message: '数据已存在，请勿重复提交' };
  }
  if (error.code === 'P2025') {
    return { status: HttpStatus.NOT_FOUND, message: '数据不存在或已被删除' };
  }
  if (error.code === 'P1001' || error.code === 'P1002' || error.code === 'P1017') {
    return { status: HttpStatus.SERVICE_UNAVAILABLE, message: '数据库暂时不可用，请稍后重试' };
  }

  if (error.name?.includes('Prisma') && /connect|connection|database/i.test(error.message || '')) {
    return { status: HttpStatus.SERVICE_UNAVAILABLE, message: '数据库暂时不可用，请稍后重试' };
  }

  return null;
}

@Catch(HttpException)
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: HttpException, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const status = exception.getStatus();
    const exceptionResponse = exception.getResponse();

    let message = '请求失败';
    if (typeof exceptionResponse === 'string') {
      message = exceptionResponse;
    } else if (typeof exceptionResponse === 'object') {
      const res = exceptionResponse as any;
      message = res.message || res.error || message;
      if (Array.isArray(message)) {
        message = message[0];
      }
    }

    const errorResponse: ErrorResponse = {
      code: status,
      message,
      timestamp: new Date().toISOString(),
      path: request.url,
    };

    this.logger.error(
      `${request.method} ${request.url} ${status} - ${message}`,
    );

    response.status(status).json(errorResponse);
  }
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const prismaError = mapPrismaError(exception);
    const tenantError = exception instanceof TenantIsolationError ? exception : null;
    const status =
      tenantError
        ? HttpStatus.FORBIDDEN
        : prismaError?.status ??
          (exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR);

    const message =
      tenantError
        ? '跨租户访问被拒绝'
        : prismaError?.message ??
          (exception instanceof HttpException ? exception.message : '服务器内部错误');

    const errorResponse: ErrorResponse = {
      code: status,
      message,
      timestamp: new Date().toISOString(),
      path: request.url,
    };

    this.logger.error(
      `${request.method} ${request.url} ${status}`,
      exception instanceof Error ? exception.stack : undefined,
    );

    response.status(status).json(errorResponse);
  }
}
