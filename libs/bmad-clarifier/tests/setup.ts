/**
 * @file setup.ts
 * @description Test setup and configuration
 * @version 1.0.0
 */

import { TextEncoder, TextDecoder } from 'util';

// Setup global text encoder/decoder for tests
global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder as any;

// Mock console methods to reduce noise
const originalConsoleError = console.error;
const originalConsoleWarn = console.warn;

beforeAll(() => {
  // Suppress console errors and warnings in tests
  console.error = jest.fn();
  console.warn = jest.fn();
});

afterAll(() => {
  // Restore console methods
  console.error = originalConsoleError;
  console.warn = originalConsoleWarn;
});

// Mock timers for controlled testing
jest.useFakeTimers();

// Mock file system for persistence tests
jest.mock('fs/promises', () => ({
  readFile: jest.fn(),
  writeFile: jest.fn(),
  mkdir: jest.fn(),
  readdir: jest.fn(),
  unlink: jest.fn()
}));

// Export test utilities
export const mockQuestion = (overrides = {}) => ({
  id: 'test-question-1',
  text: 'Test question?',
  category: 'functional',
  priority: 'high',
  answerType: 'text',
  required: true,
  order: 0,
  ...overrides
});

export const mockSession = (overrides = {}) => ({
  id: 'test-session-1',
  promptId: 'test-prompt-1',
  originalPrompt: 'Build me a dashboard',
  state: 'initialized',
  startTime: new Date(),
  lastUpdateTime: new Date(),
  ambiguityAnalysis: {
    vaguenessScore: 0.7,
    ambiguityLevel: 'high',
    missingRequirements: ['functionality', 'user_context'],
    ambiguousTerms: [],
    assumptions: [],
    clarificationNeeded: true,
    estimatedQuestions: 5,
    confidence: 0.3,
    suggestions: [],
    domainHints: ['web_app'],
    complexity: 'medium',
    metadata: {
      wordCount: 4,
      sentenceCount: 1,
      technicalTerms: ['dashboard'],
      entities: [],
      sentiment: 0,
      language: 'en'
    }
  },
  detectedDomain: 'web_app',
  questions: [],
  answers: [],
  skippedQuestions: [],
  requirements: {
    functional: [],
    nonFunctional: [],
    constraints: [],
    successCriteria: [],
    userContext: {
      targetUsers: [],
      userExpertise: 'intermediate'
    },
    technicalContext: {},
    businessContext: {},
    confidence: 0,
    completeness: 0
  },
  metrics: {
    totalQuestions: 0,
    answeredQuestions: 0,
    clarificationRounds: 0,
    confidenceProgression: [0.3]
  },
  isActive: true,
  isPaused: false,
  canResume: true,
  ...overrides
});

export const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
