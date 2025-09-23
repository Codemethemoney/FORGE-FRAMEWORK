/**
 * @fileoverview FORGE Framework Custom Jest Matchers
 * @author FORGE Framework Team
 * @version 1.0.0
 *
 * Ultra-granular custom Jest matchers specifically designed for FORGE Framework
 * testing requirements including T-Code validation, contract compliance,
 * performance assertions, and cryptographic verification.
 */

import { diff } from 'jest-diff';
import type { MatcherFunction, ExpectExtendMap } from 'expect';

// ============================================================================
// TYPE DEFINITIONS
// ============================================================================

interface TCodeHash {
  algorithm: string;
  hash: Uint8Array | string;
  size: number;
  timestamp?: number;
}

interface USAContract {
  id: string;
  version: string;
  scope: {
    maxComplexity: number;
    allowedOperations: string[];
    restrictions: Record<string, any>;
  };
  validation: {
    enabled: boolean;
    strictMode: boolean;
    rules: Record<string, any>;
  };
}

interface AgentResponse {
  id: string;
  type: string;
  tokens: number;
  responseTime: number;
  success: boolean;
  error?: string;
}

interface ProvenanceRecord {
  id: string;
  timestamp: number;
  hash: string;
  signature: string;
  chain: ProvenanceRecord[];
  valid: boolean;
}

interface PerformanceMetrics {
  duration: number;
  memory: number;
  cpu: number;
  operations: number;
}

// ============================================================================
// T-CODE MATCHERS
// ============================================================================

/**
 * Validate T-Code hash format and properties
 * @param received - TCodeHash object to validate
 * @param algorithm - Expected algorithm
 * @param maxLatency - Maximum allowed generation latency (ms)
 */
const toBeValidTCodeHash: MatcherFunction<[string?, number?]> = function(
  received: TCodeHash,
  algorithm?: string,
  maxLatency?: number
) {
  const pass = (() => {
    // Basic structure validation
    if (!received || typeof received !== 'object') {
      return false;
    }

    if (!received.hash || !received.algorithm || typeof received.size !== 'number') {
      return false;
    }

    // Algorithm validation
    if (algorithm && received.algorithm !== algorithm) {
      return false;
    }

    // Hash format validation based on algorithm
    const expectedHashSizes = {
      'blake3': 32,
      'sha256': 32,
      'sha512': 64,
      'blake2b': 64
    };

    const expectedSize = expectedHashSizes[received.algorithm as keyof typeof expectedHashSizes];
    if (expectedSize) {
      const actualSize = received.hash instanceof Uint8Array
        ? received.hash.length
        : received.hash.length / 2; // hex string

      if (actualSize !== expectedSize) {
        return false;
      }
    }

    // Performance validation (FORGE <8ms requirement)
    if (maxLatency && received.timestamp) {
      const latency = Date.now() - received.timestamp;
      if (latency > maxLatency) {
        return false;
      }
    }

    // Content-addressable validation
    if (received.size <= 0) {
      return false;
    }

    return true;
  })();

  const message = pass
    ? () => `Expected T-Code hash NOT to be valid, but it was valid with algorithm ${received.algorithm}`
    : () => {
        const issues = [];

        if (!received || typeof received !== 'object') {
          issues.push('must be an object');
        } else {
          if (!received.hash) issues.push('missing hash');
          if (!received.algorithm) issues.push('missing algorithm');
          if (typeof received.size !== 'number') issues.push('invalid size');
          if (algorithm && received.algorithm !== algorithm) {
            issues.push(`expected algorithm ${algorithm}, got ${received.algorithm}`);
          }
          if (maxLatency && received.timestamp) {
            const latency = Date.now() - received.timestamp;
            if (latency > maxLatency) {
              issues.push(`latency ${latency}ms exceeds maximum ${maxLatency}ms`);
            }
          }
        }

        return `Expected T-Code hash to be valid, but found issues: ${issues.join(', ')}`;
      };

  return { pass, message };
};

/**
 * Validate T-Code hash meets performance SLA (<8ms)
 * @param received - Performance metrics or duration
 * @param operation - Operation type for specific thresholds
 */
const toMeetTCodeSLA: MatcherFunction<[string?]> = function(
  received: number | PerformanceMetrics,
  operation?: string
) {
  const thresholds = {
    hash: 8,
    retrieval: 5,
    indexing: 15,
    default: 8
  };

  const threshold = thresholds[operation as keyof typeof thresholds] || thresholds.default;
  const duration = typeof received === 'number' ? received : received.duration;

  const pass = duration <= threshold;

  const message = pass
    ? () => `Expected T-Code ${operation || 'operation'} NOT to meet SLA (≤${threshold}ms), but it completed in ${duration}ms`
    : () => `Expected T-Code ${operation || 'operation'} to meet SLA (≤${threshold}ms), but it took ${duration}ms`;

  return { pass, message };
};

// ============================================================================
// US-A CONTRACT MATCHERS
// ============================================================================

/**
 * Validate US-A contract structure and compliance
 * @param received - Contract object to validate
 * @param strictMode - Whether to enforce strict validation
 */
const toBeValidUSAContract: MatcherFunction<[boolean?]> = function(
  received: USAContract,
  strictMode = false
) {
  const pass = (() => {
    if (!received || typeof received !== 'object') {
      return false;
    }

    // Required fields
    if (!received.id || !received.version || !received.scope || !received.validation) {
      return false;
    }

    // Scope validation
    const scope = received.scope;
    if (typeof scope.maxComplexity !== 'number' || scope.maxComplexity <= 0) {
      return false;
    }

    if (!Array.isArray(scope.allowedOperations)) {
      return false;
    }

    // Validation configuration
    const validation = received.validation;
    if (typeof validation.enabled !== 'boolean') {
      return false;
    }

    // Strict mode checks
    if (strictMode) {
      if (scope.maxComplexity > 50) {
        return false; // FORGE complexity limit
      }

      if (!validation.enabled) {
        return false; // Must have validation enabled
      }

      if (!validation.strictMode) {
        return false; // Must be in strict mode
      }
    }

    return true;
  })();

  const message = pass
    ? () => `Expected contract NOT to be valid US-A contract, but it was valid`
    : () => {
        const issues = [];

        if (!received || typeof received !== 'object') {
          issues.push('must be an object');
        } else {
          if (!received.id) issues.push('missing id');
          if (!received.version) issues.push('missing version');
          if (!received.scope) issues.push('missing scope');
          if (!received.validation) issues.push('missing validation');

          if (received.scope) {
            if (typeof received.scope.maxComplexity !== 'number') {
              issues.push('invalid scope.maxComplexity');
            }
            if (!Array.isArray(received.scope.allowedOperations)) {
              issues.push('invalid scope.allowedOperations');
            }
          }

          if (strictMode) {
            if (received.scope?.maxComplexity > 50) {
              issues.push('complexity exceeds FORGE limit (50)');
            }
            if (!received.validation?.enabled) {
              issues.push('validation must be enabled in strict mode');
            }
          }
        }

        return `Expected valid US-A contract, but found issues: ${issues.join(', ')}`;
      };

  return { pass, message };
};

/**
 * Validate contract scope compliance
 * @param received - Contract or operation to validate
 * @param expectedScope - Expected scope boundaries
 */
const toComplyWithScope: MatcherFunction<[Record<string, any>]> = function(
  received: any,
  expectedScope: Record<string, any>
) {
  const pass = (() => {
    if (!received || !expectedScope) {
      return false;
    }

    // Check if operation is within allowed scope
    for (const [key, expectedValue] of Object.entries(expectedScope)) {
      const actualValue = received[key];

      if (Array.isArray(expectedValue)) {
        if (!expectedValue.includes(actualValue)) {
          return false;
        }
      } else if (typeof expectedValue === 'number') {
        if (actualValue > expectedValue) {
          return false;
        }
      } else if (expectedValue !== actualValue) {
        return false;
      }
    }

    return true;
  })();

  const message = pass
    ? () => `Expected operation NOT to comply with scope ${JSON.stringify(expectedScope)}, but it did`
    : () => `Expected operation to comply with scope ${JSON.stringify(expectedScope)}, but it violated constraints`;

  return { pass, message };
};

// ============================================================================
// AGENT FRAMEWORK MATCHERS
// ============================================================================

/**
 * Validate agent response format and performance
 * @param received - Agent response object
 * @param maxTokens - Maximum allowed token usage
 * @param maxResponseTime - Maximum allowed response time (ms)
 */
const toBeValidAgentResponse: MatcherFunction<[number?, number?]> = function(
  received: AgentResponse,
  maxTokens = 1000000,
  maxResponseTime = 1000
) {
  const pass = (() => {
    if (!received || typeof received !== 'object') {
      return false;
    }

    // Required fields
    if (!received.id || !received.type || typeof received.tokens !== 'number') {
      return false;
    }

    if (typeof received.responseTime !== 'number' || typeof received.success !== 'boolean') {
      return false;
    }

    // Performance constraints
    if (received.tokens > maxTokens) {
      return false;
    }

    if (received.responseTime > maxResponseTime) {
      return false;
    }

    // Error handling
    if (!received.success && !received.error) {
      return false; // Must have error message if not successful
    }

    return true;
  })();

  const message = pass
    ? () => `Expected agent response NOT to be valid, but it was valid`
    : () => {
        const issues = [];

        if (!received || typeof received !== 'object') {
          issues.push('must be an object');
        } else {
          if (!received.id) issues.push('missing id');
          if (!received.type) issues.push('missing type');
          if (typeof received.tokens !== 'number') issues.push('invalid tokens');
          if (typeof received.responseTime !== 'number') issues.push('invalid responseTime');
          if (typeof received.success !== 'boolean') issues.push('invalid success');

          if (received.tokens > maxTokens) {
            issues.push(`token usage ${received.tokens} exceeds limit ${maxTokens}`);
          }
          if (received.responseTime > maxResponseTime) {
            issues.push(`response time ${received.responseTime}ms exceeds limit ${maxResponseTime}ms`);
          }
          if (!received.success && !received.error) {
            issues.push('error message required for failed responses');
          }
        }

        return `Expected valid agent response, but found issues: ${issues.join(', ')}`;
      };

  return { pass, message };
};

// ============================================================================
// PROVENANCE & CRYPTO MATCHERS
// ============================================================================

/**
 * Validate provenance chain integrity
 * @param received - Provenance record or chain
 * @param minChainLength - Minimum required chain length
 */
const toHaveValidProvenance: MatcherFunction<[number?]> = function(
  received: ProvenanceRecord | ProvenanceRecord[],
  minChainLength = 1
) {
  const records = Array.isArray(received) ? received : [received];

  const pass = (() => {
    if (records.length < minChainLength) {
      return false;
    }

    for (const record of records) {
      if (!record || typeof record !== 'object') {
        return false;
      }

      // Required fields
      if (!record.id || !record.hash || !record.signature) {
        return false;
      }

      if (typeof record.timestamp !== 'number' || typeof record.valid !== 'boolean') {
        return false;
      }

      // Cryptographic validation
      if (!record.valid) {
        return false;
      }

      // Hash format validation (hex string)
      if (!/^[a-f0-9]{64}$/i.test(record.hash)) {
        return false;
      }

      // Signature format validation (base64)
      if (!/^[A-Za-z0-9+/]+=*$/.test(record.signature)) {
        return false;
      }
    }

    // Chain integrity validation
    if (records.length > 1) {
      for (let i = 1; i < records.length; i++) {
        const current = records[i];
        const previous = records[i - 1];

        // Timestamps must be monotonic
        if (current.timestamp <= previous.timestamp) {
          return false;
        }

        // Each record should reference the previous
        if (current.chain && !current.chain.some(ref => ref.id === previous.id)) {
          return false;
        }
      }
    }

    return true;
  })();

  const message = pass
    ? () => `Expected provenance NOT to be valid, but all ${records.length} records were valid`
    : () => {
        const issues = [];

        if (records.length < minChainLength) {
          issues.push(`chain too short: ${records.length} < ${minChainLength}`);
        }

        records.forEach((record, index) => {
          if (!record || typeof record !== 'object') {
            issues.push(`record ${index} is not an object`);
          } else {
            if (!record.id) issues.push(`record ${index} missing id`);
            if (!record.hash) issues.push(`record ${index} missing hash`);
            if (!record.signature) issues.push(`record ${index} missing signature`);
            if (!record.valid) issues.push(`record ${index} marked as invalid`);
          }
        });

        return `Expected valid provenance chain, but found issues: ${issues.join(', ')}`;
      };

  return { pass, message };
};

/**
 * Validate cryptographic signature
 * @param received - Signature string or crypto object
 * @param publicKey - Public key for verification (optional)
 * @param algorithm - Expected signature algorithm
 */
const toHaveValidSignature: MatcherFunction<[string?, string?]> = function(
  received: string | { signature: string; algorithm: string },
  publicKey?: string,
  algorithm = 'ed25519'
) {
  const signature = typeof received === 'string' ? received : received.signature;
  const sigAlgorithm = typeof received === 'string' ? algorithm : received.algorithm;

  const pass = (() => {
    if (!signature || typeof signature !== 'string') {
      return false;
    }

    // Algorithm validation
    if (algorithm && sigAlgorithm !== algorithm) {
      return false;
    }

    // Format validation based on algorithm
    const formatValidators = {
      ed25519: (sig: string) => /^[A-Za-z0-9+/]{86}==$/.test(sig), // Base64, 64 bytes
      ecdsa: (sig: string) => /^[A-Za-z0-9+/]+={0,2}$/.test(sig),    // Base64, variable length
      rsa: (sig: string) => /^[A-Za-z0-9+/]+={0,2}$/.test(sig)       // Base64, variable length
    };

    const validator = formatValidators[sigAlgorithm as keyof typeof formatValidators];
    if (validator && !validator(signature)) {
      return false;
    }

    // If public key provided, we could do actual verification here
    // For now, just validate format
    if (publicKey && !publicKey.match(/^[A-Za-z0-9+/]+={0,2}$/)) {
      return false;
    }

    return true;
  })();

  const message = pass
    ? () => `Expected signature NOT to be valid for algorithm ${sigAlgorithm}, but it was valid`
    : () => `Expected valid ${sigAlgorithm} signature, but signature format was invalid`;

  return { pass, message };
};

// ============================================================================
// PERFORMANCE MATCHERS
// ============================================================================

/**
 * Validate performance metrics against FORGE SLAs
 * @param received - Performance metrics object
 * @param component - Component name for specific SLAs
 */
const toMeetPerformanceSLA: MatcherFunction<[string?]> = function(
  received: PerformanceMetrics,
  component = 'default'
) {
  const slaThresholds = {
    tcode: { duration: 8, memory: 100 * 1024 * 1024 },        // <8ms, <100MB
    agent: { duration: 1000, memory: 500 * 1024 * 1024 },     // <1s, <500MB
    usa: { duration: 15, memory: 50 * 1024 * 1024 },          // <15ms, <50MB
    default: { duration: 100, memory: 200 * 1024 * 1024 }     // <100ms, <200MB
  };

  const sla = slaThresholds[component as keyof typeof slaThresholds] || slaThresholds.default;

  const pass = (() => {
    if (!received || typeof received !== 'object') {
      return false;
    }

    if (typeof received.duration !== 'number' || received.duration <= 0) {
      return false;
    }

    // Duration check
    if (received.duration > sla.duration) {
      return false;
    }

    // Memory check (if provided)
    if (typeof received.memory === 'number' && received.memory > sla.memory) {
      return false;
    }

    return true;
  })();

  const message = pass
    ? () => `Expected ${component} NOT to meet SLA (≤${sla.duration}ms), but it completed in ${received.duration}ms`
    : () => {
        const violations = [];
        if (received.duration > sla.duration) {
          violations.push(`duration ${received.duration}ms > ${sla.duration}ms`);
        }
        if (received.memory && received.memory > sla.memory) {
          violations.push(`memory ${received.memory} > ${sla.memory}`);
        }
        return `Expected ${component} to meet SLA, but found violations: ${violations.join(', ')}`;
      };

  return { pass, message };
};

/**
 * Validate memory usage doesn't exceed limits
 * @param received - Memory usage in bytes
 * @param maxMemory - Maximum allowed memory
 */
const toBeWithinMemoryLimit: MatcherFunction<[number]> = function(
  received: number,
  maxMemory: number
) {
  const pass = received <= maxMemory;

  const message = pass
    ? () => `Expected memory usage NOT to be within limit ${maxMemory} bytes, but it was ${received} bytes`
    : () => `Expected memory usage to be within limit ${maxMemory} bytes, but it was ${received} bytes`;

  return { pass, message };
};

// ============================================================================
// UTILITY MATCHERS
// ============================================================================

/**
 * Deep equal comparison with detailed diff for complex FORGE objects
 * @param received - Actual value
 * @param expected - Expected value
 */
const toEqualForge: MatcherFunction<[any]> = function(received: any, expected: any) {
  const pass = JSON.stringify(received) === JSON.stringify(expected);

  const message = pass
    ? () => `Expected values NOT to be equal, but they were equal`
    : () => {
        const diffResult = diff(expected, received, {
          expand: false,
          contextLines: 3,
          aAnnotation: 'Expected',
          bAnnotation: 'Received'
        });
        return `Expected FORGE objects to be equal:\n\n${diffResult}`;
      };

  return { pass, message };
};

/**
 * Validate deterministic behavior by running operation multiple times
 * @param received - Function that should be deterministic
 * @param iterations - Number of iterations to test
 */
const toBeDeterministic: MatcherFunction<[number?]> = function(
  received: () => any,
  iterations = 5
) {
  const results = [];

  for (let i = 0; i < iterations; i++) {
    results.push(JSON.stringify(received()));
  }

  const unique = new Set(results);
  const pass = unique.size === 1;

  const message = pass
    ? () => `Expected function NOT to be deterministic over ${iterations} iterations, but all results were identical`
    : () => `Expected function to be deterministic over ${iterations} iterations, but got ${unique.size} different results`;

  return { pass, message };
};

// ============================================================================
// MATCHER REGISTRATION
// ============================================================================

const forgeMatchers: ExpectExtendMap = {
  // T-Code matchers
  toBeValidTCodeHash,
  toMeetTCodeSLA,

  // US-A Contract matchers
  toBeValidUSAContract,
  toComplyWithScope,

  // Agent framework matchers
  toBeValidAgentResponse,

  // Provenance & crypto matchers
  toHaveValidProvenance,
  toHaveValidSignature,

  // Performance matchers
  toMeetPerformanceSLA,
  toBeWithinMemoryLimit,

  // Utility matchers
  toEqualForge,
  toBeDeterministic
};

export default forgeMatchers;

// Export individual matchers for selective imports
export {
  toBeValidTCodeHash,
  toMeetTCodeSLA,
  toBeValidUSAContract,
  toComplyWithScope,
  toBeValidAgentResponse,
  toHaveValidProvenance,
  toHaveValidSignature,
  toMeetPerformanceSLA,
  toBeWithinMemoryLimit,
  toEqualForge,
  toBeDeterministic
};

// Export types for TypeScript users
export type {
  TCodeHash,
  USAContract,
  AgentResponse,
  ProvenanceRecord,
  PerformanceMetrics
};