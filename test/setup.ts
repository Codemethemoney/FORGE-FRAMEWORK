/**
 * Test Setup Configuration
 * Shared setup for Jest and Vitest test environments
 */

// Set test environment
process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'error'; // Reduce log noise in tests

// Global test utilities
global.testUtils = {
  /**
   * Create a test timeout with cleanup
   */
  createTimeout: (ms: number): Promise<void> => {
    return new Promise(resolve => setTimeout(resolve, ms));
  },

  /**
   * Mock console methods during tests
   */
  mockConsole: () => {
    const originalConsole = { ...console };
    beforeAll(() => {
      console.log = jest.fn();
      console.error = jest.fn();
      console.warn = jest.fn();
      console.info = jest.fn();
    });
    afterAll(() => {
      console.log = originalConsole.log;
      console.error = originalConsole.error;
      console.warn = originalConsole.warn;
      console.info = originalConsole.info;
    });
  },

  /**
   * Create a test database connection
   */
  createTestDatabase: () => {
    // Mock database for tests
    return {
      connect: jest.fn().mockResolvedValue(true),
      disconnect: jest.fn().mockResolvedValue(true),
      query: jest.fn().mockResolvedValue([]),
    };
  },

  /**
   * Create a test Redis client
   */
  createTestRedis: () => {
    // Mock Redis for tests
    const store = new Map();
    return {
      get: jest.fn((key: string) => Promise.resolve(store.get(key))),
      set: jest.fn((key: string, value: any) => {
        store.set(key, value);
        return Promise.resolve('OK');
      }),
      del: jest.fn((key: string) => {
        store.delete(key);
        return Promise.resolve(1);
      }),
      flushall: jest.fn(() => {
        store.clear();
        return Promise.resolve('OK');
      }),
    };
  },
};

// Extend Jest matchers (if using Jest)
if (typeof expect !== 'undefined' && expect.extend) {
  expect.extend({
    toBeWithinRange(received: number, floor: number, ceiling: number) {
      const pass = received >= floor && received <= ceiling;
      if (pass) {
        return {
          message: () =>
            `expected ${received} not to be within range ${floor} - ${ceiling}`,
          pass: true,
        };
      } else {
        return {
          message: () =>
            `expected ${received} to be within range ${floor} - ${ceiling}`,
          pass: false,
        };
      }
    },
    
    toContainObject(received: any[], expected: object) {
      const pass = received.some(item =>
        Object.keys(expected).every(key => item[key] === expected[key])
      );
      if (pass) {
        return {
          message: () =>
            `expected array not to contain object matching ${JSON.stringify(expected)}`,
          pass: true,
        };
      } else {
        return {
          message: () =>
            `expected array to contain object matching ${JSON.stringify(expected)}`,
          pass: false,
        };
      }
    },
  });
}

// Clean up after each test
afterEach(() => {
  jest.clearAllMocks();
});

// Increase timeout for CI environments
if (process.env.CI === 'true') {
  jest.setTimeout(30000);
}

// Export for TypeScript
export {};