import { Injectable, Logger } from '@nestjs/common';
import * as winston from 'winston';
import * as fs from 'fs';
import * as path from 'path';

@Injectable()
export class LoggerService extends Logger {
  private logger: winston.Logger;

  constructor() {
    super();
    const logDir = path.resolve('logs');
    const logFile = path.join(logDir, 'error.log');

    if (!fs.existsSync(logDir)) {
      fs.mkdirSync(logDir, { recursive: true });
    }
    if (!fs.existsSync(logFile)) {
      fs.writeFileSync(logFile, '');
    }

    this.logger = winston.createLogger({
      level: 'debug',
      format: winston.format.combine(
        winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
        winston.format.json(),
      ),
      transports: [
        new winston.transports.Console({
          format: winston.format.combine(
            winston.format.colorize(),
            winston.format.printf(({ timestamp, level, message, context }) => {
              return `${timestamp} ${level}: ${message} ${context ? `[${context}]` : ''}`;
            }),
          ),
        }),
        new winston.transports.File({ filename: logFile, level: 'error' }),
        new winston.transports.File({
          filename: path.join(logDir, 'combined.log'),
        }),
      ],
    });
  }

  log(message: string, context?: string) {
    super.log(message, context);
    this.logger.info(message, { context });
  }

  error(message: string, trace: any, context?: string) {
    super.error(message, trace, context);
    this.logger.error(message, { trace, context });
  }
}
