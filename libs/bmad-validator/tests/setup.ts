/**
 * @fileoverview Test setup for validation tests
 */

import { TextEncoder, TextDecoder } from 'util';

// Setup global test environment
global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder as any;

// Mock performance API if not available
if (typeof global.performance === 'undefined') {
  global.performance = {
    now: () => Date.now(),
    mark: () => {},
    measure: () => {},
    clearMarks: () => {},
    clearMeasures: () => {},
    getEntriesByName: () => []
  } as any;
}

// Increase test timeout for complex validation tests
jest.setTimeout(30000);

// Suppress console output during tests
beforeAll(() => {
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(console, 'debug').mockImplementation(() => {});
  jest.spyOn(console, 'info').mockImplementation(() => {});
});

afterAll(() => {
  jest.restoreAllMocks();
});
