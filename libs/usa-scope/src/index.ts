/**
 * USA-Scope Library - Main Exports
 * Scope boundary calculation and enforcement for US-A contracts
 */

// Core types
export * from './types';

// Main calculator
export { ScopeCalculator } from './calculator';

// Analyzers
export { DiffAnalyzer } from './analyzers/diff-analyzer';
export { ComplexityAnalyzer } from './analyzers/complexity-analyzer';
export { GitAnalyzer } from './analyzers/git-analyzer';

// Pattern matching
export { PatternMatcher } from './patterns/pattern-matcher';

// Boundary enforcement
export { BoundaryEnforcer } from './boundaries/boundary-enforcer';

// Version
export const VERSION = '1.0.0';

// Default configurations
export const DEFAULT_SCOPE_BOUNDARY = {
  maxFiles: 100,
  maxLines: 10000,
  maxSize: 10 * 1024 * 1024, // 10MB
  maxComplexity: 500,
  maxDepth: 10,
  strictMode: false
};

export const DEFAULT_SCOPE_CONTEXT = {
  workingDirectory: process.cwd(),
  ignorePatterns: [
    'node_modules/**',
    '.git/**',
    '*.log',
    '.DS_Store',
    'dist/**',
    'build/**',
    'coverage/**'
  ],
  includeHidden: false,
  followSymlinks: false,
  cacheEnabled: true
};

export const DEFAULT_VALIDATION_OPTIONS = {
  strict: false,
  parallel: true,
  timeout: 30000,
  maxDepth: 10,
  includeTests: true,
  includeDocs: false
};
