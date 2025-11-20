"use strict";
/**
 * @fileoverview Base Agent implementation for the FORGE Framework
 * @module @forge/agent-core/base
 * @version 1.0.0
 * @license MIT
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.CustomAgent = exports.BaseAgent = void 0;
const events_1 = require("events");
const uuid_1 = require("uuid");
const types_1 = require("../types");
const memory_manager_1 = require("../memory/memory-manager");
const telemetry_collector_1 = require("../telemetry/telemetry-collector");
const circuit_breaker_1 = require("../utils/circuit-breaker");
const retry_handler_1 = require("../utils/retry-handler");
const performance_monitor_1 = require("../utils/performance-monitor");
const errors_1 = require("../errors");
/**
 * Abstract base class for all agents in the FORGE Framework
 * Provides core functionality that all agents inherit
 */
class BaseAgent extends events_1.EventEmitter {
    id;
    name;
    role;
    status;
    config;
    context;
    memory;
    telemetry;
    memoryManager;
    telemetryCollector;
    circuitBreaker;
    retryHandler;
    performanceMonitor;
    startTime;
    lastHeartbeat;
    metrics;
    errors = [];
    warnings = [];
    healthCheckInterval;
    messageHandlers;
    isShuttingDown = false;
    /**
     * Creates a new BaseAgent instance
     * @param config Agent configuration
     */
    constructor(config) {
        super();
        this.id = (0, uuid_1.v4)();
        this.name = config.name;
        this.role = config.role;
        this.status = types_1.AgentStatus.INITIALIZING;
        this.config = this.validateConfig(config);
        // Initialize context
        this.context = {
            agentId: this.id,
            role: this.role,
            sessionId: (0, uuid_1.v4)(),
            correlationId: (0, uuid_1.v4)(),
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
        this.memoryManager = new memory_manager_1.MemoryManager(this.memory);
        this.telemetryCollector = new telemetry_collector_1.TelemetryCollector(this.telemetry);
        this.performanceMonitor = new performance_monitor_1.PerformanceMonitor();
        // Initialize circuit breaker
        const cbConfig = {
            threshold: 5,
            timeout: 30000,
            resetTimeout: 60000,
            monitoringPeriod: 60000,
        };
        this.circuitBreaker = new circuit_breaker_1.CircuitBreaker(cbConfig);
        // Initialize retry handler
        this.retryHandler = new retry_handler_1.RetryHandler(config.retryPolicy || this.getDefaultRetryPolicy());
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
        this.emit(types_1.AgentEventType.INITIALIZED, { agentId: this.id, role: this.role });
    }
    /**
     * Validates agent configuration
     */
    validateConfig(config) {
        if (!config.name || config.name.trim().length === 0) {
            throw new errors_1.ValidationError('Agent name is required');
        }
        if (!config.role) {
            throw new errors_1.ValidationError('Agent role is required');
        }
        if (!config.version || !/^\d+\.\d+\.\d+$/.test(config.version)) {
            throw new errors_1.ValidationError('Valid semantic version is required (e.g., 1.0.0)');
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
    getDefaultRetryPolicy() {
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
    createEmptyLatencyMetrics() {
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
    setupErrorHandling() {
        this.on('error', (error) => {
            this.handleError(error);
        });
        process.on('unhandledRejection', (reason) => {
            this.handleError(new Error(`Unhandled rejection: ${reason}`));
        });
    }
    /**
     * Handles errors
     */
    handleError(error) {
        const agentError = {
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
        this.emit(types_1.AgentEventType.ERROR, agentError);
    }
    /**
     * Starts health monitoring
     */
    startHealthMonitoring(interval) {
        this.healthCheckInterval = setInterval(() => {
            const health = this.getHealth();
            this.emit(types_1.AgentEventType.HEALTH_CHECK, health);
            // Check memory usage
            if (this.memory.size > this.memory.maxSize * 0.9) {
                this.emit(types_1.AgentEventType.MEMORY_WARNING, {
                    used: this.memory.size,
                    max: this.memory.maxSize,
                });
            }
            // Check performance
            if (this.metrics.latency.p99 > 1000) {
                this.emit(types_1.AgentEventType.PERFORMANCE_WARNING, {
                    p99Latency: this.metrics.latency.p99,
                });
            }
            this.lastHeartbeat = Date.now();
        }, interval);
    }
    /**
     * Initialize the agent
     */
    async initialize(context) {
        try {
            this.status = types_1.AgentStatus.INITIALIZING;
            this.context = { ...this.context, ...context };
            // Call abstract initialization
            await this.onInitialize(context);
            this.status = types_1.AgentStatus.READY;
            this.emit(types_1.AgentEventType.INITIALIZED, { agentId: this.id });
        }
        catch (error) {
            this.status = types_1.AgentStatus.ERROR;
            throw new errors_1.AgentInitializationError(`Failed to initialize agent ${this.name}: ${error}`);
        }
    }
    /**
     * Start the agent
     */
    async start() {
        if (this.status !== types_1.AgentStatus.READY) {
            throw new Error(`Cannot start agent in status: ${this.status}`);
        }
        this.status = types_1.AgentStatus.READY;
        await this.onStart();
        this.emit(types_1.AgentEventType.STARTED, { agentId: this.id });
    }
    /**
     * Pause the agent
     */
    async pause() {
        if (this.status !== types_1.AgentStatus.READY && this.status !== types_1.AgentStatus.BUSY) {
            throw new Error(`Cannot pause agent in status: ${this.status}`);
        }
        this.status = types_1.AgentStatus.PAUSED;
        await this.onPause();
        this.emit(types_1.AgentEventType.PAUSED, { agentId: this.id });
    }
    /**
     * Resume the agent
     */
    async resume() {
        if (this.status !== types_1.AgentStatus.PAUSED) {
            throw new Error(`Cannot resume agent in status: ${this.status}`);
        }
        this.status = types_1.AgentStatus.READY;
        await this.onResume();
        this.emit(types_1.AgentEventType.RESUMED, { agentId: this.id });
    }
    /**
     * Shutdown the agent
     */
    async shutdown() {
        if (this.isShuttingDown) {
            return;
        }
        this.isShuttingDown = true;
        this.status = types_1.AgentStatus.SHUTTING_DOWN;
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
        this.status = types_1.AgentStatus.TERMINATED;
        this.emit(types_1.AgentEventType.SHUTDOWN, { agentId: this.id });
    }
    /**
     * Check if agent can handle a task
     */
    canHandle(task) {
        if (this.status !== types_1.AgentStatus.READY) {
            return false;
        }
        return this.onCanHandle(task);
    }
    /**
     * Plan task execution
     */
    async plan(task) {
        const span = this.telemetryCollector.startSpan('plan', {
            taskId: task.id,
            taskType: task.type,
        });
        try {
            const subtasks = await this.onPlan(task);
            span.status = 'SUCCESS';
            return subtasks;
        }
        catch (error) {
            span.status = 'ERROR';
            throw error;
        }
        finally {
            this.telemetryCollector.endSpan(span);
        }
    }
    /**
     * Execute a task
     */
    async execute(task) {
        this.status = types_1.AgentStatus.BUSY;
        this.emit(types_1.AgentEventType.TASK_RECEIVED, task);
        const startTime = Date.now();
        const span = this.telemetryCollector.startSpan('execute', {
            taskId: task.id,
            taskType: task.type,
        });
        try {
            // Update task start time
            task.startedAt = startTime;
            this.emit(types_1.AgentEventType.TASK_STARTED, task);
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
            const finalResult = {
                ...result,
                duration,
                metrics: this.getMetrics(),
            };
            span.status = 'SUCCESS';
            this.emit(types_1.AgentEventType.TASK_COMPLETED, finalResult);
            return finalResult;
        }
        catch (error) {
            task.completedAt = Date.now();
            const duration = task.completedAt - startTime;
            this.metrics.taskCount++;
            this.metrics.errorCount++;
            const agentError = {
                code: 'EXECUTION_ERROR',
                message: error instanceof Error ? error.message : String(error),
                details: error,
                stack: error instanceof Error ? error.stack : undefined,
                timestamp: Date.now(),
                agentId: this.id,
                taskId: task.id,
                retryable: this.retryHandler.isRetryable(error),
            };
            const result = {
                taskId: task.id,
                success: false,
                error: agentError,
                duration,
                metrics: this.getMetrics(),
            };
            span.status = 'ERROR';
            this.emit(types_1.AgentEventType.TASK_FAILED, result);
            throw error;
        }
        finally {
            this.status = types_1.AgentStatus.READY;
            this.telemetryCollector.endSpan(span);
        }
    }
    /**
     * Validate a result
     */
    async validate(result) {
        return await this.onValidate(result);
    }
    /**
     * Send a message to another agent
     */
    async send(message) {
        this.emit(types_1.AgentEventType.MESSAGE_SENT, message);
        await this.onSend(message);
    }
    /**
     * Receive a message from another agent
     */
    async receive(message) {
        this.emit(types_1.AgentEventType.MESSAGE_RECEIVED, message);
        // Check if we have a handler for this message type
        const handler = this.messageHandlers.get(message.type);
        if (handler) {
            await handler(message);
        }
        else {
            await this.onReceive(message);
        }
    }
    /**
     * Broadcast an event
     */
    broadcast(event, data) {
        this.emit(event, data);
    }
    /**
     * Get agent health status
     */
    getHealth() {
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
    getMetrics() {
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
    getTelemetry() {
        return this.telemetryCollector.getTelemetry();
    }
    /**
     * Save data to memory
     */
    saveMemory(key, value) {
        this.memoryManager.set(key, value);
    }
    /**
     * Get data from memory
     */
    getMemory(key) {
        return this.memoryManager.get(key);
    }
    /**
     * Clear memory
     */
    clearMemory() {
        this.memoryManager.clear();
    }
    /**
     * Register a message handler
     */
    registerMessageHandler(messageType, handler) {
        this.messageHandlers.set(messageType, handler);
    }
    /**
     * Log a message
     */
    log(level, message, context) {
        this.telemetryCollector.log(level, message, context);
    }
}
exports.BaseAgent = BaseAgent;
/**
 * Custom agent base class for user-defined agents
 * Provides a simpler API for creating custom agents
 */
class CustomAgent extends BaseAgent {
    constructor(config) {
        const fullConfig = {
            name: config.name || 'CustomAgent',
            role: types_1.AgentRole.CUSTOM,
            version: config.version || '1.0.0',
            ...config,
        };
        super(fullConfig);
    }
    /**
     * Simplified initialization for custom agents
     */
    async onInitialize(context) {
        // Allow custom agents to optionally override
        if (this.customInitialize) {
            await this.customInitialize(context);
        }
    }
    /**
     * Default implementations for lifecycle methods
     */
    async onStart() {
        this.log(types_1.LogLevel.INFO, `Custom agent ${this.name} started`);
    }
    async onPause() {
        this.log(types_1.LogLevel.INFO, `Custom agent ${this.name} paused`);
    }
    async onResume() {
        this.log(types_1.LogLevel.INFO, `Custom agent ${this.name} resumed`);
    }
    async onShutdown() {
        this.log(types_1.LogLevel.INFO, `Custom agent ${this.name} shut down`);
    }
    /**
     * Default message handling
     */
    async onSend(message) {
        this.log(types_1.LogLevel.DEBUG, `Sending message`, { messageId: message.id });
    }
    async onReceive(message) {
        this.log(types_1.LogLevel.DEBUG, `Received message`, { messageId: message.id });
    }
}
exports.CustomAgent = CustomAgent;
//# sourceMappingURL=base-agent.js.map