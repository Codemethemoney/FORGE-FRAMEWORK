/**
 * Logger Utility
 * 
 * Centralized logging for deployment operations
 * 
 * @module usa-deployment/utils/logger
 * @version 1.0.0
 */

import winston from 'winston';
import chalk from 'chalk';

// Custom format for console output
const consoleFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.errors({ stack: true }),
  winston.format.printf(({ timestamp, level, message, context, ...metadata }) => {
    let msg = `${timestamp} `;
    
    // Color-coded level
    switch (level) {
      case 'error':
        msg += chalk.red(`[${level.toUpperCase()}]`);
        break;
      case 'warn':
        msg += chalk.yellow(`[${level.toUpperCase()}]`);
        break;
      case 'info':
        msg += chalk.blue(`[${level.toUpperCase()}]`);
        break;
      case 'debug':
        msg += chalk.gray(`[${level.toUpperCase()}]`);
        break;
      default:
        msg += `[${level.toUpperCase()}]`;
    }
    
    // Add context if present
    if (context) {
      msg += chalk.cyan(` [${context}]`);
    }
    
    // Add message
    msg += ` ${message}`;
    
    // Add metadata if present
    if (Object.keys(metadata).length > 0) {
      msg += ` ${JSON.stringify(metadata)}`;
    }
    
    return msg;
  })
);

// JSON format for file output
const jsonFormat = winston.format.combine(
  winston.format.timestamp(),
  winston.format.errors({ stack: true }),
  winston.format.json()
);

/**
 * Create a logger instance
 */
export function createLogger(context: string): winston.Logger {
  const logger = winston.createLogger({
    level: process.env.LOG_LEVEL || 'info',
    defaultMeta: { context },
    transports: [
      // Console transport
      new winston.transports.Console({
        format: consoleFormat
      })
    ]
  });
  
  // Add file transport in production
  if (process.env.NODE_ENV === 'production') {
    logger.add(
      new winston.transports.File({
        filename: 'logs/deployment-error.log',
        level: 'error',
        format: jsonFormat
      })
    );
    
    logger.add(
      new winston.transports.File({
        filename: 'logs/deployment-combined.log',
        format: jsonFormat
      })
    );
  }
  
  return logger;
}

/**
 * Global logger instance
 */
export const logger = createLogger('Deployment');

/**
 * Log deployment metrics
 */
export function logMetrics(metrics: Record<string, any>): void {
  logger.info('Deployment Metrics', {
    type: 'metrics',
    ...metrics
  });
}

/**
 * Log deployment event
 */
export function logEvent(event: string, data?: Record<string, any>): void {
  logger.info(`Event: ${event}`, {
    type: 'event',
    event,
    ...data
  });
}

/**
 * Log error with context
 */
export function logError(error: Error, context?: Record<string, any>): void {
  logger.error(error.message, {
    type: 'error',
    stack: error.stack,
    ...context
  });
}

export default logger;