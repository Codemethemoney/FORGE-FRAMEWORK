/**
 * @fileoverview Request-Response communication pattern
 * @module @forge/agent-communication/patterns
 * @version 1.0.0
 */

import { nanoid } from 'nanoid';
import { MessageBus } from '../bus/message-bus';
import {
  AgentMessage,
  AgentType,
  MessageType,
  Priority,
  Context
} from '../types';

/**
 * Request options
 */
export interface RequestOptions {
  /** Request timeout in ms */
  timeout?: number;
  /** Priority level */
  priority?: Priority;
  /** Context override */
  context?: Partial<Context>;
  /** Retry configuration */
  retry?: {
    attempts: number;
    backoff: 'linear' | 'exponential';
    delay: number;
  };
}

/**
 * Response options
 */
export interface ResponseOptions {
  /** Response priority */
  priority?: Priority;
  /** Include original request */
  includeRequest?: boolean;
}

/**
 * Request-Response pattern implementation
 */
export class RequestResponsePattern {
  private readonly bus: MessageBus;
  private readonly pendingRequests: Map<string, {
    request: AgentMessage;
    resolve: (response: any) => void;
    reject: (error: Error) => void;
    timeout: NodeJS.Timeout;
    retries: number;
  }>;

  constructor(bus: MessageBus) {
    this.bus = bus;
    this.pendingRequests = new Map();
    
    // Subscribe to responses
    this.setupResponseHandler();
  }

  /**
   * Setup response handler
   */
  private setupResponseHandler(): void {
    this.bus.subscribe('RESPONSE', async (message: AgentMessage) => {
      if (message.type === MessageType.RESPONSE && message.replyTo) {
        const pending = this.pendingRequests.get(message.replyTo);
        
        if (pending) {
          clearTimeout(pending.timeout);
          this.pendingRequests.delete(message.replyTo);
          pending.resolve(message.payload);
        }
      }
    });
  }

  /**
   * Send a request and wait for response
   */
  public async request<TRequest = any, TResponse = any>(
    from: AgentType,
    to: AgentType,
    payload: TRequest,
    options: RequestOptions = {}
  ): Promise<TResponse> {
    const requestId = nanoid();
    const timeout = options.timeout ?? 30000;
    
    // Create request message
    const request: AgentMessage<TRequest> = {
      id: requestId,
      from,
      to,
      type: MessageType.REQUEST,
      priority: options.priority ?? Priority.MEDIUM,
      payload,
      context: {
        correlationId: nanoid(),
        ...options.context
      } as Context,
      timestamp: Date.now(),
      ttl: timeout,
      maxRetries: options.retry?.attempts ?? 3
    };
    
    return new Promise((resolve, reject) => {
      // Setup timeout
      const timeoutHandle = setTimeout(() => {
        this.pendingRequests.delete(requestId);
        reject(new Error(`Request timeout after ${timeout}ms`));
      }, timeout);
      
      // Store pending request
      this.pendingRequests.set(requestId, {
        request,
        resolve,
        reject,
        timeout: timeoutHandle,
        retries: 0
      });
      
      // Send request
      this.sendRequest(request, options);
    });
  }

  /**
   * Send request with retry logic
   */
  private async sendRequest(
    request: AgentMessage,
    options: RequestOptions
  ): Promise<void> {
    try {
      await this.bus.send(request);
    } catch (error) {
      const pending = this.pendingRequests.get(request.id);
      
      if (pending && options.retry && pending.retries < options.retry.attempts) {
        pending.retries++;
        
        // Calculate delay
        const delay = options.retry.backoff === 'exponential'
          ? options.retry.delay * Math.pow(2, pending.retries - 1)
          : options.retry.delay * pending.retries;
        
        // Retry after delay
        setTimeout(() => {
          this.sendRequest(request, options);
        }, delay);
      } else {
        // Max retries exceeded or no retry config
        if (pending) {
          clearTimeout(pending.timeout);
          this.pendingRequests.delete(request.id);
          pending.reject(error as Error);
        }
      }
    }
  }

  /**
   * Send a response to a request
   */
  public async respond<TResponse = any>(
    request: AgentMessage,
    payload: TResponse,
    options: ResponseOptions = {}
  ): Promise<void> {
    // Create response message
    const response: AgentMessage<TResponse> = {
      id: nanoid(),
      from: request.to as AgentType, // Swap from/to
      to: request.from,
      type: MessageType.RESPONSE,
      priority: options.priority ?? request.priority,
      payload: options.includeRequest ? { request: request.payload, response: payload } as any : payload,
      context: request.context,
      timestamp: Date.now(),
      replyTo: request.id
    };
    
    // Send response
    await this.bus.send(response);
  }

  /**
   * Handle a request with a handler function
   */
  public onRequest<TRequest = any, TResponse = any>(
    agent: AgentType,
    handler: (request: TRequest, message: AgentMessage<TRequest>) => Promise<TResponse> | TResponse
  ): void {
    this.bus.subscribe('REQUEST', async (message: AgentMessage<TRequest>) => {
      if (message.type === MessageType.REQUEST && message.to === agent) {
        try {
          const response = await handler(message.payload, message);
          await this.respond(message, response);
        } catch (error) {
          await this.respondWithError(message, error as Error);
        }
      }
    });
  }

  /**
   * Respond with an error
   */
  private async respondWithError(
    request: AgentMessage,
    error: Error
  ): Promise<void> {
    const errorResponse: AgentMessage = {
      id: nanoid(),
      from: request.to as AgentType,
      to: request.from,
      type: MessageType.ERROR,
      priority: Priority.HIGH,
      payload: {
        error: {
          message: error.message,
          stack: error.stack,
          code: (error as any).code ?? 'UNKNOWN_ERROR'
        }
      },
      context: request.context,
      timestamp: Date.now(),
      replyTo: request.id
    };
    
    await this.bus.send(errorResponse);
  }

  /**
   * Cancel a pending request
   */
  public cancel(requestId: string): boolean {
    const pending = this.pendingRequests.get(requestId);
    
    if (pending) {
      clearTimeout(pending.timeout);
      this.pendingRequests.delete(requestId);
      pending.reject(new Error('Request cancelled'));
      return true;
    }
    
    return false;
  }

  /**
   * Cancel all pending requests
   */
  public cancelAll(): void {
    for (const [id, pending] of this.pendingRequests) {
      clearTimeout(pending.timeout);
      pending.reject(new Error('All requests cancelled'));
    }
    
    this.pendingRequests.clear();
  }

  /**
   * Get pending request count
   */
  public getPendingCount(): number {
    return this.pendingRequests.size;
  }

  /**
   * Get pending request IDs
   */
  public getPendingIds(): string[] {
    return Array.from(this.pendingRequests.keys());
  }
}
