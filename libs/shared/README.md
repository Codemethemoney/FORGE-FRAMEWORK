# @forge/shared

Common types, utilities, and constants shared across all FORGE Framework packages.

## Overview

This package provides the foundational building blocks used throughout the FORGE Framework:
- Type definitions for consistent error handling, logging, and context management
- Utility functions for common operations
- Constants for configuration and limits
- Shared error classes

## Usage

```typescript
import {
  Result,
  uuid,
  retry,
  Logger,
  FORGE_VERSION,
  ForgeError
} from '@forge/shared';

// Use Result type for error handling
function processData(input: string): Result<ProcessedData> {
  if (!input) {
    return { success: false, error: new ValidationError('Input required') };
  }
  
  const processed = transform(input);
  return { success: true, value: processed };
}

// Use retry utility for resilient operations
const result = await retry(
  async () => fetchDataFromAPI(),
  3, // max retries
  1000 // delay between retries
);

// Generate unique identifiers
const taskId = uuid();
```

## Features

### Types
- `Result<T, E>` - Discriminated union for error handling
- `Context` - Request/operation context with metadata
- `Logger` - Logging interface
- `Event` - Event structure for event-driven architecture
- `PaginatedResult<T>` - Pagination support

### Utilities
- **Async**: `delay`, `retry`, `tryCatch`
- **Functions**: `debounce`, `throttle`, `memoize`
- **Arrays**: `chunk`, `unique`, `groupBy`
- **Objects**: `deepClone`, `deepMerge`
- **Strings**: `capitalize`, `camelCase`, `kebabCase`
- **Validation**: `isEmail`, `isUUID`
- **Crypto**: `uuid`, `hash`

### Constants
- Version information
- Timing defaults (timeouts, retries, delays)
- Size limits (batch, page, cache)
- HTTP status codes
- Error codes
- Event types

## Dependencies

- `uuid`: For generating unique identifiers
- Native Node.js `crypto` module for hashing

## Testing

```bash
npm test -- --projects=shared
```

## License

MIT
