/**
 * @fileoverview Test setup and utilities
 * @module @forge/agent-memory/tests
 */

import { vi } from 'vitest';
import { EventEmitter } from 'events';

// Increase event listener limit for tests
EventEmitter.defaultMaxListeners = 20;

// Mock timers for tests
vi.useFakeTimers();

// Global test utilities
export const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export const generateTestData = (size: number = 100) => {
  const data: Record<string, any> = {};
  for (let i = 0; i < size; i++) {
    data[`key_${i}`] = {
      value: `value_${i}`,
      timestamp: Date.now(),
      metadata: {
        index: i,
        random: Math.random()
      }
    };
  }
  return data;
};

export const measureMemory = () => {
  const usage = process.memoryUsage();
  return {
    rss: Math.round(usage.rss / 1024 / 1024),
    heapTotal: Math.round(usage.heapTotal / 1024 / 1024),
    heapUsed: Math.round(usage.heapUsed / 1024 / 1024),
    external: Math.round(usage.external / 1024 / 1024)
  };
};

// Cleanup after tests
afterEach(() => {
  vi.clearAllTimers();
  vi.clearAllMocks();
});
