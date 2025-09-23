import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html', 'lcov'],
      exclude: [
        'node_modules/**',
        'dist/**',
        '**/*.test.ts',
        '**/*.spec.ts',
        '**/*.d.ts',
        'tests/**',
        '.github/**',
        'templates/**'
      ],
      thresholds: {
        statements: 90,
        branches: 85,
        functions: 90,
        lines: 90
      }
    },
    include: ['tests/**/*.test.ts', 'src/**/*.spec.ts'],
    exclude: ['node_modules', 'dist', '.github']
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@forge/usa-contracts': path.resolve(__dirname, '../usa-contracts/src'),
      '@forge/usa-compliance': path.resolve(__dirname, '../usa-compliance/src'),
      '@forge/usa-scope': path.resolve(__dirname, '../usa-scope/src'),
      '@forge/usa-validator': path.resolve(__dirname, '../usa-validator/src')
    }
  }
});
