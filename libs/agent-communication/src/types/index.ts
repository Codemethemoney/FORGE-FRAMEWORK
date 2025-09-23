/**
 * @fileoverview Core type definitions for the Agent Communication System
 * @module @forge/agent-communication/types
 * @version 1.0.0
 */

/**
 * Enumeration of available agent types in the FORGE system
 */
export enum AgentType {
  ORCHESTRATOR = 'ORCHESTRATOR',
  DEVELOPER = 'DEVELOPER',
  TEST = 'TEST',
  AUDIT = 'AUDIT',
  MEMORY = 'MEMORY',
  PROVENANCE = 'PROVENANCE',
  SECURITY = 'SECURITY',
  PERFORMANCE = 'PERFORMANCE',
  MONITORING = 'MONITORING'
}

/**
 * Message types for inter-agent communication
 */
export enum MessageType {
  REQUEST = 'REQUEST',
  RESPONSE = 'RESPONSE',
  EVENT = 'EVENT',
  COMMAND = 'COMMAND',
  QUERY = 'QUERY',
  NOTIFICATION = 'NOTIFICATION',
  BROADCAST = 'BROADCAST',
  HEARTBEAT = 'HEARTBEAT',
  ERROR = 'ERROR',
  ACK = 'ACK',
  NACK = 'NACK'
}

/**
 * Message priority levels
 */
export enum Priority {
  CRITICAL = 0,   // Highest priority - system critical
  HIGH = 1,       // High priority - time-sensitive
  MEDIUM = 2,     // Medium priority - normal operations
  LOW = 3,        // Low priority - background tasks
  IDLE = 4        // Lowest priority - best effort
}

/**
 * Communication patterns
 */
export enum CommunicationPattern {
  REQUEST_RESPONSE = 'REQUEST_RESPONSE',
  PUB_SUB = 'PUB_SUB',
  PIPELINE = 'PIPELINE',
  PARALLEL = 'PARALLEL',
  BROADCAST = 'BROADCAST',
  STREAMING = 'STREAMING',
  SAGA = 'SAGA'
}

/**
 * Transport types for message delivery
 */
export enum TransportType {
  IN_MEMORY = 'IN_MEMORY',
  IPC = 'IPC',
  WEBSOCKET = 'WEBSOCKET',
  HTTP = 'HTTP',
  GRPC = 'GRPC',
  REDIS = 'REDIS',
  KAFKA = 'KAFKA'
}

/**
 * Message delivery guarantees
 */
export enum DeliveryGuarantee {
  AT_MOST_ONCE = 'AT_MOST_ONCE',     // Fire and forget
  AT_LEAST_ONCE = 'AT_LEAST_ONCE',   // May have duplicates
  EXACTLY_ONCE = 'EXACTLY_ONCE'      // No duplicates, guaranteed delivery
}

/**
 * Message status tracking
 */
export enum MessageStatus {
  PENDING = 'PENDING',
  SENDING = 'SENDING',
  SENT = 'SENT',
  DELIVERED = 'DELIVERED',
  ACKNOWLEDGED = 'ACKNOWLEDGED',
  PROCESSED = 'PROCESSED',
  FAILED = 'FAILED',
  TIMEOUT = 'TIMEOUT',
  REJECTED = 'REJECTED',
  RETRYING = 'RETRYING'
}

/**
 * Execution context for message processing
 */
export interface Context {
  /** Unique correlation ID for tracking */
  correlationId: string;
  /** Parent span ID for distributed tracing */
  spanId?: string;
  /** Trace ID for distributed tracing */
  traceId?: string;
  /** User ID initiating the request */
  userId?: string;
  /** Session ID for the current session */
  sessionId?: string;
  /** Tenant ID for multi-tenancy */
  tenantId?: string;
  /** Execution deadline timestamp */
  deadline?: number;
  /** Baggage for passing metadata */
  baggage?: Record<string, string>;
  /** Security context */
  security?: SecurityContext;
}

/**
 * Security context for message authorization
 */
export interface SecurityContext {
  /** Authentication token */
  token?: string;
  /** Principal identity */
  principal?: string;
  /** Roles assigned to principal */
  roles?: string[];
  /** Permissions granted */
  permissions?: string[];
  /** Encryption settings */
  encryption?: {
    algorithm: string;
    keyId: string;
  };
}

/**
 * Core message structure for inter-agent communication
 */
export interface AgentMessage<T = any> {
  /** Unique message identifier */
  id: string;
  /** Sender agent type */
  from: AgentType;
  /** Recipient agent type(s) */
  to: AgentType | AgentType[];
  /** Message type */
  type: MessageType;
  /** Priority level */
  priority: Priority;
  /** Message payload */
  payload: T;
  /** Execution context */
  context: Context;
  /** Unix timestamp in milliseconds */
  timestamp: number;
  /** TTL in milliseconds */
  ttl?: number;
  /** Message version for compatibility */
  version?: string;
  /** Headers for metadata */
  headers?: Record<string, string>;
  /** Retry count */
  retryCount?: number;
  /** Maximum retries allowed */
  maxRetries?: number;
  /** Reply-to address for responses */
  replyTo?: string;
  /** Error information if failed */
  error?: ErrorInfo;
  /** Message signature for verification */
  signature?: string;
  /** Compression used */
  compression?: 'none' | 'gzip' | 'snappy';
  /** Delivery guarantee required */
  deliveryGuarantee?: DeliveryGuarantee;
  /** Status of the message */
  status?: MessageStatus;
}

/**
 * Error information structure
 */
export interface ErrorInfo {
  /** Error code */
  code: string;
  /** Error message */
  message: string;
  /** Stack trace */
  stack?: string;
  /** Additional error details */
  details?: Record<string, any>;
  /** Retry after timestamp */
  retryAfter?: number;
  /** Is error recoverable */
  recoverable?: boolean;
}

/**
 * Message handler function type
 */
export type MessageHandler<T = any, R = any> = (
  message: AgentMessage<T>
) => Promise<R> | R;

/**
 * Message filter predicate
 */
export type MessageFilter<T = any> = (
  message: AgentMessage<T>
) => boolean;

/**
 * Message transformer function
 */
export type MessageTransformer<T = any, R = any> = (
  message: AgentMessage<T>
) => AgentMessage<R>;

/**
 * Subscription options for pub-sub patterns
 */
export interface SubscriptionOptions {
  /** Topic or channel to subscribe to */
  topic?: string;
  /** Filter messages before processing */
  filter?: MessageFilter;
  /** Transform messages before processing */
  transform?: MessageTransformer;
  /** Priority for subscription processing */
  priority?: Priority;
  /** Maximum concurrent message processing */
  concurrency?: number;
  /** Auto-acknowledge messages */
  autoAck?: boolean;
  /** Retry failed messages */
  retry?: {
    maxAttempts: number;
    backoff: 'linear' | 'exponential';
    initialDelay: number;
    maxDelay: number;
  };
  /** Dead letter queue for failed messages */
  deadLetter?: {
    enabled: boolean;
    maxRetries: number;
    queue: string;
  };
}

/**
 * Subscription handle for managing subscriptions
 */
export interface Subscription {
  /** Unique subscription ID */
  id: string;
  /** Topic subscribed to */
  topic: string;
  /** Subscriber agent type */
  subscriber: AgentType;
  /** Creation timestamp */
  createdAt: number;
  /** Active status */
  active: boolean;
  /** Unsubscribe function */
  unsubscribe: () => void;
  /** Pause subscription */
  pause: () => void;
  /** Resume subscription */
  resume: () => void;
  /** Get subscription metrics */
  metrics: () => SubscriptionMetrics;
}

/**
 * Subscription metrics
 */
export interface SubscriptionMetrics {
  /** Total messages received */
  messagesReceived: number;
  /** Total messages processed */
  messagesProcessed: number;
  /** Total messages failed */
  messagesFailed: number;
  /** Average processing time in ms */
  avgProcessingTime: number;
  /** Last message timestamp */
  lastMessageAt?: number;
  /** Current queue size */
  queueSize: number;
}

/**
 * Transport configuration options
 */
export interface TransportConfig {
  /** Transport type */
  type: TransportType;
  /** Connection options */
  connection?: {
    host?: string;
    port?: number;
    url?: string;
    secure?: boolean;
    timeout?: number;
  };
  /** Serialization format */
  serialization?: 'json' | 'msgpack' | 'protobuf';
  /** Compression settings */
  compression?: {
    enabled: boolean;
    algorithm: 'gzip' | 'snappy' | 'lz4';
    level?: number;
  };
  /** Reliability settings */
  reliability?: {
    acknowledgments: boolean;
    retries: number;
    timeout: number;
  };
  /** Security settings */
  security?: {
    encryption: boolean;
    authentication: boolean;
    authorization: boolean;
  };
}

/**
 * Router configuration
 */
export interface RouterConfig {
  /** Routing strategy */
  strategy: 'round-robin' | 'least-loaded' | 'random' | 'weighted' | 'consistent-hash';
  /** Load balancing configuration */
  loadBalancing?: {
    enabled: boolean;
    healthCheck: boolean;
    interval: number;
  };
  /** Circuit breaker configuration */
  circuitBreaker?: {
    enabled: boolean;
    threshold: number;
    timeout: number;
    resetTimeout: number;
  };
  /** Rate limiting configuration */
  rateLimiting?: {
    enabled: boolean;
    maxRequests: number;
    windowMs: number;
  };
}

/**
 * Message bus configuration
 */
export interface MessageBusConfig {
  /** Transport configuration */
  transport: TransportConfig;
  /** Router configuration */
  router?: RouterConfig;
  /** Queue configuration */
  queue?: {
    maxSize: number;
    strategy: 'fifo' | 'lifo' | 'priority';
    persistent: boolean;
  };
  /** Monitoring configuration */
  monitoring?: {
    enabled: boolean;
    metricsInterval: number;
    tracingEnabled: boolean;
  };
}

/**
 * Communication metrics
 */
export interface CommunicationMetrics {
  /** Total messages sent */
  messagesSent: number;
  /** Total messages received */
  messagesReceived: number;
  /** Total messages failed */
  messagesFailed: number;
  /** Average latency in ms */
  avgLatency: number;
  /** P95 latency in ms */
  p95Latency: number;
  /** P99 latency in ms */
  p99Latency: number;
  /** Throughput (messages/sec) */
  throughput: number;
  /** Active connections */
  activeConnections: number;
  /** Queue sizes by priority */
  queueSizes: Record<Priority, number>;
  /** Error rate */
  errorRate: number;
  /** Last update timestamp */
  lastUpdated: number;
}

/**
 * Health check result
 */
export interface HealthCheckResult {
  /** Health status */
  status: 'healthy' | 'degraded' | 'unhealthy';
  /** Checks performed */
  checks: {
    transport: boolean;
    router: boolean;
    queue: boolean;
    memory: boolean;
  };
  /** Metrics snapshot */
  metrics: CommunicationMetrics;
  /** Errors if any */
  errors?: string[];
  /** Timestamp */
  timestamp: number;
}

/**
 * Event types emitted by the communication system
 */
export enum CommunicationEvent {
  MESSAGE_SENT = 'message.sent',
  MESSAGE_RECEIVED = 'message.received',
  MESSAGE_DELIVERED = 'message.delivered',
  MESSAGE_FAILED = 'message.failed',
  MESSAGE_TIMEOUT = 'message.timeout',
  MESSAGE_RETRY = 'message.retry',
  CONNECTION_OPENED = 'connection.opened',
  CONNECTION_CLOSED = 'connection.closed',
  CONNECTION_ERROR = 'connection.error',
  SUBSCRIPTION_CREATED = 'subscription.created',
  SUBSCRIPTION_REMOVED = 'subscription.removed',
  CIRCUIT_BREAKER_OPEN = 'circuit.breaker.open',
  CIRCUIT_BREAKER_CLOSE = 'circuit.breaker.close',
  RATE_LIMIT_EXCEEDED = 'rate.limit.exceeded',
  QUEUE_FULL = 'queue.full',
  HEALTH_CHECK = 'health.check'
}

/**
 * Type guard to check if a value is an AgentMessage
 */
export function isAgentMessage(value: any): value is AgentMessage {
  return (
    value &&
    typeof value === 'object' &&
    typeof value.id === 'string' &&
    value.from in AgentType &&
    value.type in MessageType &&
    value.priority in Priority &&
    value.context &&
    typeof value.timestamp === 'number'
  );
}

/**
 * Type guard to check if an error is recoverable
 */
export function isRecoverableError(error: ErrorInfo): boolean {
  return error.recoverable !== false;
}

/**
 * Type for message envelope with routing information
 */
export interface MessageEnvelope {
  /** Original message */
  message: AgentMessage;
  /** Routing information */
  routing: {
    /** Next hop */
    nextHop?: AgentType;
    /** Visited nodes */
    visited: AgentType[];
    /** Remaining hops */
    remainingHops?: number;
  };
  /** Delivery attempts */
  attempts: number;
  /** Created timestamp */
  createdAt: number;
  /** Last attempted timestamp */
  lastAttempt?: number;
}
