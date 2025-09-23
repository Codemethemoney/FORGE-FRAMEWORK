/**
 * @fileoverview Test setup and configuration
 */

import { beforeAll, afterEach, afterAll } from 'vitest';

// Global test setup
beforeAll(() => {
  // Set test environment
  process.env.NODE_ENV = 'test';
  
  // Suppress console logs in tests
  console.log = () => {};
  console.info = () => {};
  console.warn = () => {};
  
  // Keep console.error for debugging
});

// Clean up after each test
afterEach(() => {
  // Clear all timers
  vi.clearAllTimers();
  
  // Clear all mocks
  vi.clearAllMocks();
});

// Global cleanup
afterAll(() => {
  // Final cleanup
  vi.restoreAllMocks();
});