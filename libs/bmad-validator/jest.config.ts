import type { Config } from 'jest';

const config: Config = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src', '<rootDir>/tests'],
  testMatch: ['**/__tests__/**/*.ts', '**/?(*.)+(spec|test).ts'],
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/**/*.d.ts',
    '!src/**/index.ts',
    '!src/**/*.test.ts',
    '!src/**/*.spec.ts',
    '!src/types/**',
    '!src/__mocks__/**',
    '!src/__tests__/**'
  ],
  coverageThreshold: {
    global: {
      branches: 90,
      functions: 92,
      lines: 95,
      statements: 94
    }
  },
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '^@forge/bmad-core$': '<rootDir>/../bmad-core/src',
    '^@forge/usa-contracts$': '<rootDir>/../usa-contracts/src',
    '^@forge/agent-core$': '<rootDir>/../agent-core/src',
    '^@forge/tcode-core$': '<rootDir>/../tcode-core/src'
  },
  setupFilesAfterEnv: ['<rootDir>/tests/setup.ts'],
  testTimeout: 10000,
  verbose: true,
  maxWorkers: '50%',
  globals: {
    'ts-jest': {
      tsconfig: {
        experimentalDecorators: true,
        emitDecoratorMetadata: true
      }
    }
  }
};

export default config;
