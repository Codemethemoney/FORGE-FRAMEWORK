/**
 * @fileoverview Logger utility for the mapper module
 * @module @forge/bmad-mapper/utils
 */

import winston from 'winston';
import path from 'path';

const logDir = path.join(process.cwd(), 'logs');

/**
 * Create a logger instance
 */
export function createLogger(name: string): winston.Logger {
  return winston.createLogger({
    level: process.env.LOG_LEVEL || 'info',
    format: winston.format.combine(
      winston.format.timestamp(),
      winston.format.errors({ stack: true }),
      winston.format.splat(),
      winston.format.json()
    ),
    defaultMeta: { service: `bmad-mapper:${name}` },
    transports: [
      // Console transport
      new winston.transports.Console({
        format: winston.format.combine(
          winston.format.colorize(),
          winston.format.simple()
        ),
        silent: process.env.NODE_ENV === 'test'
      }),
      
      // File transport for errors
      new winston.transports.File({
        filename: path.join(logDir, 'mapper-error.log'),
        level: 'error',
        maxsize: 5242880, // 5MB
        maxFiles: 5
      }),
      
      // File transport for all logs
      new winston.transports.File({
        filename: path.join(logDir, 'mapper-combined.log'),
        maxsize: 5242880, // 5MB
        maxFiles: 5
      })
    ]
  });
}
