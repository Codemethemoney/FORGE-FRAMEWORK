/**
 * Common constants for FORGE Framework
 */

// Version information
export const FORGE_VERSION = '1.0.0';
export const API_VERSION = 'v1';

// Timing constants
export const DEFAULT_TIMEOUT = 30000; // 30 seconds
export const MAX_RETRIES = 3;
export const RETRY_DELAY = 1000; // 1 second
export const DEBOUNCE_DELAY = 300; // 300ms
export const THROTTLE_LIMIT = 100; // 100ms

// Size limits
export const MAX_BATCH_SIZE = 100;
export const MAX_PAGE_SIZE = 50;
export const MAX_CACHE_SIZE = 1000;
export const MAX_QUEUE_SIZE = 10000;

// Log levels
export const LOG_LEVELS = {
  DEBUG: 0,
  INFO: 1,
  WARN: 2,
  ERROR: 3,
  FATAL: 4
} as const;

// HTTP status codes
export const HTTP_STATUS = {
  OK: 200,
  CREATED: 201,
  ACCEPTED: 202,
  NO_CONTENT: 204,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  INTERNAL_ERROR: 500,
  NOT_IMPLEMENTED: 501,
  SERVICE_UNAVAILABLE: 503
} as const;

// Environment names
export const ENVIRONMENTS = {
  DEVELOPMENT: 'development',
  TEST: 'test',
  STAGING: 'staging',
  PRODUCTION: 'production'
} as const;

// Feature flags
export const FEATURES = {
  ENABLE_CACHING: true,
  ENABLE_METRICS: true,
  ENABLE_TRACING: true,
  ENABLE_PROFILING: false,
  ENABLE_DEBUG_MODE: false
} as const;

// Cache TTLs (in seconds)
export const CACHE_TTL = {
  SHORT: 60,        // 1 minute
  MEDIUM: 300,      // 5 minutes
  LONG: 3600,       // 1 hour
  VERY_LONG: 86400  // 1 day
} as const;

// Rate limiting
export const RATE_LIMITS = {
  API_REQUESTS_PER_MINUTE: 60,
  API_REQUESTS_PER_HOUR: 1000,
  WEBHOOK_REQUESTS_PER_MINUTE: 10,
  BATCH_OPERATIONS_PER_HOUR: 100
} as const;

// Memory limits
export const MEMORY_LIMITS = {
  HEAP_SIZE_MB: 512,
  CACHE_SIZE_MB: 128,
  BUFFER_SIZE_KB: 64,
  MAX_STRING_LENGTH: 10485760 // 10MB
} as const;

// Time formats
export const TIME_FORMATS = {
  ISO_8601: 'YYYY-MM-DDTHH:mm:ss.sssZ',
  DATE_ONLY: 'YYYY-MM-DD',
  TIME_ONLY: 'HH:mm:ss',
  HUMAN_READABLE: 'MMM DD, YYYY HH:mm:ss'
} as const;

// Regular expressions
export const REGEX = {
  EMAIL: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  UUID: /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
  URL: /^(https?:\/\/)?([\da-z\.-]+)\.([a-z\.]{2,6})([\/\w \.-]*)*\/?$/,
  PHONE: /^\+?[1-9]\d{1,14}$/,
  SEMVER: /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/
} as const;

// Default configurations
export const DEFAULTS = {
  PAGE_SIZE: 20,
  SORT_ORDER: 'asc',
  LOCALE: 'en-US',
  TIMEZONE: 'UTC',
  ENCODING: 'utf-8'
} as const;

// Error codes
export const ERROR_CODES = {
  // General errors (1000-1999)
  UNKNOWN_ERROR: 'ERR_1000',
  VALIDATION_ERROR: 'ERR_1001',
  NOT_FOUND: 'ERR_1002',
  ALREADY_EXISTS: 'ERR_1003',
  
  // Authentication errors (2000-2999)
  AUTH_REQUIRED: 'ERR_2000',
  INVALID_TOKEN: 'ERR_2001',
  TOKEN_EXPIRED: 'ERR_2002',
  INSUFFICIENT_PERMISSIONS: 'ERR_2003',
  
  // System errors (3000-3999)
  SERVICE_UNAVAILABLE: 'ERR_3000',
  DATABASE_ERROR: 'ERR_3001',
  NETWORK_ERROR: 'ERR_3002',
  TIMEOUT_ERROR: 'ERR_3003',
  
  // Business logic errors (4000-4999)
  INVALID_OPERATION: 'ERR_4000',
  LIMIT_EXCEEDED: 'ERR_4001',
  DEPENDENCY_FAILED: 'ERR_4002',
  WORKFLOW_FAILED: 'ERR_4003'
} as const;

// Event types
export const EVENT_TYPES = {
  // System events
  SYSTEM_START: 'system.start',
  SYSTEM_STOP: 'system.stop',
  SYSTEM_ERROR: 'system.error',
  
  // Task events
  TASK_CREATED: 'task.created',
  TASK_STARTED: 'task.started',
  TASK_COMPLETED: 'task.completed',
  TASK_FAILED: 'task.failed',
  
  // Agent events
  AGENT_REGISTERED: 'agent.registered',
  AGENT_ASSIGNED: 'agent.assigned',
  AGENT_COMPLETED: 'agent.completed',
  AGENT_ERROR: 'agent.error'
} as const;

// Priority levels
export const PRIORITY = {
  CRITICAL: 0,
  HIGH: 1,
  MEDIUM: 2,
  LOW: 3,
  TRIVIAL: 4
} as const;
