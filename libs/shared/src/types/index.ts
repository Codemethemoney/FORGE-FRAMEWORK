/**
 * Common type definitions for FORGE Framework
 */

// Result types for error handling
export type Result<T, E = Error> = SuccessResult<T> | ErrorResult<E>;

export interface SuccessResult<T> {
  success: true;
  value: T;
}

export interface ErrorResult<E = Error> {
  success: false;
  error: E;
}

export type AsyncResult<T, E = Error> = Promise<Result<T, E>>;

// Logger interface
export interface Logger {
  debug(message: string, ...args: any[]): void;
  info(message: string, ...args: any[]): void;
  warn(message: string, ...args: any[]): void;
  error(message: string, ...args: any[]): void;
  fatal(message: string, ...args: any[]): void;
}

// Configuration interface
export interface Config {
  [key: string]: any;
  env?: string;
  debug?: boolean;
  logLevel?: LogLevel;
}

// Metadata interface
export interface Metadata {
  id: string;
  timestamp: number;
  version: string;
  [key: string]: any;
}

// Context interface for request/operation context
export interface Context {
  requestId: string;
  userId?: string;
  sessionId?: string;
  metadata?: Metadata;
  logger?: Logger;
  config?: Config;
}

// Log levels
export enum LogLevel {
  DEBUG = 'debug',
  INFO = 'info',
  WARN = 'warn',
  ERROR = 'error',
  FATAL = 'fatal'
}

// Task status
export enum TaskStatus {
  PENDING = 'pending',
  RUNNING = 'running',
  COMPLETED = 'completed',
  FAILED = 'failed',
  CANCELLED = 'cancelled'
}

// Common error types
export class ForgeError extends Error {
  constructor(
    message: string,
    public code: string,
    public details?: any
  ) {
    super(message);
    this.name = 'ForgeError';
  }
}

export class ValidationError extends ForgeError {
  constructor(message: string, details?: any) {
    super(message, 'VALIDATION_ERROR', details);
    this.name = 'ValidationError';
  }
}

export class NotFoundError extends ForgeError {
  constructor(message: string, details?: any) {
    super(message, 'NOT_FOUND', details);
    this.name = 'NotFoundError';
  }
}

// Event types
export interface Event {
  id: string;
  type: string;
  timestamp: number;
  payload: any;
  metadata?: Metadata;
}

// Handler types
export type Handler<T = any, R = any> = (input: T, context?: Context) => Promise<R>;
export type Middleware<T = any> = (input: T, next: Handler<T>) => Promise<any>;

// Pagination types
export interface PaginationOptions {
  page?: number;
  limit?: number;
  offset?: number;
  sort?: string;
  order?: 'asc' | 'desc';
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  hasNext: boolean;
  hasPrev: boolean;
}
