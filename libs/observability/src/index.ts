/**
 * @module @forge/observability
 * @fileoverview FORGE Framework Observability Library - Main Entry Point
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 *
 * Comprehensive observability solution with OpenTelemetry integration,
 * distributed tracing, metrics collection, and ultra-granular logging
 * for FORGE Framework's content-addressable and agent systems.
 *
 * @example
 * ```typescript
 * import { initialize, trace, metrics, logger } from '@forge/observability';
 *
 * // Initialize observability with full stack
 * await initialize({
 *   serviceName: 'forge-api',
 *   environment: 'production',
 *   exporters: {
 *     traces: { jaeger: { endpoint: 'http://jaeger:14268' } },
 *     metrics: { prometheus: { port: 9090 } },
 *     logs: { elasticsearch: { endpoint: 'http://elastic:9200' } }
 *   }
 * });
 *
 * // Use distributed tracing
 * const span = trace.startSpan('tcode.hash.operation');
 * span.setAttributes({ algorithm: 'blake3', size: 1024 });
 * // ... operation
 * span.end();
 *
 * // Collect custom metrics with SLA validation
 * metrics.histogram('tcode_hash_duration').record(12.5, { algorithm: 'blake3' });
 * assertTCodeLatency('hash', 12.5); // Auto-validates against SLA
 *
 * // Structured logging with correlation
 * logger.info('T-Code hash completed', {
 *   traceId: span.spanContext().traceId,
 *   duration: 12.5,
 *   algorithm: 'blake3'
 * });
 * ```
 */

import { version } from '../package.json';
import { trace, metrics, logs, context, propagation } from '@opentelemetry/api';
import type {
  ObservabilityConfig,
  TracingProvider,
  MetricsProvider,
  LoggingProvider,
  ObservabilityProvider,
  TelemetryExporter,
  InstrumentationConfig,
  ValidationResult,
  TelemetryValidator,
  ExporterCircuitBreaker
} from './types';

// ============================================================================
// INITIALIZATION & CONFIGURATION
// ============================================================================

/**
 * Library version for runtime verification
 */
export const VERSION = version;

/**
 * OpenTelemetry semantic conventions for FORGE Framework
 */
export const FORGE_SEMANTIC_CONVENTIONS = {
  // Service identification
  SERVICE_NAME: 'service.name',
  SERVICE_VERSION: 'service.version',
  SERVICE_NAMESPACE: 'service.namespace',

  // FORGE-specific attributes
  FORGE_COMPONENT: 'forge.component',
  FORGE_OPERATION: 'forge.operation',
  FORGE_CONTRACT_ID: 'forge.contract.id',
  FORGE_AGENT_ID: 'forge.agent.id',
  FORGE_TCODE_HASH: 'forge.tcode.hash',
  FORGE_PROVENANCE_ID: 'forge.provenance.id',

  // T-Code system
  TCODE_ALGORITHM: 'tcode.algorithm',
  TCODE_SIZE: 'tcode.size',
  TCODE_LATENCY: 'tcode.latency',

  // US-A Contract system
  USA_CONTRACT_TYPE: 'usa.contract.type',
  USA_SCOPE_DEPTH: 'usa.scope.depth',
  USA_VALIDATION_RESULT: 'usa.validation.result',

  // Agent framework
  AGENT_TYPE: 'agent.type',
  AGENT_TOKEN_COUNT: 'agent.token.count',
  AGENT_RESPONSE_TIME: 'agent.response.time',

  // B-Mad decomposition
  BMAD_DEPTH: 'bmad.depth',
  BMAD_TASK_COUNT: 'bmad.task.count',

  // Performance metrics
  PERFORMANCE_LATENCY: 'performance.latency',
  PERFORMANCE_THROUGHPUT: 'performance.throughput',
  PERFORMANCE_ERROR_RATE: 'performance.error_rate'
} as const;

/**
 * Standard metric names for FORGE Framework
 */
export const FORGE_METRICS = {
  // T-Code metrics
  TCODE_HASH_DURATION: 'forge.tcode.hash.duration',
  TCODE_RETRIEVAL_DURATION: 'forge.tcode.retrieval.duration',
  TCODE_INDEX_SIZE: 'forge.tcode.index.size',
  TCODE_CACHE_HIT_RATIO: 'forge.tcode.cache.hit_ratio',

  // Agent metrics
  AGENT_REQUEST_DURATION: 'forge.agent.request.duration',
  AGENT_TOKEN_USAGE: 'forge.agent.token.usage',
  AGENT_SUCCESS_RATE: 'forge.agent.success.rate',
  AGENT_QUEUE_SIZE: 'forge.agent.queue.size',

  // Contract metrics
  USA_VALIDATION_DURATION: 'forge.usa.validation.duration',
  USA_SCOPE_VIOLATIONS: 'forge.usa.scope.violations',
  USA_CONTRACT_UPDATES: 'forge.usa.contract.updates',

  // System metrics
  SYSTEM_CPU_USAGE: 'forge.system.cpu.usage',
  SYSTEM_MEMORY_USAGE: 'forge.system.memory.usage',
  SYSTEM_DISK_USAGE: 'forge.system.disk.usage',
  SYSTEM_NETWORK_LATENCY: 'forge.system.network.latency'
} as const;

/**
 * Performance SLA thresholds for alerting
 */
export const PERFORMANCE_SLA = {
  // T-Code system (sub-8ms requirement)
  tcode: {
    hash: { p95: 5, p99: 8, max: 10 },
    retrieval: { p95: 3, p99: 5, max: 8 },
    indexing: { p95: 10, p99: 15, max: 20 }
  },

  // Agent system
  agent: {
    response: { p95: 200, p99: 500, max: 1000 },
    tokenProcessing: { p95: 50, p99: 100, max: 200 }
  },

  // Contract validation
  usa: {
    validation: { p95: 5, p99: 10, max: 15 },
    scopeCheck: { p95: 1, p99: 3, max: 5 }
  }
} as const;

/**
 * Security configuration for telemetry data
 */
export const SECURITY_CONFIG = {
  sanitization: {
    enabled: true,
    patterns: [
      /password/i, /token/i, /secret/i, /key/i,
      /authorization/i, /bearer/i, /credential/i
    ],
    replacement: '[REDACTED]',
    hashSensitive: true  // Hash instead of redact for correlation
  },
  encryption: {
    enabled: process.env.NODE_ENV === 'production',
    algorithm: 'aes-256-gcm',
    rotationInterval: 86400000  // 24 hours
  },
  authentication: {
    metricsEndpoint: true,
    required: ['Authorization', 'X-FORGE-Service']
  }
} as const;

/**
 * Resource limits and backpressure configuration
 */
export const RESOURCE_LIMITS = {
  telemetry: {
    maxBufferedSpans: 10000,
    maxBufferedMetrics: 50000,
    maxBufferedLogs: 100000,
    maxMemoryUsage: 100 * 1024 * 1024,  // 100MB hard limit
    flushThreshold: 0.8,                 // Flush at 80% capacity
    dropPolicy: 'oldest'                 // Drop oldest when full
  },
  rateLimiting: {
    spansPerSecond: 1000,
    metricsPerSecond: 5000,
    logsPerSecond: 10000,
    burstMultiplier: 2
  }
} as const;

/**
 * Validation rules for FORGE telemetry
 */
export const VALIDATION_RULES = {
  tcode: {
    maxLatency: 8,  // Hard fail above 8ms
    requiredAttributes: ['algorithm', 'hash', 'size']
  },
  usa: {
    requiredValidation: true,
    scopeEnforcement: 'strict'
  },
  agent: {
    maxTokens: 1000000,
    requiredAttributes: ['type', 'operation']
  }
} as const;

// ============================================================================
// LIBRARY STATE
// ============================================================================

let initialized = false;
let observabilityProvider: ObservabilityProvider | null = null;
let config: ObservabilityConfig | null = null;
let activeInstrumentations: Set<string> = new Set();
let telemetryValidator: TelemetryValidator | null = null;
let circuitBreakers: Map<string, ExporterCircuitBreaker> = new Map();

/**
 * Initialize the observability library with comprehensive configuration
 * @param cfg - Observability configuration options
 * @returns Promise<ObservabilityProvider> Initialized observability provider
 * @throws {ObservabilityInitializationError} If initialization fails
 */
export async function initialize(cfg?: Partial<ObservabilityConfig>): Promise<ObservabilityProvider> {
  if (initialized && observabilityProvider) {
    console.warn('[FORGE:Observability] Already initialized, returning existing provider');
    return observabilityProvider;
  }

  try {
    // Validate environment
    await validateEnvironment();

    // Merge with default configuration
    config = {
      ...getDefaultConfig(),
      ...cfg
    };

    // Initialize telemetry validator
    telemetryValidator = await createTelemetryValidator(config);

    // Initialize circuit breakers for exporters
    initializeCircuitBreakers();

    // Initialize OpenTelemetry SDK
    await initializeOpenTelemetry(config);

    // Set up custom instrumentations
    await setupInstrumentations(config.instrumentations);

    // Initialize providers
    const tracingProvider = await initializeTracing(config);
    const metricsProvider = await initializeMetrics(config);
    const loggingProvider = await initializeLogging(config);

    // Create unified observability provider
    observabilityProvider = {
      name: 'forge-observability',
      version: VERSION,
      tracing: tracingProvider,
      metrics: metricsProvider,
      logging: loggingProvider,
      config,

      // Convenience methods
      trace: trace.getTracer(config.serviceName, VERSION),
      meter: metrics.getMeter(config.serviceName, VERSION),
      logger: loggingProvider.getLogger('forge'),

      // Validation methods
      validator: telemetryValidator,
      assertSLA: assertTCodeLatency,

      // Lifecycle methods
      flush: async () => {
        await Promise.all([
          tracingProvider.flush?.(),
          metricsProvider.flush?.(),
          loggingProvider.flush?.()
        ]);
      },

      shutdown: async () => {
        await Promise.all([
          tracingProvider.shutdown?.(),
          metricsProvider.shutdown?.(),
          loggingProvider.shutdown?.()
        ]);
        initialized = false;
        observabilityProvider = null;
      }
    };

    // Register global error handlers
    registerErrorHandlers();

    // Set up health checks
    await setupHealthChecks();

    // Start background telemetry
    if (config.telemetry?.enabled) {
      startBackgroundTelemetry();
    }

    // Start resource monitoring
    startResourceMonitoring();

    initialized = true;

    console.info(`[FORGE:Observability] Initialized v${VERSION} for service: ${config.serviceName}`);
    console.info(`[FORGE:Observability] Tracing: ${config.tracing?.enabled ? 'enabled' : 'disabled'}`);
    console.info(`[FORGE:Observability] Metrics: ${config.metrics?.enabled ? 'enabled' : 'disabled'}`);
    console.info(`[FORGE:Observability] Logging: ${config.logging?.enabled ? 'enabled' : 'disabled'}`);
    console.info(`[FORGE:Observability] Validation: ${telemetryValidator ? 'enabled' : 'disabled'}`);

    return observabilityProvider;
  } catch (error) {
    console.error('[FORGE:Observability] Initialization failed:', error);
    throw new ObservabilityInitializationError(
      `Failed to initialize observability: ${(error as Error).message}`,
      { cause: error }
    );
  }
}

/**
 * Ensure T-Code operations meet latency requirements
 * @param operation - T-Code operation name
 * @param duration - Operation duration in milliseconds
 * @throws {SLAViolationError} If duration exceeds max threshold
 */
export function assertTCodeLatency(operation: string, duration: number): void {
  const threshold = PERFORMANCE_SLA.tcode[operation as keyof typeof PERFORMANCE_SLA.tcode];
  if (!threshold) {
    throw new Error(`Unknown T-Code operation: ${operation}`);
  }

  if (duration > threshold.max) {
    // Automatic incident creation
    createIncident({
      severity: 'critical',
      component: 'tcode',
      operation,
      duration,
      threshold: threshold.max,
      timestamp: Date.now()
    });

    throw new SLAViolationError(
      `T-Code ${operation} exceeded max latency: ${duration}ms > ${threshold.max}ms`
    );
  }

  // Log warning for p99 threshold breaches
  if (duration > threshold.p99) {
    console.warn(`[FORGE:Observability] T-Code ${operation} exceeded p99 threshold: ${duration}ms > ${threshold.p99}ms`);
  }
}

/**
 * Get current observability provider
 * @throws {Error} If library not initialized
 */
export function getProvider(): ObservabilityProvider {
  if (!initialized || !observabilityProvider) {
    throw new Error('Observability library not initialized. Call initialize() first.');
  }
  return observabilityProvider;
}

/**
 * Check if library is initialized
 */
export function isInitialized(): boolean {
  return initialized && observabilityProvider !== null;
}

/**
 * Flush all pending telemetry data
 */
export async function flush(): Promise<void> {
  if (observabilityProvider) {
    await observabilityProvider.flush();
  }
}

/**
 * Shutdown observability and clean up resources
 */
export async function shutdown(): Promise<void> {
  if (observabilityProvider) {
    await observabilityProvider.shutdown();
  }
}

/**
 * Reset library state (primarily for testing)
 */
export async function reset(): Promise<void> {
  await shutdown();
  activeInstrumentations.clear();
  circuitBreakers.clear();
  config = null;
  telemetryValidator = null;
}

// ============================================================================
// CONVENIENCE EXPORTS
// ============================================================================

/**
 * Global tracer instance (available after initialization)
 */
export const tracer = {
  get instance() {
    return getProvider().trace;
  }
};

/**
 * Global meter instance (available after initialization)
 */
export const meter = {
  get instance() {
    return getProvider().meter;
  }
};

/**
 * Global logger instance (available after initialization)
 */
export const logger = {
  get instance() {
    return getProvider().logger;
  }
};

// ============================================================================
// MODULE EXPORTS
// ============================================================================

// Core observability modules
export * from './tracing';
export * from './metrics';
export * from './logging';
export * from './instrumentation';
export * from './exporters';
export * from './types';
export * from './errors';
export * from './utils';

// FORGE-specific observability features
export { TCodeTracing } from './tcode-tracing';
export { AgentMetrics } from './agent-metrics';
export { ContractValidationTracing } from './contract-tracing';
export { ProvenanceLogging } from './provenance-logging';
export { PerformanceMonitor } from './performance-monitor';

// Decorators and middleware
export { traced, timed, logged } from './decorators';
export { tracingMiddleware, metricsMiddleware } from './middleware';

// Utilities
export { createSpan, withSpan, getActiveSpan } from './tracing-utils';
export { recordMetric, incrementCounter, measureDuration } from './metrics-utils';
export { createLogger, withCorrelation, getCorrelationId } from './logging-utils';

// Advanced features
export { CustomInstrumentation } from './custom-instrumentation';
export { AlertingManager } from './alerting';
export { DashboardGenerator } from './dashboard';
export { HealthCheck } from './health-check';

// Security and validation
export { TelemetryValidator } from './validation';
export { ExporterCircuitBreaker } from './circuit-breaker';
export { sanitizeData, encryptSensitive } from './security';

// Re-export commonly used types
export type {
  ObservabilityConfig,
  ObservabilityProvider,
  TracingProvider,
  MetricsProvider,
  LoggingProvider,
  TelemetryExporter,
  InstrumentationConfig,
  ValidationResult,
  TelemetryValidator,
  ExporterCircuitBreaker,
  Span,
  SpanOptions,
  Meter,
  Counter,
  Histogram,
  Gauge,
  Logger,
  LogLevel,
  LogEntry
} from './types';

// Re-export OpenTelemetry APIs for convenience
export { trace, metrics, logs, context, propagation } from '@opentelemetry/api';

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Validate runtime environment for observability
 */
async function validateEnvironment(): Promise<void> {
  // Check Node.js version
  const nodeVersion = process.version;
  const majorVersion = parseInt(nodeVersion.slice(1).split('.')[0]);
  if (majorVersion < 18) {
    throw new Error(`Node.js 18+ required, found: ${nodeVersion}`);
  }

  // Check for required environment variables
  const requiredEnvVars = ['NODE_ENV'];
  for (const envVar of requiredEnvVars) {
    if (!process.env[envVar]) {
      console.warn(`[FORGE:Observability] Missing environment variable: ${envVar}`);
    }
  }

  // Validate OpenTelemetry compatibility
  try {
    await import('@opentelemetry/api');
  } catch (error) {
    throw new Error('OpenTelemetry API not available');
  }

  // Check memory constraints
  const memLimit = parseInt(process.env.NODE_OPTIONS?.match(/--max-old-space-size=(\d+)/)?.[1] || '0');
  if (memLimit > 0 && memLimit < 512) {
    console.warn(`[FORGE:Observability] Low memory limit detected: ${memLimit}MB. Consider increasing for telemetry buffering.`);
  }
}

/**
 * Get default observability configuration
 */
function getDefaultConfig(): ObservabilityConfig {
  const isProduction = process.env.NODE_ENV === 'production';
  const serviceName = process.env.FORGE_SERVICE_NAME || 'forge-service';
  const environment = process.env.FORGE_ENVIRONMENT || process.env.NODE_ENV || 'development';

  return {
    serviceName,
    serviceVersion: VERSION,
    environment,

    tracing: {
      enabled: process.env.FORGE_TRACING_ENABLED !== 'false',
      samplingRatio: isProduction ? 0.1 : 1.0,
      exporters: {
        console: !isProduction,
        jaeger: {
          enabled: !!process.env.JAEGER_ENDPOINT,
          endpoint: process.env.JAEGER_ENDPOINT || 'http://localhost:14268/api/traces'
        },
        otlp: {
          enabled: !!process.env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT,
          endpoint: process.env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT
        }
      }
    },

    metrics: {
      enabled: process.env.FORGE_METRICS_ENABLED !== 'false',
      interval: parseInt(process.env.FORGE_METRICS_INTERVAL || '30000'),
      exporters: {
        console: !isProduction,
        prometheus: {
          enabled: true,
          port: parseInt(process.env.PROMETHEUS_PORT || '9090'),
          endpoint: '/metrics'
        },
        otlp: {
          enabled: !!process.env.OTEL_EXPORTER_OTLP_METRICS_ENDPOINT,
          endpoint: process.env.OTEL_EXPORTER_OTLP_METRICS_ENDPOINT
        }
      }
    },

    logging: {
      enabled: process.env.FORGE_LOGGING_ENABLED !== 'false',
      level: (process.env.LOG_LEVEL as any) || (isProduction ? 'info' : 'debug'),
      structured: true,
      correlation: true,
      exporters: {
        console: {
          enabled: true,
          pretty: !isProduction
        },
        elasticsearch: {
          enabled: !!process.env.ELASTICSEARCH_ENDPOINT,
          endpoint: process.env.ELASTICSEARCH_ENDPOINT,
          index: `forge-logs-${environment}`
        }
      }
    },

    instrumentations: {
      auto: process.env.FORGE_AUTO_INSTRUMENTATION !== 'false',
      http: true,
      express: true,
      grpc: true,
      redis: true,
      postgres: true,
      filesystem: false // Can be noisy in development
    },

    telemetry: {
      enabled: process.env.FORGE_TELEMETRY_ENABLED !== 'false',
      interval: parseInt(process.env.FORGE_TELEMETRY_INTERVAL || '60000')
    },

    security: SECURITY_CONFIG,
    resourceLimits: RESOURCE_LIMITS,
    validation: VALIDATION_RULES,
    performance: PERFORMANCE_SLA
  };
}

/**
 * Create telemetry validator for FORGE compliance
 */
async function createTelemetryValidator(config: ObservabilityConfig): Promise<TelemetryValidator> {
  const { TelemetryValidator } = await import('./validation');
  return new TelemetryValidator(config.validation || VALIDATION_RULES);
}

/**
 * Initialize circuit breakers for exporter resilience
 */
function initializeCircuitBreakers(): void {
  const exporterNames = ['jaeger', 'prometheus', 'elasticsearch', 'otlp'];

  for (const name of exporterNames) {
    circuitBreakers.set(name, new (require('./circuit-breaker').ExporterCircuitBreaker)({
      maxFailures: 3,
      timeout: 30000,
      halfOpenRequests: 1
    }));
  }

  console.info(`[FORGE:Observability] Circuit breakers initialized for: ${exporterNames.join(', ')}`);
}

/**
 * Initialize OpenTelemetry SDK with providers
 */
async function initializeOpenTelemetry(config: ObservabilityConfig): Promise<void> {
  const { NodeSDK } = await import('@opentelemetry/sdk-node');
  const { getNodeAutoInstrumentations } = await import('@opentelemetry/auto-instrumentations-node');

  const sdk = new NodeSDK({
    serviceName: config.serviceName,
    serviceVersion: config.serviceVersion,
    instrumentations: config.instrumentations?.auto ? [getNodeAutoInstrumentations()] : []
  });

  sdk.start();

  console.info('[FORGE:Observability] OpenTelemetry SDK initialized');
}

/**
 * Set up custom instrumentations
 */
async function setupInstrumentations(instrumentationConfig?: InstrumentationConfig): Promise<void> {
  if (!instrumentationConfig) return;

  const instrumentations = [];

  if (instrumentationConfig.http) {
    const { HttpInstrumentation } = await import('@opentelemetry/instrumentation-http');
    instrumentations.push(new HttpInstrumentation());
    activeInstrumentations.add('http');
  }

  if (instrumentationConfig.express) {
    const { ExpressInstrumentation } = await import('@opentelemetry/instrumentation-express');
    instrumentations.push(new ExpressInstrumentation());
    activeInstrumentations.add('express');
  }

  if (instrumentationConfig.grpc) {
    const { GrpcInstrumentation } = await import('@opentelemetry/instrumentation-grpc');
    instrumentations.push(new GrpcInstrumentation());
    activeInstrumentations.add('grpc');
  }

  if (instrumentationConfig.redis) {
    const { RedisInstrumentation } = await import('@opentelemetry/instrumentation-redis');
    instrumentations.push(new RedisInstrumentation());
    activeInstrumentations.add('redis');
  }

  if (instrumentationConfig.postgres) {
    const { PgInstrumentation } = await import('@opentelemetry/instrumentation-pg');
    instrumentations.push(new PgInstrumentation());
    activeInstrumentations.add('postgres');
  }

  if (instrumentationConfig.filesystem) {
    const { FsInstrumentation } = await import('@opentelemetry/instrumentation-fs');
    instrumentations.push(new FsInstrumentation());
    activeInstrumentations.add('filesystem');
  }

  // Register instrumentations
  for (const instrumentation of instrumentations) {
    instrumentation.enable();
  }

  console.info(`[FORGE:Observability] Enabled instrumentations: ${Array.from(activeInstrumentations).join(', ')}`);
}

/**
 * Initialize tracing provider
 */
async function initializeTracing(config: ObservabilityConfig): Promise<TracingProvider> {
  const { TracingProvider } = await import('./tracing');
  return new TracingProvider(config.tracing!);
}

/**
 * Initialize metrics provider
 */
async function initializeMetrics(config: ObservabilityConfig): Promise<MetricsProvider> {
  const { MetricsProvider } = await import('./metrics');
  return new MetricsProvider(config.metrics!);
}

/**
 * Initialize logging provider
 */
async function initializeLogging(config: ObservabilityConfig): Promise<LoggingProvider> {
  const { LoggingProvider } = await import('./logging');
  return new LoggingProvider(config.logging!);
}

/**
 * Register global error handlers
 */
function registerErrorHandlers(): void {
  process.on('uncaughtException', (error) => {
    console.error('[FORGE:Observability] Uncaught exception:', error);
    if (observabilityProvider?.logger) {
      observabilityProvider.logger.error('Uncaught exception', {
        error: error.message,
        stack: error.stack,
        severity: 'critical'
      });
    }
  });

  process.on('unhandledRejection', (reason, promise) => {
    console.error('[FORGE:Observability] Unhandled rejection:', reason);
    if (observabilityProvider?.logger) {
      observabilityProvider.logger.error('Unhandled promise rejection', {
        reason,
        promise,
        severity: 'high'
      });
    }
  });
}

/**
 * Set up health checks for observability components
 */
async function setupHealthChecks(): Promise<void> {
  const { HealthCheck } = await import('./health-check');
  const healthCheck = new HealthCheck({
    checks: {
      tracing: () => observabilityProvider?.tracing ? 'healthy' : 'unhealthy',
      metrics: () => observabilityProvider?.metrics ? 'healthy' : 'unhealthy',
      logging: () => observabilityProvider?.logging ? 'healthy' : 'unhealthy'
    }
  });

  // Start health check endpoint
  await healthCheck.start();

  console.info('[FORGE:Observability] Health checks configured');
}

/**
 * Start background telemetry collection
 */
function startBackgroundTelemetry(): void {
  if (!config?.telemetry?.enabled) return;

  const interval = config.telemetry.interval || 60000;

  setInterval(() => {
    // Collect system metrics
    const memUsage = process.memoryUsage();
    const cpuUsage = process.cpuUsage();

    if (observabilityProvider?.meter) {
      const meter = observabilityProvider.meter;

      // Record memory metrics
      meter.createGauge(FORGE_METRICS.SYSTEM_MEMORY_USAGE).record(memUsage.heapUsed);

      // Record CPU metrics
      meter.createGauge(FORGE_METRICS.SYSTEM_CPU_USAGE).record(cpuUsage.user + cpuUsage.system);
    }

    // Check circuit breaker states
    for (const [name, breaker] of circuitBreakers) {
      if (breaker.isOpen()) {
        console.warn(`[FORGE:Observability] Circuit breaker ${name} is open`);
      }
    }
  }, interval);

  console.info(`[FORGE:Observability] Background telemetry started (interval: ${interval}ms)`);
}

/**
 * Start resource monitoring to prevent memory leaks
 */
function startResourceMonitoring(): void {
  const limits = config?.resourceLimits?.telemetry;
  if (!limits) return;

  setInterval(() => {
    const memUsage = process.memoryUsage();

    if (memUsage.heapUsed > limits.maxMemoryUsage) {
      console.warn(`[FORGE:Observability] Memory usage exceeded limit: ${memUsage.heapUsed} > ${limits.maxMemoryUsage}`);

      // Force flush to reduce memory pressure
      if (observabilityProvider) {
        observabilityProvider.flush().catch(console.error);
      }
    }
  }, 30000); // Check every 30 seconds

  console.info('[FORGE:Observability] Resource monitoring started');
}

/**
 * Create incident for SLA violations
 */
function createIncident(incident: {
  severity: string;
  component: string;
  operation: string;
  duration: number;
  threshold: number;
  timestamp: number;
}): void {
  console.error(`[FORGE:Observability] SLA VIOLATION:`, incident);

  if (observabilityProvider?.logger) {
    observabilityProvider.logger.error('SLA violation detected', incident);
  }

  // In production, this would integrate with incident management systems
  // like PagerDuty, Opsgenie, or ServiceNow
}

// ============================================================================
// ERROR CLASSES
// ============================================================================

export class ObservabilityInitializationError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'ObservabilityInitializationError';
  }
}

export class SLAViolationError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'SLAViolationError';
  }
}