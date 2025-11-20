/**
 * B-Mad Event System
 * @module bmad-core/events
 * @description High-performance event-driven communication for B-Mad tasks
 */
import { EventEmitter } from 'events';
import { BMadEvent, BMadEventType } from '../types/bmad.types';
import { IPerformanceRecorder } from '@forge/bmad-interfaces';
/**
 * Event bus for B-Mad system communication
 */
export declare class BMadEventBus extends EventEmitter {
    private static instance;
    private eventHistory;
    private subscribers;
    private performanceMonitor;
    private readonly maxHistorySize;
    private eventMetrics;
    private constructor();
    /**
     * Get singleton instance
     */
    /**
     * Set performance monitor for metrics recording
     */
    setPerformanceMonitor(monitor: IPerformanceRecorder): void;
    static getInstance(): BMadEventBus;
    /**
     * Emit a B-Mad event with performance tracking
     */
    emitEvent<T = any>(type: BMadEventType, source: string, payload: T, taskId?: string, metadata?: Record<string, any>): string;
    /**
     * Subscribe to B-Mad events with type safety
     */
    subscribe<T = any>(type: BMadEventType, handler: (event: BMadEvent<T>) => void): () => void;
    /**
     * Subscribe to all events
     */
    subscribeAll(handler: (event: BMadEvent) => void): () => void;
    /**
     * Get event history with optional filtering
     */
    getHistory(filter?: {
        type?: BMadEventType;
        taskId?: string;
        source?: string;
        since?: number;
    }): BMadEvent[];
    /**
     * Clear event history
     */
    clearHistory(): void;
    /**
     * Get event metrics
     */
    getEventMetrics(): Record<BMadEventType, number>;
    /**
     * Reset event metrics
     */
    resetMetrics(): void;
    /**
     * Add event to history with circular buffer
     */
    private addToHistory;
    /**
     * Wait for an event with timeout
     */
    waitForEvent(type: BMadEventType, predicate?: (event: BMadEvent) => boolean, timeoutMs?: number): Promise<BMadEvent>;
    /**
     * Batch emit multiple events
     */
    batchEmit(events: Array<{
        type: BMadEventType;
        source: string;
        payload: any;
        taskId?: string;
        metadata?: Record<string, any>;
    }>): string[];
}
/**
 * Event handler decorator for automatic subscription
 */
export declare function EventHandler(eventType: BMadEventType): (target: any, propertyKey: string, descriptor: PropertyDescriptor) => PropertyDescriptor;
/**
 * Event logger for debugging
 */
export declare class EventLogger {
    private eventBus;
    private logLevel;
    constructor(logLevel?: 'verbose' | 'normal' | 'minimal');
    private setupLogging;
    setLogLevel(level: 'verbose' | 'normal' | 'minimal'): void;
}
//# sourceMappingURL=event-bus.d.ts.map