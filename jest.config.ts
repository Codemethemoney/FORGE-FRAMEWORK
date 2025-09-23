import type { Config } from 'jest';

const config: Config = {
  // Use the preset configuration
  preset: './jest.preset.js',
  
  // Display name for this project
  displayName: 'forge-framework',
  
  // Root directory
  rootDir: '.',
  
  // Projects configuration for monorepo
  projects: [
    '<rootDir>/apps/*',
    '<rootDir>/libs/*',
  ],
  
  // Coverage configuration
  collectCoverageFrom: [
    'libs/**/src/**/*.ts',
    'apps/**/src/**/*.ts',
    '!**/*.d.ts',
    '!**/node_modules/**',
    '!**/dist/**',
    '!**/build/**',
    '!**/*.config.ts',
    '!**/index.ts',
  ],
  
  // Coverage directory
  coverageDirectory: '<rootDir>/coverage',
  
  // Test environment
  testEnvironment: 'node',
  
  // Setup files
  setupFilesAfterEnv: ['<rootDir>/test/setup.ts'],
  
  // Module name mapper for path aliases
  moduleNameMapper: {
    '^@forge/(.*)$': '<rootDir>/libs/$1/src',
    '^@apps/(.*)$': '<rootDir>/apps/$1/src',
  },
  
  // Transform ignore patterns
  transformIgnorePatterns: [
    'node_modules/(?!(.*\\.mjs$))',
  ],
  
  // Test match patterns
  testMatch: [
    '**/tests/**/*.test.ts',
    '**/tests/**/*.spec.ts',
    '**/__tests__/**/*.test.ts',
    '**/__tests__/**/*.spec.ts',
  ],
  
  // Test timeout
  testTimeout: 10000,
  
  // Verbose output
  verbose: true,
  
  // Pass with no tests
  passWithNoTests: true,
  
  // Max workers for parallel execution
  maxWorkers: '50%',
};

export default config;