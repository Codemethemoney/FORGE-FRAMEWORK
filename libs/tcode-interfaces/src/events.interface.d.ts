/**
 * @module @forge/tcode-interfaces/events
 * @fileoverview T-Code event interfaces
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */
import type { TCodeHash, RequestContext } from './types';
/**
 * T-Code event emitter interface
 */
export interface ITCodeEventEmitter {
    /**
     * Subscribe to an event
     * @param event - Event name
     * @param handler - Event handler
     */
    on(event: string | symbol, handler: (...args: any[]) => void): this;
    /**
     * Subscribe to an event once
     * @param event - Event name
     * @param handler - Event handler
     */
    once(event: string | symbol, handler: (...args: any[]) => void): this;
    /**
     * Unsubscribe from an event
     * @param event - Event name
     * @param handler - Event handler
     */
    off(event: string | symbol, handler: (...args: any[]) => void): this;
    /**
     * Emit an event
     * @param event - Event name
     * @param args - Event arguments
     */
    emit(event: string | symbol, ...args: any[]): boolean;
    /**
     * Remove all listeners
     * @param event - Optional event name
     */
    removeAllListeners(event?: string | symbol): this;
}
/**
 * T-Code event types
 */
export interface ITCodeEvents {
    'initialized': (data: {
        version: string;
        config: any;
    }) => void;
    'content:stored': (data: IContentStoredEvent) => void;
    'content:retrieved': (data: IContentRetrievedEvent) => void;
    'content:deleted': (data: IContentDeletedEvent) => void;
    'content:deduplicated': (data: IContentDeduplicatedEvent) => void;
    'content:stored:stream': (data: IContentStreamEvent) => void;
    'content:retrieved:stream': (data: IContentStreamEvent) => void;
    'error': (error: Error) => void;
    'warning': (warning: IWarningEvent) => void;
    'sla:violation': (data: ISLAViolationEvent) => void;
    'memory:pressure': (data: IMemoryPressureEvent) => void;
    'memory:released': () => void;
    'circuit:open': (data: ICircuitBreakerEvent) => void;
    'circuit:close': (data: ICircuitBreakerEvent) => void;
    'migration:completed': (data: IMigrationEvent) => void;
    'flushed': () => void;
    'shutdown': () => void;
}
/**
 * Content stored event
 */
export interface IContentStoredEvent {
    hash: TCodeHash;
    size: number;
    context?: RequestContext;
    timestamp: number;
}
/**
 * Content retrieved event
 */
export interface IContentRetrievedEvent {
    hash: TCodeHash;
    size: number;
    context?: RequestContext;
    timestamp: number;
    cached: boolean;
}
/**
 * Content deleted event
 */
export interface IContentDeletedEvent {
    hash: TCodeHash;
    context?: RequestContext;
    timestamp: number;
}
/**
 * Content deduplicated event
 */
export interface IContentDeduplicatedEvent {
    hash: TCodeHash;
    size: number;
    context?: RequestContext;
    timestamp: number;
    savedSpace: number;
}
/**
 * Content stream event
 */
export interface IContentStreamEvent {
    hash: TCodeHash;
    context?: RequestContext;
    timestamp: number;
}
/**
 * Warning event
 */
export interface IWarningEvent {
    type: string;
    message: string;
    details?: any;
    timestamp: number;
}
/**
 * SLA violation event
 */
export interface ISLAViolationEvent {
    operation: string;
    duration: number;
    threshold: number;
    context?: RequestContext;
    timestamp: number;
}
/**
 * Memory pressure event
 */
export interface IMemoryPressureEvent {
    used: number;
    available: number;
    pressure: number;
    critical: boolean;
    timestamp: number;
}
/**
 * Circuit breaker event
 */
export interface ICircuitBreakerEvent {
    state: 'open' | 'closed' | 'half-open';
    failures: number;
    reason?: string;
    timestamp: number;
}
/**
 * Migration event
 */
export interface IMigrationEvent {
    fromVersion: string;
    toVersion: string;
    duration: number;
    timestamp: number;
}
//# sourceMappingURL=events.interface.d.ts.map