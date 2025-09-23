/**
 * @fileoverview Event Coordinator - Cross-system event handling and coordination
 * @module @forge/bmad-integration/events
 */

import { EventEmitter } from 'eventemitter3';
import { v4 as uuidv4 } from 'uuid';

/**
 * Event types across the B-MAD system
 */
export enum EventType {
  // Pipeline events
  PIPELINE_START = 'pipeline:start',
  PIPELINE_COMPLETE = 'pipeline:complete',
  PIPELINE_ERROR = 'pipeline:error',
  PIPELINE_CANCELLED = 'pipeline:cancelled',
  
  // Stage events
  STAGE_START = 'stage:start',
  STAGE_COMPLETE = 'stage:complete',
  STAGE_ERROR = 'stage:error',
  STAGE_RETRY = 'stage:retry',
  
  // Task events
  TASK_CREATED = 'task:created',
  TASK_DECOMPOSED = 'task:decomposed',
  TASK_MAPPED = 'task:mapped',
  TASK_VALIDATED = 'task:validated',
  TASK_EXECUTED = 'task:executed',
  TASK_COMPLETED = 'task:completed',
  TASK_FAILED = 'task:failed',
  
  // Agent events
  AGENT_REGISTERED = 'agent:registered',
  AGENT_ASSIGNED = 'agent:assigned',
  AGENT_BUSY = 'agent:busy',
  AGENT_IDLE = 'agent:idle',
  AGENT_ERROR = 'agent:error',
  
  // System events
  SYSTEM_READY = 'system:ready',
  SYSTEM_SHUTDOWN = 'system:shutdown',
  SYSTEM_ERROR = 'system:error',
  SYSTEM_WARNING = 'system:warning',
  
  // Performance events
  METRIC_RECORDED = 'metric:recorded',
  THRESHOLD_EXCEEDED = 'threshold:exceeded',
  PERFORMANCE_DEGRADED = 'performance:degraded'
}

/**
 * Event priority levels
 */
export enum EventPriority {
  LOW = 0,
  NORMAL = 1,
  HIGH = 2,
  CRITICAL = 3
}

/**
 * System event interface
 */
export interface SystemEvent {
  id: string;
  type: EventType;
  priority: EventPriority;
  source: string;
  timestamp: Date;
  data: any;
  metadata?: Record<string, any>;
}

/**
 * Event handler registration
 */
export interface EventHandler {
  id: string;
  pattern: string | RegExp;
  handler: (event: SystemEvent) => void | Promise<void>;
  priority: EventPriority;
  filter?: (event: SystemEvent) => boolean;
}

/**
 * Event coordinator configuration
 */
export interface EventCoordinatorConfig {
  maxListeners?: number;
  bufferSize?: number;
  enableLogging?: boolean;
  enableMetrics?: boolean;
}

/**
 * Event Coordinator - Manages cross-system event communication
 */
export class EventCoordinator extends EventEmitter {
  private handlers: Map<string, EventHandler>;
  private eventBuffer: SystemEvent[];
  private eventHistory: SystemEvent[];
  private metrics: Map<EventType, number>;
  private readonly config: Required<EventCoordinatorConfig>;
  
  constructor(config: EventCoordinatorConfig = {}) {
    super();
    
    this.config = {
      maxListeners: config.maxListeners || 100,
      bufferSize: config.bufferSize || 1000,
      enableLogging: config.enableLogging !== false,
      enableMetrics: config.enableMetrics !== false
    };
    
    this.handlers = new Map();
    this.eventBuffer = [];
    this.eventHistory = [];
    this.metrics = new Map();
    
    // Set max listeners
    this.setMaxListeners(this.config.maxListeners);
    
    // Initialize metrics
    if (this.config.enableMetrics) {
      this.initializeMetrics();
    }
  }
  
  /**
   * Initialize metrics collection
   */
  private initializeMetrics(): void {
    Object.values(EventType).forEach(type => {
      this.metrics.set(type as EventType, 0);
    });
  }
  
  /**
   * Publish an event
   */
  public publish(
    type: EventType,
    source: string,
    data: any,
    priority: EventPriority = EventPriority.NORMAL
  ): void {
    const event: SystemEvent = {
      id: uuidv4(),
      type,
      priority,
      source,
      timestamp: new Date(),
      data
    };
    
    // Add to buffer
    this.bufferEvent(event);
    
    // Update metrics
    if (this.config.enableMetrics) {
      const count = this.metrics.get(type) || 0;
      this.metrics.set(type, count + 1);
    }
    
    // Log if enabled
    if (this.config.enableLogging) {
      console.log(`[Event] ${type} from ${source}`, data);
    }
    
    // Process handlers
    this.processEvent(event);
    
    // Emit for direct listeners
    this.emit(type, event);
    this.emit('event', event);
  }
  
  /**
   * Subscribe to events
   */
  public subscribe(
    pattern: string | RegExp | EventType,
    handler: (event: SystemEvent) => void | Promise<void>,
    options?: {
      priority?: EventPriority;
      filter?: (event: SystemEvent) => boolean;
    }
  ): string {
    const handlerId = uuidv4();
    
    const eventHandler: EventHandler = {
      id: handlerId,
      pattern: pattern instanceof EventType ? pattern.toString() : pattern,
      handler,
      priority: options?.priority || EventPriority.NORMAL,
      filter: options?.filter
    };
    
    this.handlers.set(handlerId, eventHandler);
    
    return handlerId;
  }
  
  /**
   * Unsubscribe from events
   */
  public unsubscribe(handlerId: string): boolean {
    return this.handlers.delete(handlerId);
  }
  
  /**
   * Subscribe once to an event
   */
  public subscribeOnce(
    pattern: string | RegExp | EventType,
    handler: (event: SystemEvent) => void | Promise<void>
  ): string {
    const wrappedHandler = (event: SystemEvent) => {
      handler(event);
      this.unsubscribe(handlerId);
    };
    
    const handlerId = this.subscribe(pattern, wrappedHandler);
    return handlerId;
  }
  
  /**
   * Wait for an event
   */
  public waitFor(
    pattern: string | RegExp | EventType,
    timeout?: number
  ): Promise<SystemEvent> {
    return new Promise((resolve, reject) => {
      const timeoutId = timeout
        ? setTimeout(() => {
            this.unsubscribe(handlerId);
            reject(new Error(`Timeout waiting for event: ${pattern}`));
          }, timeout)
        : undefined;
      
      const handlerId = this.subscribeOnce(pattern, (event) => {
        if (timeoutId) clearTimeout(timeoutId);
        resolve(event);
      });
    });
  }
  
  /**
   * Process an event through handlers
   */
  private processEvent(event: SystemEvent): void {
    // Sort handlers by priority
    const sortedHandlers = Array.from(this.handlers.values())
      .sort((a, b) => b.priority - a.priority);
    
    for (const handler of sortedHandlers) {
      // Check if pattern matches
      if (this.matchesPattern(event, handler.pattern)) {
        // Apply filter if present
        if (!handler.filter || handler.filter(event)) {
          try {
            // Execute handler
            const result = handler.handler(event);
            
            // Handle async handlers
            if (result instanceof Promise) {
              result.catch(error => {
                this.emit('handler:error', { handler, error, event });
              });
            }
          } catch (error) {
            this.emit('handler:error', { handler, error, event });
          }
        }
      }
    }
  }
  
  /**
   * Check if event matches pattern
   */
  private matchesPattern(event: SystemEvent, pattern: string | RegExp): boolean {
    if (typeof pattern === 'string') {
      // Exact match or wildcard
      if (pattern.includes('*')) {
        const regex = new RegExp(
          pattern.replace(/\*/g, '.*').replace(/\//g, '\\/')
        );
        return regex.test(event.type);
      }
      return event.type === pattern;
    } else if (pattern instanceof RegExp) {
      return pattern.test(event.type);
    }
    return false;
  }
  
  /**
   * Buffer an event
   */
  private bufferEvent(event: SystemEvent): void {
    this.eventBuffer.push(event);
    this.eventHistory.push(event);
    
    // Maintain buffer size
    if (this.eventBuffer.length > this.config.bufferSize) {
      this.eventBuffer.shift();
    }
    
    // Maintain history size (2x buffer)
    if (this.eventHistory.length > this.config.bufferSize * 2) {
      this.eventHistory.shift();
    }
  }
  
  /**
   * Get event history
   */
  public getEventHistory(
    filter?: {
      type?: EventType;
      source?: string;
      since?: Date;
      priority?: EventPriority;
    }
  ): SystemEvent[] {
    let events = [...this.eventHistory];
    
    if (filter) {
      if (filter.type) {
        events = events.filter(e => e.type === filter.type);
      }
      if (filter.source) {
        events = events.filter(e => e.source === filter.source);
      }
      if (filter.since) {
        events = events.filter(e => e.timestamp >= filter.since);
      }
      if (filter.priority !== undefined) {
        events = events.filter(e => e.priority >= filter.priority);
      }
    }
    
    return events;
  }
  
  /**
   * Get event metrics
   */
  public getMetrics(): Record<string, number> {
    const metrics: Record<string, number> = {};
    
    this.metrics.forEach((count, type) => {
      metrics[type] = count;
    });
    
    return metrics;
  }
  
  /**
   * Clear event history
   */
  public clearHistory(): void {
    this.eventHistory = [];
    this.eventBuffer = [];
  }
  
  /**
   * Reset metrics
   */
  public resetMetrics(): void {
    this.initializeMetrics();
  }
  
  /**
   * Create a scoped publisher
   */
  public createPublisher(source: string): EventPublisher {
    return new EventPublisher(this, source);
  }
  
  /**
   * Shutdown the coordinator
   */
  public shutdown(): void {
    this.handlers.clear();
    this.clearHistory();
    this.removeAllListeners();
    
    this.publish(
      EventType.SYSTEM_SHUTDOWN,
      'EventCoordinator',
      { timestamp: new Date() }
    );
  }
}

/**
 * Scoped event publisher
 */
export class EventPublisher {
  constructor(
    private coordinator: EventCoordinator,
    private source: string
  ) {}
  
  /**
   * Publish an event with preset source
   */
  public publish(
    type: EventType,
    data: any,
    priority: EventPriority = EventPriority.NORMAL
  ): void {
    this.coordinator.publish(type, this.source, data, priority);
  }
  
  /**
   * Publish a metric event
   */
  public metric(name: string, value: number, tags?: Record<string, string>): void {
    this.publish(
      EventType.METRIC_RECORDED,
      { name, value, tags },
      EventPriority.LOW
    );
  }
  
  /**
   * Publish an error event
   */
  public error(error: Error, context?: any): void {
    this.publish(
      EventType.SYSTEM_ERROR,
      { error: error.message, stack: error.stack, context },
      EventPriority.HIGH
    );
  }
  
  /**
   * Publish a warning event
   */
  public warning(message: string, details?: any): void {
    this.publish(
      EventType.SYSTEM_WARNING,
      { message, details },
      EventPriority.NORMAL
    );
  }
}

// Export types and classes
export {
  EventCoordinator as default,
  EventType,
  EventPriority,
  SystemEvent,
  EventHandler,
  EventCoordinatorConfig,
  EventPublisher
};
