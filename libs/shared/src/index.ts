/**
 * @forge/shared - Common types, utilities, and constants
 * Shared across all FORGE Framework packages
 */

// Export types
export * from './types';
export * from './utils';
export * from './constants';

// Re-export common types for convenience
export type {
  Result,
  ErrorResult,
  SuccessResult,
  AsyncResult,
  Logger,
  Config,
  Metadata,
  Context
} from './types';

// Re-export common utilities
export {
  uuid,
  hash,
  timestamp,
  retry,
  delay,
  debounce,
  throttle,
  memoize
} from './utils';

// Re-export constants
export {
  FORGE_VERSION,
  DEFAULT_TIMEOUT,
  MAX_RETRIES,
  LOG_LEVELS
} from './constants';
