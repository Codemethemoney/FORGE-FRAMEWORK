/**
 * @fileoverview Main entry point for the Agent Communication System
 * @module @forge/agent-communication
 * @version 1.0.0
 */

// Export types
export * from './types';

// Export message bus
export { MessageBus } from './bus/message-bus';

// Export queue
export { MessageQueue, QueueConfig } from './queue/message-queue';

// Export router
export { MessageRouter, Route, RoutingEntry } from './router/message-router';

// Export transports
export { Transport, TransportStats } from './transport/base';
export { InMemoryTransport } from './transport/in-memory';

// Export serialization
export { MessageSerializer, SerializerConfig, SerializationStats } from './serialization/message-serializer';

// Export resilience
export { CircuitBreaker, CircuitBreakerConfig, CircuitState, CircuitMetrics } from './resilience/circuit-breaker';

// Export monitoring
export { MetricsCollector, MetricsConfig } from './monitoring/metrics-collector';

// Export communication patterns
export { RequestResponsePattern, RequestOptions, ResponseOptions } from './patterns/request-response';
export { PubSubPattern, PublishOptions, TopicStats } from './patterns/pub-sub';

// Export factory function for creating communication system
import { MessageBus } from './bus/message-bus';
import { RequestResponsePattern } from './patterns/request-response';
import { PubSubPattern } from './patterns/pub-sub';
import { MessageBusConfig, TransportType } from './types';

/**
 * Communication system factory options
 */
export interface CommunicationSystemOptions {
  /** Message bus configuration */
  busConfig?: Partial<MessageBusConfig>;
  /** Enable request-response pattern */
  enableRequestResponse?: boolean;
  /** Enable pub-sub pattern */
  enablePubSub?: boolean;
  /** Auto-start the system */
  autoStart?: boolean;
}

/**
 * Complete communication system
 */
export interface CommunicationSystem {
  /** Message bus instance */
  bus: MessageBus;
  /** Request-response pattern */
  requestResponse?: RequestResponsePattern;
  /** Pub-sub pattern */
  pubSub?: PubSubPattern;
  /** Start the system */
  start: () => Promise<void>;
  /** Stop the system */
  stop: () => Promise<void>;
}

/**
 * Create a complete communication system
 */
export async function createCommunicationSystem(
  options: CommunicationSystemOptions = {}
): Promise<CommunicationSystem> {
  // Default configuration
  const defaultConfig: MessageBusConfig = {
    transport: {
      type: TransportType.IN_MEMORY,
      serialization: 'json'
    },
    router: {
      strategy: 'round-robin',
      circuitBreaker: {
        enabled: true,
        threshold: 5,
        timeout: 60000,
        resetTimeout: 30000
      }
    },
    queue: {
      maxSize: 10000,
      strategy: 'priority',
      persistent: false
    },
    monitoring: {
      enabled: true,
      metricsInterval: 5000,
      tracingEnabled: false
    }
  };
  
  // Merge configurations
  const config: MessageBusConfig = {
    ...defaultConfig,
    ...options.busConfig,
    transport: {
      ...defaultConfig.transport,
      ...options.busConfig?.transport
    },
    router: {
      ...defaultConfig.router,
      ...options.busConfig?.router
    },
    queue: {
      ...defaultConfig.queue,
      ...options.busConfig?.queue
    },
    monitoring: {
      ...defaultConfig.monitoring,
      ...options.busConfig?.monitoring
    }
  };
  
  // Create message bus
  const bus = new MessageBus(config);
  
  // Create patterns if enabled
  const requestResponse = options.enableRequestResponse !== false
    ? new RequestResponsePattern(bus)
    : undefined;
  
  const pubSub = options.enablePubSub !== false
    ? new PubSubPattern(bus)
    : undefined;
  
  // Create system object
  const system: CommunicationSystem = {
    bus,
    requestResponse,
    pubSub,
    start: async () => {
      await bus.start();
    },
    stop: async () => {
      await bus.stop();
    }
  };
  
  // Auto-start if configured
  if (options.autoStart) {
    await system.start();
  }
  
  return system;
}

// Default export
export default {
  createCommunicationSystem
};
