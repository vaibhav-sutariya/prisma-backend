import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { LoggerService } from '../common/logger.service';
import { CustomError } from './custom-error';
import { Prisma } from '@prisma/client';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  constructor(private readonly logger: LoggerService) {}

  catch(exception: any, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code = 'INTERNAL_SERVER_ERROR';
    let message = exception.message || 'An unexpected error occurred';
    let details: any[] = [];

    const isDev = process.env.NODE_ENV === 'development';

    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      if (exception.code === 'P2002') {
        status = 409;
        code = 'DUPLICATE_ENTRY';
        message = 'Duplicate entry found';
        details = [
          {
            field: exception.meta?.target,
            message: 'Unique constraint failed',
          },
        ];
      } else if (exception.code === 'P2003') {
        status = 400;
        code = 'FOREIGN_KEY_CONSTRAINT';
        message = 'Invalid reference provided';
        details = [
          {
            field: exception.meta?.field_name,
            message: 'Foreign key constraint failed',
          },
        ];
      } else {
        status = 400;
        code = 'DATABASE_ERROR';
        message = 'Database operation failed';
        details = isDev ? [{ message: exception.message }] : [];
      }
    } else if (exception instanceof Prisma.PrismaClientValidationError) {
      status = 400;
      code = 'VALIDATION_ERROR';
      message = 'Validation failed';
      details = isDev ? [{ message: exception.message }] : [];
    } else if (exception instanceof Prisma.PrismaClientInitializationError) {
      status = 503;
      code = 'DATABASE_CONNECTION_ERROR';
      message = 'Unable to connect to the database';
      details = [];
    } else if (exception.name === 'JsonWebTokenError') {
      status = 401;
      code = 'AUTHENTICATION_FAILED';
      message = 'Invalid or malformed token';
      details = [];
    } else if (exception.name === 'TokenExpiredError') {
      status = 401;
      code = 'TOKEN_EXPIRED';
      message = 'Authentication token has expired';
      details = [];
    } else if (exception instanceof CustomError) {
      status = exception.status;
      code = exception.code;
      message = exception.message;
      details = exception.details ?? [];
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      code = exception.getResponse()['code'] || 'HTTP_ERROR';
      message = exception.message;
      details = exception.getResponse()['details'] || [];
    } else if (exception.status === 404) {
      status = 404;
      code = 'NOT_FOUND';
      message = exception.message || 'Resource not found';
      details = [];
    }

    this.logger.error(
      `Error occurred: ${message}`,
      {
        error: message,
        details,
        status,
        code,
        stack: exception.stack,
        path: request.path,
        method: request.method,
        query: request.query,
        params: request.params,
        userId: (request as any).vendor?.id || 'unauthenticated',
        timestamp: new Date().toISOString(),
      },
      'AllExceptionsFilter',
    );

    response.status(status).json({
      status,
      code,
      message,
    });
  }
}
