import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  test: {
    // Test environment
    environment: 'node',
    
    // Global test configuration
    globals: true,
    
    // Coverage configuration
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html', 'lcov'],
      exclude: [
        'node_modules/',
        'dist/',
        'build/',
        '.nx/',
        '**/*.config.ts',
        '**/*.config.js',
        '**/index.ts',
        '**/*.interface.ts',
        '**/*.type.ts',
        '**/*.mock.ts',
        '**/*.fixture.ts',
      ],
      thresholds: {
        lines: 95,
        functions: 95,
        branches: 95,
        statements: 95,
      },
    },
    
    // Test file patterns
    include: [
      'libs/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts}',
      'apps/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts}',
    ],
    
    // Exclude patterns
    exclude: [
      'node_modules',
      'dist',
      '.idea',
      '.git',
      '.cache',
      'build',
      '.nx',
    ],
    
    // Timeout configuration
    testTimeout: 10000,
    hookTimeout: 10000,
    
    // Threading
    threads: true,
    maxThreads: 4,
    minThreads: 1,
    
    // Reporter configuration
    reporters: ['default', 'json', 'html'],
    outputFile: {
      json: './test-results/vitest-results.json',
      html: './test-results/index.html',
    },
    
    // Watch mode configuration
    watchExclude: ['**/node_modules/**', '**/dist/**', '**/build/**'],
    
    // Setup files
    setupFiles: ['./test/setup.ts'],
    
    // Mock configuration
    clearMocks: true,
    restoreMocks: true,
    mockReset: true,
    
    // Benchmark configuration
    benchmark: {
      include: ['**/*.bench.ts'],
      exclude: ['node_modules'],
    },
  },
  
  // Resolve configuration
  resolve: {
    alias: {
      '@forge': path.resolve(__dirname, './libs'),
      '@apps': path.resolve(__dirname, './apps'),
      '@test': path.resolve(__dirname, './test'),
    },
  },
  
  // Define configuration for environment variables
  define: {
    'process.env.NODE_ENV': JSON.stringify(process.env.NODE_ENV || 'test'),
  },
});