/**
 * @fileoverview Test setup for B-Mad Graph Management System
 */

import { jest } from '@jest/globals';

// Mock console methods to reduce noise in tests
global.console = {
  ...console,
  log: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
  info: jest.fn(),
  debug: jest.fn()
};

// Mock process.memoryUsage for performance monitoring tests
if (typeof process !== 'undefined') {
  process.memoryUsage = jest.fn(() => ({
    rss: 100000000,
    heapTotal: 50000000,
    heapUsed: 25000000,
    external: 1000000,
    arrayBuffers: 500000
  }));
}

// Add custom matchers
expect.extend({
  toBeValidGraph(received: any) {
    const pass = received && 
                  received.nodes && 
                  received.edges && 
                  received.id && 
                  received.metadata;
    
    return {
      pass,
      message: () => pass 
        ? `Expected ${received} not to be a valid graph`
        : `Expected ${received} to be a valid graph with nodes, edges, id, and metadata`
    };
  }
});

// Global test utilities
export const createMockTask = (id: string, overrides?: any) => ({
  id,
  type: 'test',
  level: 0,
  complexity: 'medium' as any,
  estimatedDuration: 1000,
  dependencies: [],
  resourceRequirements: {
    cpu: 0.5,
    memory: 0.5
  },
  ...overrides
});

export const createMockNode = (id: string, overrides?: any) => ({
  id,
  task: createMockTask(id),
  depth: 0,
  level: 0,
  inDegree: 0,
  outDegree: 0,
  metadata: {
    estimatedDuration: 1000,
    criticalPath: false,
    slack: 0,
    resourceRequirements: {},
    performance: {
      throughput: 0,
      latency: 0,
      errorRate: 0,
      successRate: 0,
      retryCount: 0
    },
    risk: {
      level: 'low' as any,
      factors: [],
      impact: 0,
      probability: 0
    }
  },
  status: 'pending' as any,
  ...overrides
});

export const createMockEdge = (source: string, target: string, overrides?: any) => ({
  id: `${source}->${target}`,
  source,
  target,
  type: 'dependency' as any,
  weight: 1,
  metadata: {
    strength: 'normal' as any,
    transferCost: 0,
    latency: 0,
    reliability: 1,
    optional: false
  },
  ...overrides
});

export const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
