/**
 * @fileoverview Pub-Sub communication pattern
 * @module @forge/agent-communication/patterns
 * @version 1.0.0
 */

import { nanoid } from 'nanoid';
import { EventEmitter } from 'eventemitter3';
import { MessageBus } from '../bus/message-bus';
import {
  AgentMessage,
  AgentType,
  MessageType,
  Priority,
  Subscription,
  SubscriptionOptions,
  MessageHandler,
  Context
} from '../types';

/**
 * Topic subscription
 */
interface TopicSubscription {
  id: string;
  topic: string;
  subscriber: AgentType;
  handler: MessageHandler;
  options: SubscriptionOptions;
  active: boolean;
  metrics: {
    received: number;
    processed: number;
    failed: number;
    lastReceived?: number;
  };
}

/**
 * Publish options
 */
export interface PublishOptions {
  /** Message priority */
  priority?: Priority;
  /** Time to live */
  ttl?: number;
  /** Retain message for late subscribers */
  retain?: boolean;
  /** Quality of Service level */
  qos?: 0 | 1 | 2;
}

/**
 * Topic statistics
 */
export interface TopicStats {
  /** Topic name */
  topic: string;
  /** Number of subscribers */
  subscribers: number;
  /** Messages published */
  published: number;
  /** Messages delivered */
  delivered: number;
  /** Last publish time */
  lastPublish?: number;
  /** Retained message */
  retained?: AgentMessage;
}

/**
 * Pub-Sub pattern implementation
 */
export class PubSubPattern extends EventEmitter {
  private readonly bus: MessageBus;
  private readonly subscriptions: Map<string, TopicSubscription>;
  private readonly topicSubscribers: Map<string, Set<string>>;
  private readonly retainedMessages: Map<string, AgentMessage>;
  private readonly topicStats: Map<string, TopicStats>;
  private readonly wildcardSubscriptions: Map<string, TopicSubscription>;

  constructor(bus: MessageBus) {
    super();
    this.bus = bus;
    this.subscriptions = new Map();
    this.topicSubscribers = new Map();
    this.retainedMessages = new Map();
    this.topicStats = new Map();
    this.wildcardSubscriptions = new Map();
    
    this.setupEventHandler();
  }

  /**
   * Setup event handler for incoming messages
   */
  private setupEventHandler(): void {
    this.bus.subscribe('*', async (message: AgentMessage) => {
      if (message.type === MessageType.EVENT || message.type === MessageType.BROADCAST) {
        await this.handleIncomingMessage(message);
      }
    });
  }

  /**
   * Subscribe to a topic
   */
  public subscribe(
    topic: string,
    subscriber: AgentType,
    handler: MessageHandler,
    options: SubscriptionOptions = {}
  ): Subscription {
    const subscriptionId = nanoid();
    
    // Create subscription
    const topicSub: TopicSubscription = {
      id: subscriptionId,
      topic,
      subscriber,
      handler,
      options,
      active: true,
      metrics: {
        received: 0,
        processed: 0,
        failed: 0
      }
    };
    
    // Store subscription
    this.subscriptions.set(subscriptionId, topicSub);
    
    // Add to topic subscribers
    if (!this.topicSubscribers.has(topic)) {
      this.topicSubscribers.set(topic, new Set());
    }
    this.topicSubscribers.get(topic)!.add(subscriptionId);
    
    // Handle wildcard subscriptions
    if (topic.includes('*') || topic.includes('#')) {
      this.wildcardSubscriptions.set(subscriptionId, topicSub);
    }
    
    // Send retained message if exists
    if (this.retainedMessages.has(topic)) {
      const retained = this.retainedMessages.get(topic)!;
      setImmediate(() => this.deliverMessage(retained, topicSub));
    }
    
    // Create subscription handle
    const subscription: Subscription = {
      id: subscriptionId,
      topic,
      subscriber,
      createdAt: Date.now(),
      active: true,
      unsubscribe: () => this.unsubscribe(subscriptionId),
      pause: () => this.pauseSubscription(subscriptionId),
      resume: () => this.resumeSubscription(subscriptionId),
      metrics: () => this.getSubscriptionMetrics(subscriptionId)
    };
    
    this.emit('subscription.created', subscription);
    
    return subscription;
  }

  /**
   * Unsubscribe from a topic
   */
  public unsubscribe(subscriptionId: string): boolean {
    const subscription = this.subscriptions.get(subscriptionId);
    
    if (!subscription) {
      return false;
    }
    
    // Remove from subscriptions
    this.subscriptions.delete(subscriptionId);
    
    // Remove from topic subscribers
    const topicSubs = this.topicSubscribers.get(subscription.topic);
    if (topicSubs) {
      topicSubs.delete(subscriptionId);
      
      if (topicSubs.size === 0) {
        this.topicSubscribers.delete(subscription.topic);
      }
    }
    
    // Remove from wildcard subscriptions
    this.wildcardSubscriptions.delete(subscriptionId);
    
    this.emit('subscription.removed', subscriptionId);
    
    return true;
  }

  /**
   * Publish a message to a topic
   */
  public async publish<T = any>(
    topic: string,
    publisher: AgentType,
    payload: T,
    options: PublishOptions = {}
  ): Promise<void> {
    // Create message
    const message: AgentMessage<T> = {
      id: nanoid(),
      from: publisher,
      to: AgentType.ORCHESTRATOR, // Will be routed to subscribers
      type: MessageType.EVENT,
      priority: options.priority ?? Priority.MEDIUM,
      payload,
      context: {
        correlationId: nanoid()
      } as Context,
      timestamp: Date.now(),
      ttl: options.ttl ?? 60000,
      headers: {
        topic,
        qos: String(options.qos ?? 0),
        retain: String(options.retain ?? false)
      }
    };
    
    // Update stats
    this.updateTopicStats(topic, 'published');
    
    // Retain message if configured
    if (options.retain) {
      this.retainedMessages.set(topic, message);
    }
    
    // Send via bus
    await this.bus.send(message);
    
    // Also deliver locally for immediate subscribers
    await this.deliverToSubscribers(topic, message);
    
    this.emit('message.published', { topic, message });
  }

  /**
   * Handle incoming message
   */
  private async handleIncomingMessage(message: AgentMessage): Promise<void> {
    const topic = message.headers?.['topic'];
    
    if (topic) {
      await this.deliverToSubscribers(topic, message);
    }
  }

  /**
   * Deliver message to subscribers
   */
  private async deliverToSubscribers(
    topic: string,
    message: AgentMessage
  ): Promise<void> {
    // Get direct topic subscribers
    const directSubs = this.topicSubscribers.get(topic);
    
    const allSubscribers = new Set<string>();
    
    // Add direct subscribers
    if (directSubs) {
      for (const subId of directSubs) {
        allSubscribers.add(subId);
      }
    }
    
    // Add matching wildcard subscribers
    for (const [subId, sub] of this.wildcardSubscriptions) {
      if (this.topicMatches(topic, sub.topic)) {
        allSubscribers.add(subId);
      }
    }
    
    // Deliver to all subscribers
    const deliveryPromises: Promise<void>[] = [];
    
    for (const subId of allSubscribers) {
      const subscription = this.subscriptions.get(subId);
      
      if (subscription && subscription.active) {
        deliveryPromises.push(this.deliverMessage(message, subscription));
      }
    }
    
    await Promise.allSettled(deliveryPromises);
  }

  /**
   * Deliver message to a specific subscriber
   */
  private async deliverMessage(
    message: AgentMessage,
    subscription: TopicSubscription
  ): Promise<void> {
    subscription.metrics.received++;
    subscription.metrics.lastReceived = Date.now();
    
    try {
      // Apply filter if configured
      if (subscription.options.filter && !subscription.options.filter(message)) {
        return;
      }
      
      // Apply transformation if configured
      let processedMessage = message;
      if (subscription.options.transform) {
        processedMessage = subscription.options.transform(message);
      }
      
      // Call handler
      await subscription.handler(processedMessage);
      
      subscription.metrics.processed++;
      
      // Update topic stats
      this.updateTopicStats(subscription.topic, 'delivered');
    } catch (error) {
      subscription.metrics.failed++;
      
      // Handle retry if configured
      if (subscription.options.retry) {
        await this.retryDelivery(message, subscription);
      } else if (subscription.options.deadLetter?.enabled) {
        await this.sendToDeadLetter(message, subscription);
      }
      
      this.emit('delivery.failed', { subscription, error });
    }
  }

  /**
   * Retry message delivery
   */
  private async retryDelivery(
    message: AgentMessage,
    subscription: TopicSubscription
  ): Promise<void> {
    const retryConfig = subscription.options.retry!;
    let retryCount = 0;
    let delay = retryConfig.initialDelay;
    
    while (retryCount < retryConfig.maxAttempts) {
      await new Promise(resolve => setTimeout(resolve, delay));
      
      try {
        await subscription.handler(message);
        return; // Success
      } catch (error) {
        retryCount++;
        
        if (retryConfig.backoff === 'exponential') {
          delay = Math.min(delay * 2, retryConfig.maxDelay);
        } else {
          delay = Math.min(delay + retryConfig.initialDelay, retryConfig.maxDelay);
        }
      }
    }
    
    // Max retries exceeded
    if (subscription.options.deadLetter?.enabled) {
      await this.sendToDeadLetter(message, subscription);
    }
  }

  /**
   * Send message to dead letter queue
   */
  private async sendToDeadLetter(
    message: AgentMessage,
    subscription: TopicSubscription
  ): Promise<void> {
    const dlq = subscription.options.deadLetter!.queue;
    
    await this.publish(
      dlq,
      subscription.subscriber,
      {
        original: message,
        subscription: subscription.id,
        topic: subscription.topic,
        failedAt: Date.now()
      },
      { priority: Priority.LOW }
    );
  }

  /**
   * Check if topic matches pattern
   */
  private topicMatches(topic: string, pattern: string): boolean {
    // Simple wildcard matching
    // * matches single level
    // # matches multiple levels
    
    if (pattern === '#' || pattern === '*') {
      return true;
    }
    
    const topicParts = topic.split('/');
    const patternParts = pattern.split('/');
    
    let topicIndex = 0;
    let patternIndex = 0;
    
    while (patternIndex < patternParts.length && topicIndex < topicParts.length) {
      const patternPart = patternParts[patternIndex]!;
      
      if (patternPart === '#') {
        // # matches everything from here
        return true;
      }
      
      if (patternPart === '*') {
        // * matches single level
        topicIndex++;
        patternIndex++;
      } else if (patternPart === topicParts[topicIndex]) {
        // Exact match
        topicIndex++;
        patternIndex++;
      } else {
        // No match
        return false;
      }
    }
    
    // Check if we matched everything
    return topicIndex === topicParts.length && patternIndex === patternParts.length;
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
    const subscription = this.subscriptions.get(subscriptionId);
    
    if (!subscription) {
      return null;
    }
    
    return {
      messagesReceived: subscription.metrics.received,
      messagesProcessed: subscription.metrics.processed,
      messagesFailed: subscription.metrics.failed,
      avgProcessingTime: 0, // Would need to track this
      lastMessageAt: subscription.metrics.lastReceived,
      queueSize: 0 // Would need to track this
    };
  }

  /**
   * Update topic statistics
   */
  private updateTopicStats(topic: string, action: 'published' | 'delivered'): void {
    if (!this.topicStats.has(topic)) {
      this.topicStats.set(topic, {
        topic,
        subscribers: 0,
        published: 0,
        delivered: 0
      });
    }
    
    const stats = this.topicStats.get(topic)!;
    
    if (action === 'published') {
      stats.published++;
      stats.lastPublish = Date.now();
    } else {
      stats.delivered++;
    }
    
    // Update subscriber count
    stats.subscribers = this.topicSubscribers.get(topic)?.size ?? 0;
  }

  /**
   * Get all topics
   */
  public getTopics(): string[] {
    return Array.from(this.topicSubscribers.keys());
  }

  /**
   * Get topic statistics
   */
  public getTopicStats(topic: string): TopicStats | null {
    return this.topicStats.get(topic) ?? null;
  }

  /**
   * Get all statistics
   */
  public getAllStats(): Map<string, TopicStats> {
    return new Map(this.topicStats);
  }

  /**
   * Clear retained messages
   */
  public clearRetained(topic?: string): void {
    if (topic) {
      this.retainedMessages.delete(topic);
    } else {
      this.retainedMessages.clear();
    }
  }

  /**
   * Get retained message
   */
  public getRetained(topic: string): AgentMessage | undefined {
    return this.retainedMessages.get(topic);
  }

  /**
   * Get subscriber count for a topic
   */
  public getSubscriberCount(topic: string): number {
    return this.topicSubscribers.get(topic)?.size ?? 0;
  }

  /**
   * Get all subscriptions for a topic
   */
  public getTopicSubscriptions(topic: string): TopicSubscription[] {
    const subIds = this.topicSubscribers.get(topic);
    
    if (!subIds) {
      return [];
    }
    
    const subscriptions: TopicSubscription[] = [];
    
    for (const subId of subIds) {
      const sub = this.subscriptions.get(subId);
      if (sub) {
        subscriptions.push(sub);
      }
    }
    
    return subscriptions;
  }

  /**
   * Broadcast to all topics
   */
  public async broadcast<T = any>(
    publisher: AgentType,
    payload: T,
    options: PublishOptions = {}
  ): Promise<void> {
    const message: AgentMessage<T> = {
      id: nanoid(),
      from: publisher,
      to: AgentType.ORCHESTRATOR,
      type: MessageType.BROADCAST,
      priority: options.priority ?? Priority.MEDIUM,
      payload,
      context: {
        correlationId: nanoid()
      } as Context,
      timestamp: Date.now(),
      ttl: options.ttl ?? 60000
    };
    
    // Send to all topics
    const promises: Promise<void>[] = [];
    
    for (const topic of this.topicSubscribers.keys()) {
      promises.push(this.deliverToSubscribers(topic, message));
    }
    
    await Promise.allSettled(promises);
    
    this.emit('message.broadcast', message);
  }
}