/**
 * @fileoverview Communication Channel for inter-agent messaging
 * @module @forge/agent-core/communication
 * @version 1.0.0
 * @license MIT
 */
import { EventEmitter } from 'events';
import { AgentMessage, ICommunicationChannel, MessageType } from '../types';
/**
 * Message broker for handling inter-agent communication
 */
export declare class MessageBroker extends EventEmitter implements ICommunicationChannel {
    private readonly subscriptions;
    private readonly messageQueue;
    private readonly messageHistory;
    private readonly maxHistorySize;
    private readonly maxQueueSize;
    private readonly pendingResponses;
    constructor(options?: {
        maxHistorySize?: number;
        maxQueueSize?: number;
    });
    /**
     * Send a message to a specific agent
     */
    send(message: AgentMessage): Promise<void>;
    /**
     * Broadcast a message to all agents
     */
    broadcast(message: AgentMessage): Promise<void>;
    /**
     * Subscribe to messages for an agent
     */
    subscribe(agentId: string, handler: (message: AgentMessage) => void): void;
    /**
     * Unsubscribe an agent from messages
     */
    unsubscribe(agentId: string): void;
    /**
     * Send a request and wait for response
     */
    request(message: Omit<AgentMessage, 'id' | 'timestamp'>, timeout?: number): Promise<AgentMessage>;
    /**
     * Send a response to a request
     */
    respond(originalMessage: AgentMessage, responseData: unknown): Promise<void>;
    /**
     * Get message history
     */
    getHistory(filter?: {
        from?: string;
        to?: string;
        type?: MessageType;
        startTime?: number;
        endTime?: number;
    }): AgentMessage[];
    /**
     * Clear message history
     */
    clearHistory(): void;
    /**
     * Get queue size for an agent
     */
    getQueueSize(agentId: string): number;
    /**
     * Get total queue size
     */
    getTotalQueueSize(): number;
    /**
     * Get statistics
     */
    getStats(): {
        subscriberCount: number;
        queuedMessages: number;
        historySize: number;
        pendingResponses: number;
        messagesByType: Record<string, number>;
        messagesByPriority: Record<string, number>;
    };
    /**
     * Validate a message
     */
    private validateMessage;
    /**
     * Deliver a message to a handler
     */
    private deliverMessage;
    /**
     * Queue a message for later delivery
     */
    private queueMessage;
    /**
     * Add message to history
     */
    private addToHistory;
    /**
     * Clear all data
     */
    clear(): void;
}
export declare const messageBroker: MessageBroker;
//# sourceMappingURL=message-broker.d.ts.map