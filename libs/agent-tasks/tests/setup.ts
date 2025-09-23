/**
 * @fileoverview Test Setup
 * @module @forge/agent-tasks/tests
 */

import { beforeAll, afterAll, beforeEach, afterEach } from 'vitest';

// Setup test environment
beforeAll(() => {
  // Set test environment variables
  process.env.NODE_ENV = 'test';
  
  // Mock timers if needed
  // vi.useFakeTimers();
});

afterAll(() => {
  // Cleanup
  // vi.useRealTimers();
});

beforeEach(() => {
  // Reset mocks before each test
  // vi.clearAllMocks();
});

afterEach(() => {
  // Cleanup after each test
});

// Global test utilities
export const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export const waitFor = async (
  condition: () => boolean,
  timeout = 5000,
  interval = 100
): Promise<void> => {
  const start = Date.now();
  
  while (!condition()) {
    if (Date.now() - start > timeout) {
      throw new Error('Timeout waiting for condition');
    }
    await delay(interval);
  }
};

export const createMockTask = (overrides = {}) => ({
  metadata: {
    id: 'test-task-' + Math.random().toString(36).substr(2, 9),
    name: 'Test Task',
    type: 'sequential',
    priority: 2,
    createdAt: new Date(),
    updatedAt: new Date(),
    version: '1.0.0',
    ...overrides
  },
  context: {
    correlationId: 'test-correlation',
    variables: new Map(),
    secrets: new Map()
  },
  options: {
    async: true,
    timeout: 5000,
    retries: 3
  },
  dependencies: {},
  payload: {}
});
