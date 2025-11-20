/**
 * @fileoverview Base Agent implementation for the FORGE Framework
 * @module @forge/agent-core/base
 * @version 1.0.0
 * @license MIT
 */
import { EventEmitter } from 'events';
import { IAgent, AgentConfig, AgentContext, AgentHealth, AgentMemory, AgentMessage, AgentMetrics, AgentResult, AgentRole, AgentStatus, AgentTask, AgentTelemetry, LogLevel } from '../types';
import { MemoryManager } from '../memory/memory-manager';
import { TelemetryCollector } from '../telemetry/telemetry-collector';
import { CircuitBreaker } from '../utils/circuit-breaker';
import { RetryHandler } from '../utils/retry-handler';
import { PerformanceMonitor } from '../utils/performance-monitor';
/**
 * Abstract base class for all agents in the FORGE Framework
 * Provides core functionality that all agents inherit
 */
export declare abstract class BaseAgent extends EventEmitter implements IAgent {
    readonly id: string;
    readonly name: string;
    readonly role: AgentRole;
    status: AgentStatus;
    readonly config: AgentConfig;
    context: AgentContext;
    readonly memory: AgentMemory;
    readonly telemetry: AgentTelemetry;
    protected readonly memoryManager: MemoryManager;
    protected readonly telemetryCollector: TelemetryCollector;
    protected readonly circuitBreaker: CircuitBreaker;
    protected readonly retryHandler: RetryHandler;
    protected readonly performanceMonitor: PerformanceMonitor;
    private readonly startTime;
    private lastHeartbeat;
    private readonly metrics;
    private readonly errors;
    private readonly warnings;
    private healthCheckInterval?;
    private readonly messageHandlers;
    private isShuttingDown;
    /**
     * Creates a new BaseAgent instance
     * @param config Agent configuration
     */
    constructor(config: AgentConfig);
    /**
     * Validates agent configuration
     */
    private validateConfig;
    /**
     * Gets default retry policy
     */
    private getDefaultRetryPolicy;
    /**
     * Creates empty latency metrics
     */
    private createEmptyLatencyMetrics;
    /**
     * Sets up error handling
     */
    private setupErrorHandling;
    /**
     * Handles errors
     */
    private handleError;
    /**
     * Starts health monitoring
     */
    private startHealthMonitoring;
    /**
     * Initialize the agent
     */
    initialize(context: AgentContext): Promise<void>;
    /**
     * Start the agent
     */
    start(): Promise<void>;
    /**
     * Pause the agent
     */
    pause(): Promise<void>;
    /**
     * Resume the agent
     */
    resume(): Promise<void>;
    /**
     * Shutdown the agent
     */
    shutdown(): Promise<void>;
    /**
     * Check if agent can handle a task
     */
    canHandle(task: AgentTask): boolean;
    /**
     * Plan task execution
     */
    plan(task: AgentTask): Promise<AgentTask[]>;
    /**
     * Execute a task
     */
    execute(task: AgentTask): Promise<AgentResult>;
    /**
     * Validate a result
     */
    validate(result: AgentResult): Promise<boolean>;
    /**
     * Send a message to another agent
     */
    send(message: AgentMessage): Promise<void>;
    /**
     * Receive a message from another agent
     */
    receive(message: AgentMessage): Promise<void>;
    /**
     * Broadcast an event
     */
    broadcast(event: string, data: unknown): void;
    /**
     * Get agent health status
     */
    getHealth(): AgentHealth;
    /**
     * Get agent metrics
     */
    getMetrics(): AgentMetrics;
    /**
     * Get telemetry data
     */
    getTelemetry(): AgentTelemetry;
    /**
     * Save data to memory
     */
    saveMemory(key: string, value: unknown): void;
    /**
     * Get data from memory
     */
    getMemory(key: string): unknown;
    /**
     * Clear memory
     */
    clearMemory(): void;
    /**
     * Register a message handler
     */
    protected registerMessageHandler(messageType: string, handler: (message: AgentMessage) => Promise<void>): void;
    /**
     * Log a message
     */
    protected log(level: LogLevel, message: string, context?: Record<string, unknown>): void;
    protected abstract onInitialize(context: AgentContext): Promise<void>;
    protected abstract onStart(): Promise<void>;
    protected abstract onPause(): Promise<void>;
    protected abstract onResume(): Promise<void>;
    protected abstract onShutdown(): Promise<void>;
    protected abstract onCanHandle(task: AgentTask): boolean;
    protected abstract onPlan(task: AgentTask): Promise<AgentTask[]>;
    protected abstract onExecute(task: AgentTask): Promise<AgentResult>;
    protected abstract onValidate(result: AgentResult): Promise<boolean>;
    protected abstract onSend(message: AgentMessage): Promise<void>;
    protected abstract onReceive(message: AgentMessage): Promise<void>;
}
/**
 * Custom agent base class for user-defined agents
 * Provides a simpler API for creating custom agents
 */
export declare abstract class CustomAgent extends BaseAgent {
    constructor(config: Partial<AgentConfig>);
    /**
     * Simplified initialization for custom agents
     */
    protected onInitialize(context: AgentContext): Promise<void>;
    /**
     * Optional custom initialization hook
     */
    protected customInitialize?(context: AgentContext): Promise<void>;
    /**
     * Default implementations for lifecycle methods
     */
    protected onStart(): Promise<void>;
    protected onPause(): Promise<void>;
    protected onResume(): Promise<void>;
    protected onShutdown(): Promise<void>;
    /**
     * Default message handling
     */
    protected onSend(message: AgentMessage): Promise<void>;
    protected onReceive(message: AgentMessage): Promise<void>;
}
//# sourceMappingURL=base-agent.d.ts.map