/**
 * @fileoverview Core type definitions for the FORGE Agent Framework
 * @module @forge/agent-core/types
 * @version 1.0.0
 * @license MIT
 */
import { EventEmitter } from 'events';
/**
 * Agent role enumeration defining specialized agent types
 */
export declare enum AgentRole {
    ORCHESTRATOR = "ORCHESTRATOR",
    DEVELOPER = "DEVELOPER",
    TEST = "TEST",
    AUDIT = "AUDIT",
    MEMORY = "MEMORY",
    PROVENANCE = "PROVENANCE",
    CUSTOM = "CUSTOM"
}
/**
 * Agent status enumeration for lifecycle tracking
 */
export declare enum AgentStatus {
    INITIALIZING = "INITIALIZING",
    READY = "READY",
    BUSY = "BUSY",
    PAUSED = "PAUSED",
    ERROR = "ERROR",
    SHUTTING_DOWN = "SHUTTING_DOWN",
    TERMINATED = "TERMINATED"
}
/**
 * Message type enumeration for inter-agent communication
 */
export declare enum MessageType {
    REQUEST = "REQUEST",
    RESPONSE = "RESPONSE",
    EVENT = "EVENT",
    ERROR = "ERROR",
    HEARTBEAT = "HEARTBEAT",
    COMMAND = "COMMAND"
}
/**
 * Priority levels for task execution
 */
export declare enum Priority {
    CRITICAL = 0,
    HIGH = 1,
    MEDIUM = 2,
    LOW = 3,
    BACKGROUND = 4
}
/**
 * Log levels for telemetry
 */
export declare enum LogLevel {
    TRACE = "TRACE",
    DEBUG = "DEBUG",
    INFO = "INFO",
    WARN = "WARN",
    ERROR = "ERROR",
    FATAL = "FATAL"
}
/**
 * Agent capabilities interface for feature discovery
 */
export interface AgentCapability {
    name: string;
    version: string;
    description?: string;
    required?: boolean;
    config?: Record<string, unknown>;
}
/**
 * Agent context for execution environment
 */
export interface AgentContext {
    agentId: string;
    role: AgentRole;
    sessionId: string;
    correlationId: string;
    environment: string;
    config: AgentConfig;
    metadata: Record<string, unknown>;
    startTime: number;
    parentContext?: AgentContext;
}
/**
 * Agent configuration interface
 */
export interface AgentConfig {
    name: string;
    role: AgentRole;
    version: string;
    maxConcurrency?: number;
    timeout?: number;
    retryPolicy?: RetryPolicy;
    memoryLimit?: number;
    cpuLimit?: number;
    capabilities?: AgentCapability[];
    telemetryEnabled?: boolean;
    healthCheckInterval?: number;
    customConfig?: Record<string, unknown>;
}
/**
 * Retry policy configuration
 */
export interface RetryPolicy {
    maxAttempts: number;
    backoffMultiplier: number;
    initialDelay: number;
    maxDelay: number;
    retryableErrors?: string[];
}
/**
 * Agent task definition
 */
export interface AgentTask {
    id: string;
    type: string;
    priority: Priority;
    payload: unknown;
    context: AgentContext;
    dependencies?: string[];
    timeout?: number;
    retryCount?: number;
    createdAt: number;
    startedAt?: number;
    completedAt?: number;
    parentTaskId?: string;
    metadata?: Record<string, unknown>;
}
/**
 * Agent task result
 */
export interface AgentResult {
    taskId: string;
    success: boolean;
    data?: unknown;
    error?: AgentError;
    duration: number;
    metrics?: AgentMetrics;
    metadata?: Record<string, unknown>;
}
/**
 * Agent error structure
 */
export interface AgentError {
    code: string;
    message: string;
    details?: unknown;
    stack?: string;
    timestamp: number;
    agentId?: string;
    taskId?: string;
    retryable?: boolean;
}
/**
 * Agent metrics for performance monitoring
 */
export interface AgentMetrics {
    executionTime: number;
    memoryUsed: number;
    cpuUsage: number;
    taskCount: number;
    successCount: number;
    errorCount: number;
    retryCount: number;
    throughput: number;
    latency: LatencyMetrics;
    custom?: Record<string, number>;
}
/**
 * Latency metrics breakdown
 */
export interface LatencyMetrics {
    p50: number;
    p90: number;
    p95: number;
    p99: number;
    min: number;
    max: number;
    mean: number;
}
/**
 * Inter-agent message format
 */
export interface AgentMessage {
    id: string;
    from: string;
    to: string;
    type: MessageType;
    priority: Priority;
    payload: unknown;
    context: AgentContext;
    timestamp: number;
    ttl?: number;
    replyTo?: string;
    headers?: Record<string, string>;
}
/**
 * Agent memory state
 */
export interface AgentMemory {
    agentId: string;
    data: Map<string, unknown>;
    size: number;
    maxSize: number;
    lastAccessed: number;
    hits: number;
    misses: number;
}
/**
 * Agent health status
 */
export interface AgentHealth {
    agentId: string;
    status: AgentStatus;
    uptime: number;
    lastHeartbeat: number;
    metrics: AgentMetrics;
    errors: AgentError[];
    warnings: string[];
}
/**
 * Agent telemetry data
 */
export interface AgentTelemetry {
    spans: TelemetrySpan[];
    metrics: AgentMetrics;
    logs: LogEntry[];
    traces: string[];
}
/**
 * Telemetry span for distributed tracing
 */
export interface TelemetrySpan {
    traceId: string;
    spanId: string;
    parentSpanId?: string;
    operationName: string;
    startTime: number;
    endTime?: number;
    duration?: number;
    tags: Record<string, unknown>;
    logs: LogEntry[];
    status: 'IN_PROGRESS' | 'SUCCESS' | 'ERROR';
}
/**
 * Log entry for telemetry
 */
export interface LogEntry {
    level: LogLevel;
    message: string;
    timestamp: number;
    context?: Record<string, unknown>;
    error?: Error;
}
/**
 * Custom agent plugin interface for user extensions
 */
export interface IAgentPlugin {
    name: string;
    version: string;
    description?: string;
    author?: string;
    license?: string;
    agent: new (config?: AgentConfig) => IAgent;
    config?: AgentConfig;
    dependencies?: string[];
    capabilities?: AgentCapability[];
}
/**
 * Core agent interface that all agents must implement
 */
export interface IAgent extends EventEmitter {
    id: string;
    name: string;
    role: AgentRole;
    status: AgentStatus;
    config: AgentConfig;
    context: AgentContext;
    memory: AgentMemory;
    telemetry: AgentTelemetry;
    initialize(context: AgentContext): Promise<void>;
    start(): Promise<void>;
    pause(): Promise<void>;
    resume(): Promise<void>;
    shutdown(): Promise<void>;
    canHandle(task: AgentTask): boolean;
    plan(task: AgentTask): Promise<AgentTask[]>;
    execute(task: AgentTask): Promise<AgentResult>;
    validate(result: AgentResult): Promise<boolean>;
    send(message: AgentMessage): Promise<void>;
    receive(message: AgentMessage): Promise<void>;
    broadcast(event: string, data: unknown): void;
    getHealth(): AgentHealth;
    getMetrics(): AgentMetrics;
    getTelemetry(): AgentTelemetry;
    saveMemory(key: string, value: unknown): void;
    getMemory(key: string): unknown;
    clearMemory(): void;
}
/**
 * Agent registry interface for discovery and management
 */
export interface IAgentRegistry {
    register(agent: IAgent): Promise<void>;
    unregister(agentId: string): Promise<void>;
    get(agentId: string): IAgent | undefined;
    getByRole(role: AgentRole): IAgent[];
    getAll(): IAgent[];
    exists(agentId: string): boolean;
    clear(): void;
}
/**
 * Communication channel interface
 */
export interface ICommunicationChannel {
    send(message: AgentMessage): Promise<void>;
    broadcast(message: AgentMessage): Promise<void>;
    subscribe(agentId: string, handler: (message: AgentMessage) => void): void;
    unsubscribe(agentId: string): void;
}
/**
 * Task queue interface
 */
export interface ITaskQueue {
    enqueue(task: AgentTask): Promise<void>;
    dequeue(agentId?: string): Promise<AgentTask | undefined>;
    peek(agentId?: string): Promise<AgentTask | undefined>;
    size(): number;
    clear(): void;
}
/**
 * Circuit breaker state
 */
export declare enum CircuitBreakerState {
    CLOSED = "CLOSED",
    OPEN = "OPEN",
    HALF_OPEN = "HALF_OPEN"
}
/**
 * Circuit breaker configuration
 */
export interface CircuitBreakerConfig {
    threshold: number;
    timeout: number;
    resetTimeout: number;
    monitoringPeriod: number;
}
/**
 * Agent event types
 */
export declare enum AgentEventType {
    INITIALIZED = "agent:initialized",
    STARTED = "agent:started",
    PAUSED = "agent:paused",
    RESUMED = "agent:resumed",
    SHUTDOWN = "agent:shutdown",
    TASK_RECEIVED = "agent:task:received",
    TASK_STARTED = "agent:task:started",
    TASK_COMPLETED = "agent:task:completed",
    TASK_FAILED = "agent:task:failed",
    MESSAGE_SENT = "agent:message:sent",
    MESSAGE_RECEIVED = "agent:message:received",
    ERROR = "agent:error",
    HEALTH_CHECK = "agent:health:check",
    MEMORY_WARNING = "agent:memory:warning",
    PERFORMANCE_WARNING = "agent:performance:warning"
}
/**
 * Resource limits for agents
 */
export interface ResourceLimits {
    maxMemory: number;
    maxCpu: number;
    maxTasks: number;
    maxConnections: number;
    maxQueueSize: number;
}
/**
 * Performance SLA configuration
 */
export interface PerformanceSLA {
    maxResponseTime: number;
    minThroughput: number;
    maxErrorRate: number;
    maxRetryRate: number;
}
export type AgentLifecycleHook = (agent: IAgent) => Promise<void>;
export type TaskHandler = (task: AgentTask) => Promise<AgentResult>;
export type MessageHandler = (message: AgentMessage) => Promise<void>;
export type ErrorHandler = (error: AgentError) => void;
//# sourceMappingURL=index.d.ts.map