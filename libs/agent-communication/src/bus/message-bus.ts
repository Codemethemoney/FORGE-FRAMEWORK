/**
 * @fileoverview Core Message Bus implementation for agent communication
 * @module @forge/agent-communication/bus
 * @version 1.0.0
 */

import { EventEmitter } from 'eventemitter3';
import { nanoid } from 'nanoid';
import {
  AgentMessage,
  AgentType,
  MessageType,
  Priority,
  CommunicationEvent,
  MessageBusConfig,
  CommunicationMetrics,
  HealthCheckResult,
  MessageHandler,
  MessageFilter,
  Subscription,
  SubscriptionOptions,
  MessageStatus,
  DeliveryGuarantee,
  Context
} from '../types';
import { MessageQueue } from '../queue/message-queue';
import { MessageRouter } from '../router/message-router';
import { Transport } from '../transport/base';
import { InMemoryTransport } from '../transport/in-memory';
import { MessageSerializer } from '../serialization/message-serializer';
import { CircuitBreaker } from '../resilience/circuit-breaker';
import { MetricsCollector } from '../monitoring/metrics-collector';

/**
 * Core Message Bus for inter-agent communication
 */
export class MessageBus extends EventEmitter {
  private readonly config: MessageBusConfig;
  private readonly queue: MessageQueue;
  private readonly router: MessageRouter;
  private readonly transport: Transport;
  private readonly serializer: MessageSerializer;
  private readonly circuitBreaker: CircuitBreaker;
  private readonly metrics: MetricsCollector;
  private readonly subscriptions: Map<string, Subscription>;
  private readonly handlers: Map<string, Set<MessageHandler>>;
  private readonly messageStore: Map<string, AgentMessage>;
  private readonly pendingResponses: Map<string, {
    resolve: (value: any) => void;
    reject: (error: Error) => void;
    timeout: NodeJS.Timeout;
  }>;
  
  private isRunning: boolean = false;
  private processingInterval?: NodeJS.Timer;

  constructor(config: MessageBusConfig) {
    super();
    this.config = this.validateConfig(config);
    
    // Initialize components
    this.queue = new MessageQueue({
      maxSize: config.queue?.maxSize ?? 10000,
      strategy: config.queue?.strategy ?? 'priority',
      persistent: config.queue?.persistent ?? false
    });
    
    this.router = new MessageRouter(config.router ?? {
      strategy: 'round-robin'
    });
    
    // Initialize transport based on config
    this.transport = this.createTransport(config.transport);
    
    this.serializer = new MessageSerializer({
      format: config.transport.serialization ?? 'json',
      compression: config.transport.compression
    });
    
    this.circuitBreaker = new CircuitBreaker({
      threshold: config.router?.circuitBreaker?.threshold ?? 5,
      timeout: config.router?.circuitBreaker?.timeout ?? 60000,
      resetTimeout: config.router?.circuitBreaker?.resetTimeout ?? 30000
    });
    
    this.metrics = new MetricsCollector({
      enabled: config.monitoring?.enabled ?? true,
      interval: config.monitoring?.metricsInterval ?? 5000
    });
    
    this.subscriptions = new Map();
    this.handlers = new Map();
    this.messageStore = new Map();
    this.pendingResponses = new Map();
    
    this.setupEventHandlers();
  }

  /**
   * Validate configuration
   */
  private validateConfig(config: MessageBusConfig): MessageBusConfig {
    if (!config.transport) {
      throw new Error('Transport configuration is required');
    }
    
    return {
      ...config,
      queue: {
        maxSize: 10000,
        strategy: 'priority',
        persistent: false,
        ...config.queue
      },
      router: {
        strategy: 'round-robin',
        ...config.router
      },
      monitoring: {
        enabled: true,
        metricsInterval: 5000,
        tracingEnabled: false,
        ...config.monitoring
      }
    };
  }

  /**
   * Create transport based on configuration
   */
  private createTransport(config: any): Transport {
    // For now, use in-memory transport
    // In production, this would create appropriate transport based on config.type
    return new InMemoryTransport();
  }

  /**
   * Setup internal event handlers
   */
  private setupEventHandlers(): void {
    // Transport events
    this.transport.on('message', (message: AgentMessage) => {
      this.handleIncomingMessage(message);
    });
    
    this.transport.on('error', (error: Error) => {
      this.handleTransportError(error);
    });
    
    // Queue events
    this.queue.on('full', () => {
      this.emit(CommunicationEvent.QUEUE_FULL);
    });
    
    // Circuit breaker events
    this.circuitBreaker.on('open', () => {
      this.emit(CommunicationEvent.CIRCUIT_BREAKER_OPEN);
    });
    
    this.circuitBreaker.on('close', () => {
      this.emit(CommunicationEvent.CIRCUIT_BREAKER_CLOSE);
    });
  }

  /**
   * Start the message bus
   */
  public async start(): Promise<void> {
    if (this.isRunning) {
      return;
    }
    
    // Start transport
    await this.transport.connect();
    
    // Start metrics collection
    if (this.config.monitoring?.enabled) {
      this.metrics.start();
    }
    
    // Start message processing
    this.startProcessing();
    
    this.isRunning = true;
    this.emit(CommunicationEvent.CONNECTION_OPENED);
  }

  /**
   * Stop the message bus
   */
  public async stop(): Promise<void> {
    if (!this.isRunning) {
      return;
    }
    
    // Stop processing
    this.stopProcessing();
    
    // Clear pending responses
    for (const [id, pending] of this.pendingResponses) {
      clearTimeout(pending.timeout);
      pending.reject(new Error('Message bus stopped'));
    }
    this.pendingResponses.clear();
    
    // Stop metrics
    this.metrics.stop();
    
    // Disconnect transport
    await this.transport.disconnect();
    
    this.isRunning = false;
    this.emit(CommunicationEvent.CONNECTION_CLOSED);
  }

  /**
   * Send a message
   */
  public async send<T = any, R = any>(
    message: Partial<AgentMessage<T>> & {
      from: AgentType;
      to: AgentType | AgentType[];
      type: MessageType;
      payload: T;
    }
  ): Promise<R> {
    // Create complete message
    const fullMessage: AgentMessage<T> = {
      id: message.id ?? nanoid(),
      from: message.from,
      to: message.to,
      type: message.type,
      priority: message.priority ?? Priority.MEDIUM,
      payload: message.payload,
      context: message.context ?? this.createDefaultContext(),
      timestamp: Date.now(),
      ttl: message.ttl ?? 30000,
      version: message.version ?? '1.0.0',
      headers: message.headers ?? {},
      retryCount: 0,
      maxRetries: message.maxRetries ?? 3,
      deliveryGuarantee: message.deliveryGuarantee ?? DeliveryGuarantee.AT_LEAST_ONCE,
      status: MessageStatus.PENDING
    };
    
    // Store message
    this.messageStore.set(fullMessage.id, fullMessage);
    
    // Use circuit breaker
    return this.circuitBreaker.execute(async () => {
      // Update metrics
      this.metrics.recordMessageSent(fullMessage);
      
      // Route message
      const route = await this.router.route(fullMessage);
      
      if (route) {
        fullMessage.to = route;
      }
      
      // For request-response pattern, setup response handler
      if (message.type === MessageType.REQUEST) {
        return this.sendRequest<R>(fullMessage);
      }
      
      // For other patterns, just send
      await this.sendMessage(fullMessage);
      
      this.emit(CommunicationEvent.MESSAGE_SENT, fullMessage);
      
      return undefined as any;
    });
  }

  /**
   * Send a request and wait for response
   */
  private sendRequest<R>(message: AgentMessage): Promise<R> {
    return new Promise((resolve, reject) => {
      // Setup timeout
      const timeout = setTimeout(() => {
        this.pendingResponses.delete(message.id);
        message.status = MessageStatus.TIMEOUT;
        this.emit(CommunicationEvent.MESSAGE_TIMEOUT, message);
        reject(new Error(`Request timeout: ${message.id}`));
      }, message.ttl ?? 30000);
      
      // Store pending response handler
      this.pendingResponses.set(message.id, {
        resolve,
        reject,
        timeout
      });
      
      // Send message
      this.sendMessage(message).catch(reject);
    });
  }

  /**
   * Send message via transport
   */
  private async sendMessage(message: AgentMessage): Promise<void> {
    // Serialize message
    const serialized = await this.serializer.serialize(message);
    
    // Send via transport
    await this.transport.send(serialized);
    
    // Update status
    message.status = MessageStatus.SENT;
  }

  /**
   * Subscribe to messages
   */
  public subscribe(
    topic: string,
    handler: MessageHandler,
    options?: SubscriptionOptions
  ): Subscription {
    const subscriptionId = nanoid();
    
    // Create subscription
    const subscription: Subscription = {
      id: subscriptionId,
      topic,
      subscriber: AgentType.ORCHESTRATOR, // Default, should be passed
      createdAt: Date.now(),
      active: true,
      unsubscribe: () => this.unsubscribe(subscriptionId),
      pause: () => this.pauseSubscription(subscriptionId),
      resume: () => this.resumeSubscription(subscriptionId),
      metrics: () => this.getSubscriptionMetrics(subscriptionId)
    };
    
    // Store subscription
    this.subscriptions.set(subscriptionId, subscription);
    
    // Store handler
    if (!this.handlers.has(topic)) {
      this.handlers.set(topic, new Set());
    }
    this.handlers.get(topic)!.add(handler);
    
    this.emit(CommunicationEvent.SUBSCRIPTION_CREATED, subscription);
    
    return subscription;
  }

  /**
   * Unsubscribe from messages
   */
  private unsubscribe(subscriptionId: string): void {
    const subscription = this.subscriptions.get(subscriptionId);
    
    if (subscription) {
      this.subscriptions.delete(subscriptionId);
      this.emit(CommunicationEvent.SUBSCRIPTION_REMOVED, subscription);
    }
  }

  /**
   * Pause subscription
   */
  private pauseSubscription(subscriptionId: string): void {
    const subscription = this.subscriptions.get(subscriptionId);
    if (subscription) {
      subscription.active = false;
    }
  }

  /**
   * Resume subscription
   */
  private resumeSubscription(subscriptionId: string): void {
    const subscription = this.subscriptions.get(subscriptionId);
    if (subscription) {
      subscription.active = true;
    }
  }

  /**
   * Get subscription metrics
   */
  private getSubscriptionMetrics(subscriptionId: string): any {
    // Implementation would return actual metrics
    return {
      messagesReceived: 0,
      messagesProcessed: 0,
      messagesFailed: 0,
      avgProcessingTime: 0,
      lastMessageAt: undefined,
      queueSize: 0
    };
  }

  /**
   * Handle incoming message
   */
  private async handleIncomingMessage(message: AgentMessage): Promise<void> {
    // Update metrics
    this.metrics.recordMessageReceived(message);
    
    // Check if it's a response to a pending request
    if (message.type === MessageType.RESPONSE && message.replyTo) {
      const pending = this.pendingResponses.get(message.replyTo);
      
      if (pending) {
        clearTimeout(pending.timeout);
        this.pendingResponses.delete(message.replyTo);
        pending.resolve(message.payload);
        return;
      }
    }
    
    // Queue message for processing
    await this.queue.enqueue(message);
    
    this.emit(CommunicationEvent.MESSAGE_RECEIVED, message);
  }

  /**
   * Handle transport error
   */
  private handleTransportError(error: Error): void {
    this.emit(CommunicationEvent.CONNECTION_ERROR, error);
    
    // Record failure
    this.circuitBreaker.recordFailure();
  }

  /**
   * Start message processing loop
   */
  private startProcessing(): void {
    this.processingInterval = setInterval(async () => {
      await this.processMessages();
    }, 10); // Process every 10ms
  }

  /**
   * Stop message processing
   */
  private stopProcessing(): void {
    if (this.processingInterval) {
      clearInterval(this.processingInterval);
      this.processingInterval = undefined;
    }
  }

  /**
   * Process queued messages
   */
  private async processMessages(): Promise<void> {
    while (!this.queue.isEmpty()) {
      const message = await this.queue.dequeue();
      
      if (!message) {
        break;
      }
      
      try {
        await this.processMessage(message);
      } catch (error) {
        this.handleMessageError(message, error as Error);
      }
    }
  }

  /**
   * Process a single message
   */
  private async processMessage(message: AgentMessage): Promise<void> {
    // Find handlers for the message
    const handlers = this.findHandlers(message);
    
    if (handlers.length === 0) {
      // No handlers, might need to forward or dead letter
      return;
    }
    
    // Process with all handlers
    await Promise.all(
      handlers.map(handler => this.invokeHandler(handler, message))
    );
    
    // Update status
    message.status = MessageStatus.PROCESSED;
    
    this.emit(CommunicationEvent.MESSAGE_DELIVERED, message);
  }

  /**
   * Find handlers for a message
   */
  private findHandlers(message: AgentMessage): MessageHandler[] {
    const handlers: MessageHandler[] = [];
    
    // Check topic handlers
    const topicHandlers = this.handlers.get(message.type);
    if (topicHandlers) {
      handlers.push(...topicHandlers);
    }
    
    // Check wildcard handlers
    const wildcardHandlers = this.handlers.get('*');
    if (wildcardHandlers) {
      handlers.push(...wildcardHandlers);
    }
    
    return handlers;
  }

  /**
   * Invoke a handler
   */
  private async invokeHandler(
    handler: MessageHandler,
    message: AgentMessage
  ): Promise<void> {
    const startTime = Date.now();
    
    try {
      await handler(message);
      
      // Record success metrics
      this.metrics.recordHandlerExecution(Date.now() - startTime, true);
    } catch (error) {
      // Record failure metrics
      this.metrics.recordHandlerExecution(Date.now() - startTime, false);
      throw error;
    }
  }

  /**
   * Handle message processing error
   */
  private handleMessageError(message: AgentMessage, error: Error): void {
    message.status = MessageStatus.FAILED;
    message.error = {
      code: 'PROCESSING_ERROR',
      message: error.message,
      stack: error.stack,
      recoverable: true
    };
    
    // Check retry
    if (message.retryCount! < message.maxRetries!) {
      message.retryCount!++;
      message.status = MessageStatus.RETRYING;
      
      // Re-queue with delay
      setTimeout(() => {
        this.queue.enqueue(message);
      }, Math.pow(2, message.retryCount!) * 1000);
      
      this.emit(CommunicationEvent.MESSAGE_RETRY, message);
    } else {
      // Max retries exceeded
      this.emit(CommunicationEvent.MESSAGE_FAILED, message);
    }
  }

  /**
   * Create default context
   */
  private createDefaultContext(): Context {
    return {
      correlationId: nanoid(),
      timestamp: Date.now()
    } as Context;
  }

  /**
   * Get health status
   */
  public async getHealth(): Promise<HealthCheckResult> {
    const checks = {
      transport: await this.transport.isConnected(),
      router: this.router.isHealthy(),
      queue: !this.queue.isFull(),
      memory: process.memoryUsage().heapUsed < 1024 * 1024 * 1024 // < 1GB
    };
    
    const allHealthy = Object.values(checks).every(v => v);
    
    return {
      status: allHealthy ? 'healthy' : 'degraded',
      checks,
      metrics: this.metrics.getMetrics(),
      timestamp: Date.now()
    };
  }

  /**
   * Get metrics
   */
  public getMetrics(): CommunicationMetrics {
    return this.metrics.getMetrics();
  }
}