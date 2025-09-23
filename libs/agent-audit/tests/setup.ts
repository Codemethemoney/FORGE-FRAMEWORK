/**
 * Test setup file for Audit Agent
 */

import { vi } from 'vitest';

// Mock console methods during tests
global.console = {
  ...console,
  log: vi.fn(),
  error: vi.fn(),
  warn: vi.fn(),
  info: vi.fn(),
  debug: vi.fn(),
};

// Mock timers
vi.useFakeTimers();

// Set test environment variables
process.env.NODE_ENV = 'test';
process.env.AUDIT_CACHE_DIR = '/tmp/forge-audit-cache';
process.env.AUDIT_REPORT_DIR = '/tmp/forge-audit-reports';

// Mock external dependencies that might not be available in test
vi.mock('eslint', () => ({
  ESLint: vi.fn().mockImplementation(() => ({
    lintText: vi.fn().mockResolvedValue([{
      messages: [],
      errorCount: 0,
      warningCount: 0,
    }]),
    lintFiles: vi.fn().mockResolvedValue([]),
  })),
}));

vi.mock('typescript', () => ({
  createProgram: vi.fn(),
  createSourceFile: vi.fn(),
  getPreEmitDiagnostics: vi.fn().mockReturnValue([]),
  flattenDiagnosticMessageText: vi.fn((text) => text),
  forEachChild: vi.fn(),
  SyntaxKind: {
    SourceFile: 1,
    IfStatement: 2,
    ForStatement: 3,
    WhileStatement: 4,
    DoStatement: 5,
    ConditionalExpression: 6,
  },
  ScriptTarget: {
    Latest: 99,
  },
  DiagnosticCategory: {
    Error: 1,
    Warning: 0,
    Suggestion: 2,
    Message: 3,
  },
}));

// Setup test utilities
export const createMockFinding = (overrides = {}) => ({
  id: 'test-finding',
  type: 'static-analysis',
  category: 'code-smell',
  severity: 'medium',
  rule: 'test-rule',
  message: 'Test finding',
  location: {
    file: 'test.ts',
    line: 1,
    column: 1,
  },
  ...overrides,
});

export const createMockTask = (overrides = {}) => ({
  id: 'test-task',
  type: 'audit',
  name: 'Test Task',
  status: 'pending',
  priority: 1,
  config: {
    types: ['static-analysis'],
    severity: ['high', 'medium', 'low'],
    reporters: ['console'],
  },
  target: 'test.ts',
  createdAt: Date.now(),
  updatedAt: Date.now(),
  ...overrides,
});

export const createMockReport = (overrides = {}) => ({
  id: 'test-report',
  timestamp: Date.now(),
  duration: 1000,
  config: {
    types: ['static-analysis'],
    severity: ['high', 'medium', 'low'],
  },
  findings: [],
  metrics: {
    complexity: { cyclomatic: 10, cognitive: 15 },
    maintainability: { index: 85, rating: 'B' },
  },
  summary: {
    totalFindings: 0,
    bySeverity: {},
    byCategory: {},
    byType: {},
    filesAnalyzed: 1,
    linesAnalyzed: 100,
    autoFixAvailable: 0,
  },
  recommendations: [],
  passed: true,
  score: 100,
  ...overrides,
});

// Cleanup after tests
afterEach(() => {
  vi.clearAllMocks();
});

afterAll(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});
