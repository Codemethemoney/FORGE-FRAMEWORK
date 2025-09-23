/**
 * B-Mad Event System
 * @module bmad-core/events
 * @description High-performance event-driven communication for B-Mad tasks
 */

import { EventEmitter } from 'events';
import { BMadEvent, BMadEventType, BMadTask } from '../types/bmad.types';
import { IPerformanceRecorder } from '@forge/bmad-interfaces';
import { v4 as uuidv4 } from 'uuid';

/**
 * Event bus for B-Mad system communication
 */
export class BMadEventBus extends EventEmitter {
  private static instance: BMadEventBus;
  private eventHistory: BMadEvent[] = [];
  private subscribers: Map<string, Set<(event: BMadEvent) => void>> = new Map();
  private performanceMonitor: IPerformanceRecorder | null = null;
  private readonly maxHistorySize = 10000;
  private eventMetrics: Map<BMadEventType, number> = new Map();

  private constructor() {
    super();
    this.setMaxListeners(1000);
    // Performance monitor will be injected
  }

  /**
   * Get singleton instance
   */
  /**
   * Set performance monitor for metrics recording
   */
  setPerformanceMonitor(monitor: IPerformanceRecorder): void {
    this.performanceMonitor = monitor;
  }

  static getInstance(): BMadEventBus {
    if (!BMadEventBus.instance) {
      BMadEventBus.instance = new BMadEventBus();
    }
    return BMadEventBus.instance;
  }

  /**
   * Emit a B-Mad event with performance tracking
   */
  emitEvent<T = any>(
    type: BMadEventType,
    source: string,
    payload: T,
    taskId?: string,
    metadata?: Record<string, any>
  ): string {
    const startTime = performance.now();
    
    const event: BMadEvent<T> = {
      id: uuidv4(),
      type,
      timestamp: Date.now(),
      source,
      taskId,
      payload,
      metadata
    };

    // Track event metrics
    this.eventMetrics.set(type, (this.eventMetrics.get(type) || 0) + 1);

    // Add to history with circular buffer
    this.addToHistory(event);

    // Emit to Node.js EventEmitter
    this.emit(type, event);

    // Notify custom subscribers
    const subscribers = this.subscribers.get(type);
    if (subscribers) {
      subscribers.forEach(handler => {
        try {
          handler(event);
        } catch (error) {
          console.error(`Error in event handler for ${type}:`, error);
        }
      });
    }

    // Track performance
    const duration = performance.now() - startTime;
    this.performanceMonitor?.recordMetric('event_propagation_ms', duration);

    // Check for performance degradation
    if (duration > 2) { // > 2ms threshold
      this.emitEvent(
        BMadEventType.PERFORMANCE_DEGRADED,
        'EventBus',
        {
          metric: 'event_propagation',
          duration,
          threshold: 2,
          eventType: type
        }
      );
    }

    return event.id;
  }

  /**
   * Subscribe to B-Mad events with type safety
   */
  subscribe<T = any>(
    type: BMadEventType,
    handler: (event: BMadEvent<T>) => void
  ): () => void {
    if (!this.subscribers.has(type)) {
      this.subscribers.set(type, new Set());
    }
    
    this.subscribers.get(type)!.add(handler as any);

    // Return unsubscribe function
    return () => {
      const subscribers = this.subscribers.get(type);
      if (subscribers) {
        subscribers.delete(handler as any);
        if (subscribers.size === 0) {
          this.subscribers.delete(type);
        }
      }
    };
  }

  /**
   * Subscribe to all events
   */
  subscribeAll(handler: (event: BMadEvent) => void): () => void {
    const unsubscribers: (() => void)[] = [];
    
    Object.values(BMadEventType).forEach(type => {
      unsubscribers.push(this.subscribe(type, handler));
    });

    return () => {
      unsubscribers.forEach(unsub => unsub());
    };
  }

  /**
   * Get event history with optional filtering
   */
  getHistory(filter?: {
    type?: BMadEventType;
    taskId?: string;
    source?: string;
    since?: number;
  }): BMadEvent[] {
    let history = [...this.eventHistory];

    if (filter) {
      if (filter.type) {
        history = history.filter(e => e.type === filter.type);
      }
      if (filter.taskId) {
        history = history.filter(e => e.taskId === filter.taskId);
      }
      if (filter.source) {
        history = history.filter(e => e.source === filter.source);
      }
      if (filter.since) {
        history = history.filter(e => e.timestamp >= filter.since);
      }
    }

    return history;
  }

  /**
   * Clear event history
   */
  clearHistory(): void {
    this.eventHistory = [];
  }

  /**
   * Get event metrics
   */
  getEventMetrics(): Record<BMadEventType, number> {
    const metrics: Record<string, number> = {};
    this.eventMetrics.forEach((count, type) => {
      metrics[type] = count;
    });
    return metrics as Record<BMadEventType, number>;
  }

  /**
   * Reset event metrics
   */
  resetMetrics(): void {
    this.eventMetrics.clear();
  }

  /**
   * Add event to history with circular buffer
   */
  private addToHistory(event: BMadEvent): void {
    this.eventHistory.push(event);
    
    // Maintain circular buffer
    if (this.eventHistory.length > this.maxHistorySize) {
      this.eventHistory = this.eventHistory.slice(-this.maxHistorySize);
    }
  }

  /**
   * Wait for an event with timeout
   */
  async waitForEvent(
    type: BMadEventType,
    predicate?: (event: BMadEvent) => boolean,
    timeoutMs: number = 5000
  ): Promise<BMadEvent> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        cleanup();
        reject(new Error(`Timeout waiting for event ${type}`));
      }, timeoutMs);

      const cleanup = () => {
        clearTimeout(timer);
        this.removeListener(type, handler);
      };

      const handler = (event: BMadEvent) => {
        if (!predicate || predicate(event)) {
          cleanup();
          resolve(event);
        }
      };

      this.on(type, handler);
    });
  }

  /**
   * Batch emit multiple events
   */
  batchEmit(events: Array<{
    type: BMadEventType;
    source: string;
    payload: any;
    taskId?: string;
    metadata?: Record<string, any>;
  }>): string[] {
    const startTime = performance.now();
    const eventIds: string[] = [];

    for (const event of events) {
      const id = this.emitEvent(
        event.type,
        event.source,
        event.payload,
        event.taskId,
        event.metadata
      );
      eventIds.push(id);
    }

    const duration = performance.now() - startTime;
    this.performanceMonitor?.recordMetric('batch_event_propagation_ms', duration);

    return eventIds;
  }
}

/**
 * Event handler decorator for automatic subscription
 */
export function EventHandler(eventType: BMadEventType) {
  return function (target: any, propertyKey: string, descriptor: PropertyDescriptor) {
    const originalMethod = descriptor.value;
    const eventBus = BMadEventBus.getInstance();

    // Auto-subscribe when the decorated method is first accessed
    let subscribed = false;
    
    descriptor.value = function (...args: any[]) {
      if (!subscribed) {
        eventBus.subscribe(eventType, originalMethod.bind(this));
        subscribed = true;
      }
      return originalMethod.apply(this, args);
    };

    return descriptor;
  };
}

/**
 * Event logger for debugging
 */
export class EventLogger {
  private eventBus: BMadEventBus;
  private logLevel: 'verbose' | 'normal' | 'minimal';

  constructor(logLevel: 'verbose' | 'normal' | 'minimal' = 'normal') {
    this.eventBus = BMadEventBus.getInstance();
    this.logLevel = logLevel;
    this.setupLogging();
  }

  private setupLogging(): void {
    this.eventBus.subscribeAll((event: BMadEvent) => {
      switch (this.logLevel) {
        case 'verbose':
          console.log(`[${new Date(event.timestamp).toISOString()}] ${event.type}`, {
            id: event.id,
            source: event.source,
            taskId: event.taskId,
            payload: event.payload,
            metadata: event.metadata
          });
          break;
        case 'normal':
          console.log(`[${new Date(event.timestamp).toISOString()}] ${event.type} from ${event.source}`);
          break;
        case 'minimal':
          // Only log errors and warnings
          if (event.type === BMadEventType.ERROR_OCCURRED || 
              event.type === BMadEventType.WARNING_RAISED ||
              event.type === BMadEventType.TASK_FAILED) {
            console.log(`[${new Date(event.timestamp).toISOString()}] ${event.type}`, event.payload);
          }
          break;
      }
    });
  }

  setLogLevel(level: 'verbose' | 'normal' | 'minimal'): void {
    this.logLevel = level;
  }
}