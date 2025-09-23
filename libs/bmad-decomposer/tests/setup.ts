/**
 * Jest Test Setup
 * @module bmad-decomposer/tests/setup
 */

// Increase timeout for complex decomposition tests
jest.setTimeout(30000);

// Mock performance.now() for consistent benchmarking
if (typeof performance === 'undefined') {
  global.performance = {
    now: () => Date.now(),
  } as any;
}

// Setup test environment
beforeAll(() => {
  console.log('🧪 B-Mad Decomposer Test Suite');
});

// Cleanup after tests
afterAll(() => {
  // Clean up any resources if needed
});

// Global test utilities
global.testUtils = {
  /**
   * Create a delay for async testing
   */
  delay: (ms: number) => new Promise(resolve => setTimeout(resolve, ms)),
  
  /**
   * Generate random string
   */
  randomString: (length: number = 10) => {
    const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
    let result = '';
    for (let i = 0; i < length; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  },

  /**
   * Deep clone object
   */
  deepClone: <T>(obj: T): T => {
    return JSON.parse(JSON.stringify(obj));
  }
};

declare global {
  var testUtils: {
    delay: (ms: number) => Promise<void>;
    randomString: (length?: number) => string;
    deepClone: <T>(obj: T) => T;
  };
}
