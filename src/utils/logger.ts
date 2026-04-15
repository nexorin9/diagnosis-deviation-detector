import pino from 'pino';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { existsSync, mkdirSync } from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// 确保 logs 目录存在
const logsDir = join(__dirname, '../../logs');
if (!existsSync(logsDir)) {
  mkdirSync(logsDir, { recursive: true });
}

const isDevelopment = process.env.NODE_ENV !== 'production';

export const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  transport: isDevelopment
    ? {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'SYS:standard',
          ignore: 'pid,hostname',
        },
      }
    : {
        target: 'pino-pretty',
        options: {
          colorize: false,
          translateTime: 'SYS:standard',
          ignore: 'pid,hostname',
          destination: join(logsDir, 'app.log'),
        },
      },
});

export const logInfo = (msg: string, data?: object) => {
  if (data) {
    logger.info(data, msg);
  } else {
    logger.info(msg);
  }
};

export const logWarn = (msg: string, data?: object) => {
  if (data) {
    logger.warn(data, msg);
  } else {
    logger.warn(msg);
  }
};

export const logError = (msg: string, error?: Error | object) => {
  if (error) {
    if (error instanceof Error) {
      logger.error({ err: error }, msg);
    } else {
      logger.error(error, msg);
    }
  } else {
    logger.error(msg);
  }
};

export default logger;