/**
 * @fileoverview Structured logging implementation
 * @module @forge/observability/logging
 */

import * as winston from 'winston';
import { ElasticsearchTransport } from 'winston-elasticsearch';

export enum LogLevel {
  ERROR = 'error',
  WARN = 'warn',
  INFO = 'info',
  HTTP = 'http',
  VERBOSE = 'verbose',
  DEBUG = 'debug',
  SILLY = 'silly'
}

export interface LogEntry {
  level: LogLevel;
  message: string;
  timestamp: Date;
  service: string;
  component?: string;
  traceId?: string;
  spanId?: string;
  userId?: string;
  correlationId?: string;
  metadata?: Record<string, any>;
  error?: {
    message: string;
    stack?: string;
    code?: string;
  };
}

export interface LoggingConfig {
  level: LogLevel;
  service: string;
  structured?: boolean;
  correlation?: boolean;
  exporters?: {
    console?: {
      enabled: boolean;
      pretty?: boolean;
    };
    file?: {
      enabled: boolean;
      filename: string;
      maxSize?: string;
      maxFiles?: number;
    };
    elasticsearch?: {
      enabled: boolean;
      endpoint: string;
      index?: string;
      auth?: {
        username: string;
        password: string;
      };
    };
    syslog?: {
      enabled: boolean;
      host: string;
      port: number;
      protocol?: 'tcp' | 'udp';
    };
  };
}

export class StructuredLogger {
  private logger: winston.Logger;
  private service: string;
  private correlationMap: Map<string, string> = new Map();

  constructor(private config: LoggingConfig) {
    this.service = config.service;
    this.logger = this.createLogger();
  }

  /**
   * Create Winston logger with configured transports
   */
  private createLogger(): winston.Logger {
    const transports: winston.transport[] = [];
    const exporters = this.config.exporters || {};

    // Console transport
    if (exporters.console?.enabled !== false) {
      transports.push(new winston.transports.Console({
        format: exporters.console?.pretty
          ? winston.format.combine(
              winston.format.colorize(),
              winston.format.simple()
            )
          : winston.format.json()
      }));
    }

    // File transport
    if (exporters.file?.enabled) {
      transports.push(new winston.transports.File({
        filename: exporters.file.filename,
        maxsize: parseInt(exporters.file.maxSize || '10485760'), // 10MB default
        maxFiles: exporters.file.maxFiles || 5,
        format: winston.format.json()
      }));
    }

    // Elasticsearch transport
    if (exporters.elasticsearch?.enabled) {
      const esTransport = new ElasticsearchTransport({
        clientOpts: {
          node: exporters.elasticsearch.endpoint,
          auth: exporters.elasticsearch.auth
        },
        index: exporters.elasticsearch.index || 'forge-logs',
        level: this.config.level,
        format: winston.format.json()
      });
      transports.push(esTransport);
    }

    // Syslog transport
    if (exporters.syslog?.enabled) {
      const Syslog = require('winston-syslog').Syslog;
      transports.push(new Syslog({
        host: exporters.syslog.host,
        port: exporters.syslog.port,
        protocol: exporters.syslog.protocol || 'tcp',
        app_name: this.service,
        format: winston.format.json()
      }));
    }

    return winston.createLogger({
      level: this.config.level,
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.errors({ stack: true }),
        winston.format.metadata({
          fillWith: ['service', 'component', 'traceId', 'spanId', 'correlationId']
        }),
        winston.format.json()
      ),
      defaultMeta: { service: this.service },
      transports
    });
  }

  /**
   * Log with structured format
   */
  private log(level: LogLevel, message: string, meta?: Record<string, any>): void {
    const entry: LogEntry = {
      level,
      message,
      timestamp: new Date(),
      service: this.service,
      ...this.getCorrelationContext(),
      ...meta
    };

    // Sanitize sensitive data
    const sanitized = this.sanitize(entry);

    this.logger.log(level, message, sanitized);
  }

  /**
   * Error logging
   */
  error(message: string, error?: Error | any, meta?: Record<string, any>): void {
    const errorMeta = error instanceof Error ? {
      error: {
        message: error.message,
        stack: error.stack,
        code: (error as any).code
      }
    } : error;

    this.log(LogLevel.ERROR, message, { ...errorMeta, ...meta });
  }

  /**
   * Warning logging
   */
  warn(message: string, meta?: Record<string, any>): void {
    this.log(LogLevel.WARN, message, meta);
  }

  /**
   * Info logging
   */
  info(message: string, meta?: Record<string, any>): void {
    this.log(LogLevel.INFO, message, meta);
  }

  /**
   * HTTP logging
   */
  http(message: string, meta?: Record<string, any>): void {
    this.log(LogLevel.HTTP, message, meta);
  }

  /**
   * Debug logging
   */
  debug(message: string, meta?: Record<string, any>): void {
    this.log(LogLevel.DEBUG, message, meta);
  }

  /**
   * Verbose logging
   */
  verbose(message: string, meta?: Record<string, any>): void {
    this.log(LogLevel.VERBOSE, message, meta);
  }

  /**
   * Set correlation ID for current context
   */
  setCorrelationId(correlationId: string): void {
    const asyncId = this.getAsyncId();
    this.correlationMap.set(asyncId, correlationId);
  }

  /**
   * Get correlation context
   */
  private getCorrelationContext(): Record<string, string> {
    const asyncId = this.getAsyncId();
    const correlationId = this.correlationMap.get(asyncId);
    
    return correlationId ? { correlationId } : {};
  }

  /**
   * Get async hook ID for correlation tracking
   */
  private getAsyncId(): string {
    const asyncHooks = require('async_hooks');
    return asyncHooks.executionAsyncId().toString();
  }

  /**
   * Sanitize sensitive data
   */
  private sanitize(data: any): any {
    const sensitivePatterns = [
      /password/i,
      /token/i,
      /secret/i,
      /key/i,
      /authorization/i,
      /bearer/i,
      /credential/i,
      /api[-_]?key/i
    ];

    const sanitizeValue = (obj: any): any => {
      if (typeof obj !== 'object' || obj === null) {
        return obj;
      }

      const sanitized: any = Array.isArray(obj) ? [] : {};

      for (const key in obj) {
        if (obj.hasOwnProperty(key)) {
          const shouldSanitize = sensitivePatterns.some(pattern => pattern.test(key));
          
          if (shouldSanitize) {
            sanitized[key] = '[REDACTED]';
          } else if (typeof obj[key] === 'object') {
            sanitized[key] = sanitizeValue(obj[key]);
          } else {
            sanitized[key] = obj[key];
          }
        }
      }

      return sanitized;
    };

    return sanitizeValue(data);
  }

  /**
   * Create child logger with additional context
   */
  child(meta: Record<string, any>): StructuredLogger {
    const childConfig = { ...this.config };
    const childLogger = new StructuredLogger(childConfig);
    childLogger.logger = this.logger.child(meta);
    return childLogger;
  }

  /**
   * Flush logs
   */
  async flush(): Promise<void> {
    return new Promise((resolve) => {
      this.logger.end(() => resolve());
    });
  }

  /**
   * Performance logging for T-Code operations
   */
  logTCodeOperation(operation: string, duration: number, success: boolean, meta?: Record<string, any>): void {
    const level = duration > 8 ? LogLevel.WARN : LogLevel.INFO;
    const message = `T-Code ${operation} completed in ${duration}ms`;
    
    this.log(level, message, {
      component: 'tcode',
      operation,
      duration,
      success,
      sla_violation: duration > 8,
      ...meta
    });
  }

  /**
   * Agent task logging
   */
  logAgentTask(agentType: string, taskType: string, status: string, meta?: Record<string, any>): void {
    this.log(LogLevel.INFO, `Agent ${agentType} ${taskType} ${status}`, {
      component: 'agent',
      agent_type: agentType,
      task_type: taskType,
      status,
      ...meta
    });
  }

  /**
   * Contract validation logging
   */
  logContractValidation(contractType: string, isValid: boolean, violations?: string[], meta?: Record<string, any>): void {
    const level = isValid ? LogLevel.INFO : LogLevel.WARN;
    const message = `Contract ${contractType} validation ${isValid ? 'passed' : 'failed'}`;
    
    this.log(level, message, {
      component: 'usa',
      contract_type: contractType,
      validation_result: isValid,
      violations,
      ...meta
    });
  }

  /**
   * Audit logging for compliance
   */
  auditLog(action: string, userId: string, resource: string, result: string, meta?: Record<string, any>): void {
    this.log(LogLevel.INFO, `Audit: ${action} on ${resource} by ${userId}`, {
      component: 'audit',
      audit_action: action,
      user_id: userId,
      resource,
      result,
      timestamp: new Date().toISOString(),
      ...meta
    });
  }
}

/**
 * Create logger with trace context injection
 */
export function createTracedLogger(
  logger: StructuredLogger,
  getTraceContext: () => { traceId: string; spanId: string } | null
): StructuredLogger {
  const proxy = new Proxy(logger, {
    get(target, prop) {
      if (typeof target[prop as keyof StructuredLogger] === 'function') {
        return new Proxy(target[prop as keyof StructuredLogger], {
          apply(fn, thisArg, args) {
            const context = getTraceContext();
            if (context && args[1] && typeof args[1] === 'object') {
              args[1] = { ...args[1], ...context };
            }
            return fn.apply(thisArg, args);
          }
        });
      }
      return target[prop as keyof StructuredLogger];
    }
  });

  return proxy as StructuredLogger;
}
