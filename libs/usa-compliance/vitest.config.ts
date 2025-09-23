import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      exclude: [
        'node_modules',
        'tests',
        '*.config.ts',
        '*.config.js',
        'dist'
      ],
      thresholds: {
        statements: 95,
        branches: 90,
        functions: 95,
        lines: 95
      }
    },
    testTimeout: 30000,
    hookTimeout: 30000
  },
  resolve: {
    alias: {
      '@forge/usa-contracts': path.resolve(__dirname, '../usa-contracts/src'),
      '@forge/usa-scope': path.resolve(__dirname, '../usa-scope/src'),
      '@forge/usa-compliance': path.resolve(__dirname, './src')
    }
  }
});
