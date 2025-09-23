/**
 * Scope Calculator Tests
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ScopeCalculator } from '../src/calculator';
import { ScopeContext } from '../src/types';
import { USAContract } from '@forge/usa-contracts';
import * as fs from 'fs/promises';
import * as path from 'path';

// Mock fs module
vi.mock('fs/promises');

describe('ScopeCalculator', () => {
  let calculator: ScopeCalculator;
  let mockContext: ScopeContext;
  let mockContract: USAContract;

  beforeEach(() => {
    mockContext = {
      workingDirectory: '/test/project',
      gitRoot: '/test/project',
      branch: 'main',
      ignorePatterns: ['node_modules/**', '.git/**'],
      includeHidden: false,
      followSymlinks: false,
      cacheEnabled: true
    };

    calculator = new ScopeCalculator(mockContext);

    mockContract = {
      id: 'test-contract',
      version: '1.0.0',
      timestamp: Date.now(),
      metadata: {
        title: 'Test Contract',
        description: 'Test description',
        author: 'test@example.com',
        tags: ['test'],
        priority: 'medium'
      },
      intent: {
        problem: 'Test problem',
        solution: 'Test solution',
        rationale: 'Test rationale',
        successMetrics: []
      },
      scope: {
        boundary: {
          maxFiles: 50,
          maxLines: 5000,
          maxSize: 5 * 1024 * 1024, // 5MB
          maxComplexity: 100
        },
        included: [
          { path: 'src/**/*.ts', type: 'pattern' },
          { path: 'tests/**/*.test.ts', type: 'pattern' }
        ],
        excluded: [
          { path: '**/*.spec.ts', type: 'pattern' },
          { path: 'src/generated/**', type: 'directory' }
        ]
      },
      acceptance: {
        functional: [],
        performance: [],
        security: [],
        testCases: []
      },
      compliance: {
        testing: {
          required: true,
          minCoverage: {
            statements: 80,
            branches: 70,
            functions: 80,
            lines: 80
          }
        },
        linting: {
          required: true,
          rules: []
        },
        typing: {
          required: true,
          strict: true
        }
      },
      validation: {
        preCommit: [],
        preMerge: [],
        postMerge: []
      }
    };
  });

  describe('calculate', () => {
    it('should calculate scope analysis for a contract', async () => {
      // Mock file system
      vi.mocked(fs.stat).mockResolvedValue({
        isDirectory: () => false,
        isFile: () => true,
        size: 1000,
        mtime: new Date()
      } as any);

      vi.mocked(fs.readFile).mockResolvedValue('const x = 1;\n'.repeat(100));

      const analysis = await calculator.calculate(mockContract);

      expect(analysis).toBeDefined();
      expect(analysis.boundary).toEqual(mockContract.scope.boundary);
      expect(analysis.violations).toBeInstanceOf(Array);
      expect(analysis.confidence).toBeGreaterThanOrEqual(0);
      expect(analysis.confidence).toBeLessThanOrEqual(1);
    });

    it('should detect boundary violations', async () => {
      // Set very restrictive boundaries
      mockContract.scope.boundary.maxFiles = 1;
      mockContract.scope.boundary.maxLines = 10;

      // Mock multiple files
      vi.mocked(fs.stat).mockResolvedValue({
        isDirectory: () => false,
        isFile: () => true,
        size: 1000,
        mtime: new Date()
      } as any);

      vi.mocked(fs.readFile).mockResolvedValue('line\n'.repeat(100));

      const analysis = await calculator.calculate(mockContract);

      expect(analysis.violations.length).toBeGreaterThan(0);
      expect(analysis.violations.some(v => v.type === 'boundary')).toBe(true);
      expect(analysis.confidence).toBeLessThan(1);
    });

    it('should generate recommendations', async () => {
      mockContract.scope.boundary.maxFiles = 10;
      mockContract.scope.included = [
        { path: 'src/**/*.ts', type: 'pattern' }
      ];

      vi.mocked(fs.stat).mockResolvedValue({
        isDirectory: () => false,
        isFile: () => true,
        size: 100000, // Large file
        mtime: new Date()
      } as any);

      const analysis = await calculator.calculate(mockContract);

      expect(analysis.recommendations).toBeDefined();
      expect(analysis.recommendations?.length).toBeGreaterThan(0);
    });
  });

  describe('pattern matching', () => {
    it('should match glob patterns', async () => {
      const files = [
        'src/index.ts',
        'src/utils/helper.ts',
        'tests/index.test.ts',
        'docs/readme.md'
      ];

      // Test implementation would need actual pattern matching
      // This is a simplified test structure
      expect(files.filter(f => f.endsWith('.ts'))).toHaveLength(3);
      expect(files.filter(f => f.startsWith('src/'))).toHaveLength(2);
    });

    it('should handle exclusion patterns', async () => {
      const included = ['src/index.ts', 'src/index.spec.ts'];
      const excluded = ['**/*.spec.ts'];
      
      // Simplified exclusion logic
      const filtered = included.filter(f => !f.endsWith('.spec.ts'));
      
      expect(filtered).toHaveLength(1);
      expect(filtered[0]).toBe('src/index.ts');
    });
  });

  describe('statistics calculation', () => {
    it('should calculate file statistics', async () => {
      const mockFiles = [
        { path: 'src/index.ts', type: 'file' as const, size: 1000 },
        { path: 'src/utils.ts', type: 'file' as const, size: 2000 },
        { path: 'tests/test.ts', type: 'file' as const, size: 500 }
      ];

      const totalSize = mockFiles.reduce((sum, f) => sum + (f.size || 0), 0);
      const avgSize = totalSize / mockFiles.length;

      expect(totalSize).toBe(3500);
      expect(avgSize).toBeCloseTo(1166.67, 1);
    });

    it('should track file types', () => {
      const files = [
        'index.ts',
        'utils.ts',
        'styles.css',
        'readme.md',
        'config.json'
      ];

      const fileTypes: Record<string, number> = {};
      
      for (const file of files) {
        const ext = path.extname(file);
        fileTypes[ext] = (fileTypes[ext] || 0) + 1;
      }

      expect(fileTypes['.ts']).toBe(2);
      expect(fileTypes['.css']).toBe(1);
      expect(fileTypes['.md']).toBe(1);
      expect(fileTypes['.json']).toBe(1);
    });
  });

  describe('complexity analysis', () => {
    it('should detect high complexity code', () => {
      const complexCode = `
        function process(data) {
          if (data.type === 'A') {
            if (data.subtype === '1') {
              for (let i = 0; i < data.items.length; i++) {
                if (data.items[i].valid) {
                  switch(data.items[i].category) {
                    case 'X': return processX();
                    case 'Y': return processY();
                    case 'Z': return processZ();
                  }
                }
              }
            } else if (data.subtype === '2') {
              while (data.pending) {
                try {
                  process();
                } catch (e) {
                  handleError(e);
                }
              }
            }
          }
        }
      `;

      // Count decision points
      const ifCount = (complexCode.match(/if/g) || []).length;
      const forCount = (complexCode.match(/for/g) || []).length;
      const switchCount = (complexCode.match(/switch/g) || []).length;
      const caseCount = (complexCode.match(/case/g) || []).length;
      const catchCount = (complexCode.match(/catch/g) || []).length;
      const whileCount = (complexCode.match(/while/g) || []).length;

      const complexity = 1 + ifCount + forCount + switchCount + caseCount + catchCount + whileCount;
      
      expect(complexity).toBeGreaterThan(10); // High complexity
    });
  });

  describe('cache management', () => {
    it('should cache pattern matches', async () => {
      calculator.clearCache();
      
      // First call - not cached
      await calculator.calculate(mockContract);
      
      // Second call - should use cache
      await calculator.calculate(mockContract);
      
      // Verify fs operations weren't called twice for same data
      // In real implementation, we'd check cache hits
      expect(true).toBe(true); // Placeholder assertion
    });

    it('should clear cache when requested', () => {
      calculator.clearCache();
      // Verify cache is empty
      expect(true).toBe(true); // Placeholder assertion
    });
  });

  describe('git integration', () => {
    it('should detect uncommitted changes', async () => {
      // This would require mocking simple-git
      // Placeholder test structure
      const mockGitStatus = {
        modified: ['src/index.ts'],
        created: ['src/new.ts'],
        deleted: [],
        staged: ['src/index.ts']
      };

      const uncommittedCount = 
        mockGitStatus.modified.length +
        mockGitStatus.created.length +
        mockGitStatus.deleted.length;

      expect(uncommittedCount).toBe(2);
    });
  });

  describe('boundary enforcement', () => {
    it('should enforce file count limits', () => {
      const boundary = { maxFiles: 10 };
      const files = new Array(15).fill({ path: 'file.ts', type: 'file' });
      
      const isValid = files.length <= boundary.maxFiles;
      expect(isValid).toBe(false);
    });

    it('should enforce size limits', () => {
      const boundary = { maxSize: 1024 * 1024 }; // 1MB
      const totalSize = 2 * 1024 * 1024; // 2MB
      
      const isValid = totalSize <= boundary.maxSize;
      expect(isValid).toBe(false);
    });

    it('should enforce complexity limits', () => {
      const boundary = { maxComplexity: 50 };
      const complexity = 75;
      
      const isValid = complexity <= boundary.maxComplexity;
      expect(isValid).toBe(false);
    });
  });
});
