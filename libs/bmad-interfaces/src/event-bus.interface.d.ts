/**
 * @module @forge/bmad-interfaces/event-bus
 * @fileoverview Event bus interface definitions
 * @description Interfaces for event-driven communication in B-Mad system
 */
import { BMadEventType, BMadEvent } from './types';
/**
 * Interface for event emission capabilities
 */
export interface IEventEmitter {
    /**
     * Emit an event
     * @param type - Event type
     * @param source - Event source identifier
     * @param payload - Event payload
     * @param taskId - Optional task ID associated with event
     * @param metadata - Optional additional metadata
     * @returns Event ID
     */
    emitEvent<T = any>(type: BMadEventType, source: string, payload: T, taskId?: string, metadata?: Record<string, any>): string;
    /**
     * Emit multiple events as a batch
     * @param events - Array of events to emit
     * @returns Array of event IDs
     */
    emitBatch?(events: Omit<BMadEvent, 'id' | 'timestamp'>[]): string[];
}
/**
 * Interface for event subscription capabilities
 */
export interface IEventSubscriber {
    /**
     * Subscribe to events of a specific type
     * @param eventType - Type of events to subscribe to
     * @param handler - Event handler function
     * @param filter - Optional filter for events
     * @returns Subscription ID
     */
    subscribe<T = any>(eventType: BMadEventType | BMadEventType[], handler: (event: BMadEvent<T>) => void | Promise<void>, filter?: (event: BMadEvent<T>) => boolean): string;
    /**
     * Unsubscribe from events
     * @param subscriptionId - Subscription to cancel
     * @returns Success status
     */
    unsubscribe(subscriptionId: string): boolean;
    /**
     * Unsubscribe all handlers for a specific event type
     * @param eventType - Event type to clear
     * @returns Number of subscriptions removed
     */
    unsubscribeAll?(eventType: BMadEventType): number;
}
/**
 * Complete event bus interface combining emission and subscription
 */
export interface IEventBus extends IEventEmitter, IEventSubscriber {
    /**
     * Get event history
     * @param filter - Optional filter criteria
     * @param limit - Maximum number of events to return
     * @returns Array of historical events
     */
    getEventHistory?(filter?: Partial<BMadEvent>, limit?: number): BMadEvent[];
    /**
     * Clear event history
     * @param before - Optional timestamp to clear events before
     * @returns Number of events cleared
     */
    clearEventHistory?(before?: number): number;
    /**
     * Get current subscription count
     * @param eventType - Optional event type to filter by
     * @returns Number of active subscriptions
     */
    getSubscriptionCount?(eventType?: BMadEventType): number;
}
//# sourceMappingURL=event-bus.interface.d.ts.map