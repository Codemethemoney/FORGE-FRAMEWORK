import { defineConfig } from 'vitest/config';
import { resolve } from 'path';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    setupFiles: ['./tests/setup.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html', 'lcov'],
      exclude: [
        'node_modules',
        'dist',
        '**/*.test.ts',
        '**/*.bench.ts',
        '**/types.ts',
        '**/__mocks__'
      ],
      thresholds: {
        lines: 95,
        functions: 95,
        branches: 90,
        statements: 95
      }
    },
    testTimeout: 10000,
    hookTimeout: 10000,
    isolate: true,
    threads: true,
    mockReset: true,
    restoreMocks: true,
    clearMocks: true
  },
  resolve: {
    alias: {
      '@': resolve(__dirname, './src'),
      '@forge/agent-core': resolve(__dirname, '../agent-core/src'),
      '@forge/tcode-core': resolve(__dirname, '../tcode-core/src')
    }
  }
});
