/**
 * @fileoverview Base Agent implementation for the FORGE Framework
 * @module @forge/agent-core/base
 * @version 1.0.0
 * @license MIT
 */

import { EventEmitter } from 'events';
import { v4 as uuidv4 } from 'uuid';
import {
  IAgent,
  AgentConfig,
  AgentContext,
  AgentError,
  AgentHealth,
  AgentMemory,
  AgentMessage,
  AgentMetrics,
  AgentResult,
  AgentRole,
  AgentStatus,
  AgentTask,
  AgentTelemetry,
  AgentEventType,
  CircuitBreakerState,
  CircuitBreakerConfig,
  LatencyMetrics,
  LogEntry,
  LogLevel,
  MessageType,
  Priority,
  TelemetrySpan,
  RetryPolicy,
} from '../types';
import { MemoryManager } from '../memory/memory-manager';
import { TelemetryCollector } from '../telemetry/telemetry-collector';
import { CircuitBreaker } from '../utils/circuit-breaker';
import { RetryHandler } from '../utils/retry-handler';
import { PerformanceMonitor } from '../utils/performance-monitor';
import { ValidationError, AgentInitializationError } from '../errors';

/**
 * Abstract base class for all agents in the FORGE Framework
 * Provides core functionality that all agents inherit
 */
export abstract class BaseAgent extends EventEmitter implements IAgent {
  public readonly id: string;
  public readonly name: string;
  public readonly role: AgentRole;
  public status: AgentStatus;
  public readonly config: AgentConfig;
  public context: AgentContext;
  public readonly memory: AgentMemory;
  public readonly telemetry: AgentTelemetry;

  protected readonly memoryManager: MemoryManager;
  protected readonly telemetryCollector: TelemetryCollector;
  protected readonly circuitBreaker: CircuitBreaker;
  protected readonly retryHandler: RetryHandler;
  protected readonly performanceMonitor: PerformanceMonitor;
  
  private readonly startTime: number;
  private lastHeartbeat: number;
  private readonly metrics: AgentMetrics;
  private readonly errors: AgentError[] = [];
  private readonly warnings: string[] = [];
  private healthCheckInterval?: NodeJS.Timeout;
  private readonly messageHandlers: Map<string, (message: AgentMessage) => Promise<void>>;
  private isShuttingDown: boolean = false;

  /**
   * Creates a new BaseAgent instance
   * @param config Agent configuration
   */
  constructor(config: AgentConfig) {
    super();
    
    this.id = uuidv4();
    this.name = config.name;
    this.role = config.role;
    this.status = AgentStatus.INITIALIZING;
    this.config = this.validateConfig(config);
    
    // Initialize context
    this.context = {
      agentId: this.id,
      role: this.role,
      sessionId: uuidv4(),
      correlationId: uuidv4(),
      environment: process.env.NODE_ENV || 'development',
      config: this.config,
      metadata: {},
      startTime: Date.now(),
    };

    // Initialize metrics
    this.metrics = {
      executionTime: 0,
      memoryUsed: 0,
      cpuUsage: 0,
      taskCount: 0,
      successCount: 0,
      errorCount: 0,
      retryCount: 0,
      throughput: 0,
      latency: this.createEmptyLatencyMetrics(),
    };

    // Initialize memory
    this.memory = {
      agentId: this.id,
      data: new Map(),
      size: 0,
      maxSize: config.memoryLimit || 100 * 1024 * 1024, // 100MB default
      lastAccessed: Date.now(),
      hits: 0,
      misses: 0,
    };

    // Initialize telemetry
    this.telemetry = {
      spans: [],
      metrics: this.metrics,
      logs: [],
      traces: [],
    };

    // Initialize core components
    this.memoryManager = new MemoryManager(this.memory);
    this.telemetryCollector = new TelemetryCollector(this.telemetry);
    this.performanceMonitor = new PerformanceMonitor();
    
    // Initialize circuit breaker
    const cbConfig: CircuitBreakerConfig = {
      threshold: 5,
      timeout: 30000,
      resetTimeout: 60000,
      monitoringPeriod: 60000,
    };
    this.circuitBreaker = new CircuitBreaker(cbConfig);

    // Initialize retry handler
    this.retryHandler = new RetryHandler(
      config.retryPolicy || this.getDefaultRetryPolicy()
    );

    this.messageHandlers = new Map();
    this.startTime = Date.now();
    this.lastHeartbeat = Date.now();

    // Set up error handling
    this.setupErrorHandling();
    
    // Set up health monitoring
    if (config.healthCheckInterval) {
      this.startHealthMonitoring(config.healthCheckInterval);
    }

    // Emit initialization event
    this.emit(AgentEventType.INITIALIZED, { agentId: this.id, role: this.role });
  }

  /**
   * Validates agent configuration
   */
  private validateConfig(config: AgentConfig): AgentConfig {
    if (!config.name || config.name.trim().length === 0) {
      throw new ValidationError('Agent name is required');
    }

    if (!config.role) {
      throw new ValidationError('Agent role is required');
    }

    if (!config.version || !/^\d+\.\d+\.\d+$/.test(config.version)) {
      throw new ValidationError('Valid semantic version is required (e.g., 1.0.0)');
    }

    // Apply defaults
    return {
      ...config,
      maxConcurrency: config.maxConcurrency || 10,
      timeout: config.timeout || 30000,
      memoryLimit: config.memoryLimit || 100 * 1024 * 1024,
      cpuLimit: config.cpuLimit || 1,
      telemetryEnabled: config.telemetryEnabled !== false,
      healthCheckInterval: config.healthCheckInterval || 30000,
    };
  }

  /**
   * Gets default retry policy
   */
  private getDefaultRetryPolicy(): RetryPolicy {
    return {
      maxAttempts: 3,
      backoffMultiplier: 2,
      initialDelay: 1000,
      maxDelay: 30000,
      retryableErrors: ['TIMEOUT', 'NETWORK_ERROR', 'RATE_LIMIT'],
    };
  }

  /**
   * Creates empty latency metrics
   */
  private createEmptyLatencyMetrics(): LatencyMetrics {
    return {
      p50: 0,
      p90: 0,
      p95: 0,
      p99: 0,
      min: 0,
      max: 0,
      mean: 0,
    };
  }

  /**
   * Sets up error handling
   */
  private setupErrorHandling(): void {
    this.on('error', (error: Error) => {
      this.handleError(error);
    });

    process.on('unhandledRejection', (reason: unknown) => {
      this.handleError(new Error(`Unhandled rejection: ${reason}`));
    });
  }

  /**
   * Handles errors
   */
  private handleError(error: Error): void {
    const agentError: AgentError = {
      code: 'AGENT_ERROR',
      message: error.message,
      details: error,
      stack: error.stack,
      timestamp: Date.now(),
      agentId: this.id,
      retryable: false,
    };

    this.errors.push(agentError);
    this.metrics.errorCount++;
    this.telemetryCollector.logError(agentError);
    
    this.emit(AgentEventType.ERROR, agentError);
  }

  /**
   * Starts health monitoring
   */
  private startHealthMonitoring(interval: number): void {
    this.healthCheckInterval = setInterval(() => {
      const health = this.getHealth();
      this.emit(AgentEventType.HEALTH_CHECK, health);
      
      // Check memory usage
      if (this.memory.size > this.memory.maxSize * 0.9) {
        this.emit(AgentEventType.MEMORY_WARNING, {
          used: this.memory.size,
          max: this.memory.maxSize,
        });
      }

      // Check performance
      if (this.metrics.latency.p99 > 1000) {
        this.emit(AgentEventType.PERFORMANCE_WARNING, {
          p99Latency: this.metrics.latency.p99,
        });
      }

      this.lastHeartbeat = Date.now();
    }, interval);
  }

  /**
   * Initialize the agent
   */
  public async initialize(context: AgentContext): Promise<void> {
    try {
      this.status = AgentStatus.INITIALIZING;
      this.context = { ...this.context, ...context };
      
      // Call abstract initialization
      await this.onInitialize(context);
      
      this.status = AgentStatus.READY;
      this.emit(AgentEventType.INITIALIZED, { agentId: this.id });
    } catch (error) {
      this.status = AgentStatus.ERROR;
      throw new AgentInitializationError(
        `Failed to initialize agent ${this.name}: ${error}`
      );
    }
  }

  /**
   * Start the agent
   */
  public async start(): Promise<void> {
    if (this.status !== AgentStatus.READY) {
      throw new Error(`Cannot start agent in status: ${this.status}`);
    }

    this.status = AgentStatus.READY;
    await this.onStart();
    this.emit(AgentEventType.STARTED, { agentId: this.id });
  }

  /**
   * Pause the agent
   */
  public async pause(): Promise<void> {
    if (this.status !== AgentStatus.READY && this.status !== AgentStatus.BUSY) {
      throw new Error(`Cannot pause agent in status: ${this.status}`);
    }

    this.status = AgentStatus.PAUSED;
    await this.onPause();
    this.emit(AgentEventType.PAUSED, { agentId: this.id });
  }

  /**
   * Resume the agent
   */
  public async resume(): Promise<void> {
    if (this.status !== AgentStatus.PAUSED) {
      throw new Error(`Cannot resume agent in status: ${this.status}`);
    }

    this.status = AgentStatus.READY;
    await this.onResume();
    this.emit(AgentEventType.RESUMED, { agentId: this.id });
  }

  /**
   * Shutdown the agent
   */
  public async shutdown(): Promise<void> {
    if (this.isShuttingDown) {
      return;
    }

    this.isShuttingDown = true;
    this.status = AgentStatus.SHUTTING_DOWN;

    // Clear health check interval
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
    }

    // Call abstract shutdown
    await this.onShutdown();

    // Clear resources
    this.memoryManager.clear();
    this.messageHandlers.clear();
    this.removeAllListeners();

    this.status = AgentStatus.TERMINATED;
    this.emit(AgentEventType.SHUTDOWN, { agentId: this.id });
  }

  /**
   * Check if agent can handle a task
   */
  public canHandle(task: AgentTask): boolean {
    if (this.status !== AgentStatus.READY) {
      return false;
    }

    return this.onCanHandle(task);
  }

  /**
   * Plan task execution
   */
  public async plan(task: AgentTask): Promise<AgentTask[]> {
    const span = this.telemetryCollector.startSpan('plan', {
      taskId: task.id,
      taskType: task.type,
    });

    try {
      const subtasks = await this.onPlan(task);
      span.status = 'SUCCESS';
      return subtasks;
    } catch (error) {
      span.status = 'ERROR';
      throw error;
    } finally {
      this.telemetryCollector.endSpan(span);
    }
  }

  /**
   * Execute a task
   */
  public async execute(task: AgentTask): Promise<AgentResult> {
    this.status = AgentStatus.BUSY;
    this.emit(AgentEventType.TASK_RECEIVED, task);

    const startTime = Date.now();
    const span = this.telemetryCollector.startSpan('execute', {
      taskId: task.id,
      taskType: task.type,
    });

    try {
      // Update task start time
      task.startedAt = startTime;
      this.emit(AgentEventType.TASK_STARTED, task);

      // Execute with circuit breaker and retry logic
      const result = await this.circuitBreaker.execute(async () => {
        return await this.retryHandler.execute(async () => {
          return await this.onExecute(task);
        });
      });

      // Update metrics
      task.completedAt = Date.now();
      const duration = task.completedAt - startTime;
      
      this.metrics.taskCount++;
      this.metrics.successCount++;
      this.metrics.executionTime += duration;
      this.performanceMonitor.recordLatency(duration);

      const finalResult: AgentResult = {
        ...result,
        duration,
        metrics: this.getMetrics(),
      };

      span.status = 'SUCCESS';
      this.emit(AgentEventType.TASK_COMPLETED, finalResult);
      
      return finalResult;
    } catch (error) {
      task.completedAt = Date.now();
      const duration = task.completedAt - startTime;
      
      this.metrics.taskCount++;
      this.metrics.errorCount++;

      const agentError: AgentError = {
        code: 'EXECUTION_ERROR',
        message: error instanceof Error ? error.message : String(error),
        details: error,
        stack: error instanceof Error ? error.stack : undefined,
        timestamp: Date.now(),
        agentId: this.id,
        taskId: task.id,
        retryable: this.retryHandler.isRetryable(error),
      };

      const result: AgentResult = {
        taskId: task.id,
        success: false,
        error: agentError,
        duration,
        metrics: this.getMetrics(),
      };

      span.status = 'ERROR';
      this.emit(AgentEventType.TASK_FAILED, result);
      
      throw error;
    } finally {
      this.status = AgentStatus.READY;
      this.telemetryCollector.endSpan(span);
    }
  }

  /**
   * Validate a result
   */
  public async validate(result: AgentResult): Promise<boolean> {
    return await this.onValidate(result);
  }

  /**
   * Send a message to another agent
   */
  public async send(message: AgentMessage): Promise<void> {
    this.emit(AgentEventType.MESSAGE_SENT, message);
    await this.onSend(message);
  }

  /**
   * Receive a message from another agent
   */
  public async receive(message: AgentMessage): Promise<void> {
    this.emit(AgentEventType.MESSAGE_RECEIVED, message);
    
    // Check if we have a handler for this message type
    const handler = this.messageHandlers.get(message.type);
    if (handler) {
      await handler(message);
    } else {
      await this.onReceive(message);
    }
  }

  /**
   * Broadcast an event
   */
  public broadcast(event: string, data: unknown): void {
    this.emit(event, data);
  }

  /**
   * Get agent health status
   */
  public getHealth(): AgentHealth {
    return {
      agentId: this.id,
      status: this.status,
      uptime: Date.now() - this.startTime,
      lastHeartbeat: this.lastHeartbeat,
      metrics: this.getMetrics(),
      errors: [...this.errors],
      warnings: [...this.warnings],
    };
  }

  /**
   * Get agent metrics
   */
  public getMetrics(): AgentMetrics {
    const memoryUsage = process.memoryUsage();
    const cpuUsage = process.cpuUsage();

    return {
      ...this.metrics,
      memoryUsed: memoryUsage.heapUsed,
      cpuUsage: (cpuUsage.user + cpuUsage.system) / 1000000, // Convert to seconds
      throughput: this.metrics.taskCount / ((Date.now() - this.startTime) / 1000),
      latency: this.performanceMonitor.getLatencyMetrics(),
    };
  }

  /**
   * Get telemetry data
   */
  public getTelemetry(): AgentTelemetry {
    return this.telemetryCollector.getTelemetry();
  }

  /**
   * Save data to memory
   */
  public saveMemory(key: string, value: unknown): void {
    this.memoryManager.set(key, value);
  }

  /**
   * Get data from memory
   */
  public getMemory(key: string): unknown {
    return this.memoryManager.get(key);
  }

  /**
   * Clear memory
   */
  public clearMemory(): void {
    this.memoryManager.clear();
  }

  /**
   * Register a message handler
   */
  protected registerMessageHandler(
    messageType: string,
    handler: (message: AgentMessage) => Promise<void>
  ): void {
    this.messageHandlers.set(messageType, handler);
  }

  /**
   * Log a message
   */
  protected log(level: LogLevel, message: string, context?: Record<string, unknown>): void {
    this.telemetryCollector.log(level, message, context);
  }

  // Abstract methods that must be implemented by concrete agents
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
export abstract class CustomAgent extends BaseAgent {
  constructor(config: Partial<AgentConfig>) {
    const fullConfig: AgentConfig = {
      name: config.name || 'CustomAgent',
      role: AgentRole.CUSTOM,
      version: config.version || '1.0.0',
      ...config,
    };

    super(fullConfig);
  }

  /**
   * Simplified initialization for custom agents
   */
  protected async onInitialize(context: AgentContext): Promise<void> {
    // Allow custom agents to optionally override
    if (this.customInitialize) {
      await this.customInitialize(context);
    }
  }

  /**
   * Optional custom initialization hook
   */
  protected customInitialize?(context: AgentContext): Promise<void>;

  /**
   * Default implementations for lifecycle methods
   */
  protected async onStart(): Promise<void> {
    this.log(LogLevel.INFO, `Custom agent ${this.name} started`);
  }

  protected async onPause(): Promise<void> {
    this.log(LogLevel.INFO, `Custom agent ${this.name} paused`);
  }

  protected async onResume(): Promise<void> {
    this.log(LogLevel.INFO, `Custom agent ${this.name} resumed`);
  }

  protected async onShutdown(): Promise<void> {
    this.log(LogLevel.INFO, `Custom agent ${this.name} shut down`);
  }

  /**
   * Default message handling
   */
  protected async onSend(message: AgentMessage): Promise<void> {
    this.log(LogLevel.DEBUG, `Sending message`, { messageId: message.id });
  }

  protected async onReceive(message: AgentMessage): Promise<void> {
    this.log(LogLevel.DEBUG, `Received message`, { messageId: message.id });
  }
}
