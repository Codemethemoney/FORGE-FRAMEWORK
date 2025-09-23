/**
 * Boundary Enforcer Tests
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { BoundaryEnforcer } from '../src/boundaries/boundary-enforcer';
import { 
  ScopeBoundary, 
  ScopeItem, 
  ScopeStatistics 
} from '../src/types';

describe('BoundaryEnforcer', () => {
  let enforcer: BoundaryEnforcer;
  let mockBoundary: ScopeBoundary;
  let mockItems: ScopeItem[];
  let mockStatistics: ScopeStatistics;

  beforeEach(() => {
    enforcer = new BoundaryEnforcer();

    mockBoundary = {
      maxFiles: 50,
      maxLines: 5000,
      maxSize: 5 * 1024 * 1024, // 5MB
      maxComplexity: 100,
      maxDepth: 5,
      strictMode: false
    };

    mockItems = [
      { path: 'src/index.ts', type: 'file', size: 1000 },
      { path: 'src/utils.ts', type: 'file', size: 2000 },
      { path: 'tests/test.ts', type: 'file', size: 500 }
    ];

    mockStatistics = {
      totalFiles: 3,
      totalLines: 300,
      totalSize: 3500,
      fileTypes: { '.ts': 3 },
      complexity: 20,
      depth: 2,
      averageFileSize: 1167,
      largestFile: 'src/utils.ts',
      mostComplexFile: 'src/index.ts'
    };
  });

  describe('enforce', () => {
    it('should pass valid scope', () => {
      const result = enforcer.enforce(mockItems, mockBoundary, mockStatistics);
      
      expect(result.valid).toBe(true);
      expect(result.violations).toHaveLength(0);
      expect(result.suggestions).toHaveLength(0);
    });

    it('should detect file count violations', () => {
      mockBoundary.maxFiles = 2;
      
      const result = enforcer.enforce(mockItems, mockBoundary, mockStatistics);
      
      expect(result.valid).toBe(false);
      expect(result.violations.some(v => 
        v.type === 'boundary' && v.message.includes('files')
      )).toBe(true);
    });

    it('should detect line count violations', () => {
      mockBoundary.maxLines = 200;
      
      const result = enforcer.enforce(mockItems, mockBoundary, mockStatistics);
      
      expect(result.valid).toBe(false);
      expect(result.violations.some(v => 
        v.type === 'boundary' && v.message.includes('lines')
      )).toBe(true);
    });

    it('should detect size violations', () => {
      mockBoundary.maxSize = 3000;
      
      const result = enforcer.enforce(mockItems, mockBoundary, mockStatistics);
      
      expect(result.valid).toBe(false);
      expect(result.violations.some(v => 
        v.type === 'size'
      )).toBe(true);
    });

    it('should detect complexity violations', () => {
      mockBoundary.maxComplexity = 10;
      
      const result = enforcer.enforce(mockItems, mockBoundary, mockStatistics);
      
      expect(result.valid).toBe(true); // Warnings don't make it invalid
      expect(result.violations.some(v => 
        v.type === 'complexity' && v.severity === 'warning'
      )).toBe(true);
    });

    it('should detect depth violations', () => {
      mockBoundary.maxDepth = 1;
      
      const result = enforcer.enforce(mockItems, mockBoundary, mockStatistics);
      
      expect(result.violations.some(v => 
        v.type === 'depth'
      )).toBe(true);
    });

    it('should check allowed extensions', () => {
      mockBoundary.allowedExtensions = ['.js', '.jsx'];
      
      const result = enforcer.enforce(mockItems, mockBoundary, mockStatistics);
      
      expect(result.valid).toBe(false);
      expect(result.violations.some(v => 
        v.type === 'pattern' && v.message.includes('extensions')
      )).toBe(true);
    });

    it('should check forbidden patterns', () => {
      mockBoundary.forbiddenPatterns = ['*.test.*', '*.spec.*'];
      mockItems.push({ 
        path: 'src/utils.test.ts', 
        type: 'file', 
        size: 1000 
      });
      
      const result = enforcer.enforce(mockItems, mockBoundary, mockStatistics);
      
      expect(result.valid).toBe(false);
      expect(result.violations.some(v => 
        v.type === 'pattern' && v.message.includes('Forbidden pattern')
      )).toBe(true);
    });

    it('should detect suspicious patterns in strict mode', () => {
      mockBoundary.strictMode = true;
      mockItems.push(
        { path: 'build/output.js', type: 'file' },
        { path: '.env.local', type: 'file' },
        { path: 'temp.tmp', type: 'file' }
      );
      
      const result = enforcer.enforce(mockItems, mockBoundary, mockStatistics);
      
      expect(result.violations.some(v => 
        v.message.includes('Build artifact')
      )).toBe(true);
      expect(result.violations.some(v => 
        v.message.includes('sensitive')
      )).toBe(true);
      expect(result.violations.some(v => 
        v.message.includes('Temporary file')
      )).toBe(true);
    });
  });

  describe('canExpand', () => {
    it('should allow expansion within limits', () => {
      const additionalItems: ScopeItem[] = [
        { path: 'src/new.ts', type: 'file' }
      ];
      
      const canExpand = enforcer.canExpand(
        mockItems,
        additionalItems,
        mockBoundary,
        mockStatistics
      );
      
      expect(canExpand).toBe(true);
    });

    it('should prevent expansion beyond file limit', () => {
      mockBoundary.maxFiles = 3;
      const additionalItems: ScopeItem[] = [
        { path: 'src/new1.ts', type: 'file' },
        { path: 'src/new2.ts', type: 'file' }
      ];
      
      const canExpand = enforcer.canExpand(
        mockItems,
        additionalItems,
        mockBoundary,
        mockStatistics
      );
      
      expect(canExpand).toBe(false);
    });

    it('should prevent expansion beyond estimated size limit', () => {
      mockBoundary.maxSize = 4000;
      const additionalItems: ScopeItem[] = [
        { path: 'src/large.ts', type: 'file' }
      ];
      
      const canExpand = enforcer.canExpand(
        mockItems,
        additionalItems,
        mockBoundary,
        mockStatistics
      );
      
      expect(canExpand).toBe(false);
    });
  });

  describe('suggestBoundary', () => {
    it('should suggest boundary with buffer', () => {
      const suggested = enforcer.suggestBoundary(mockItems, mockStatistics);
      
      // Should add 20% buffer
      expect(suggested.maxFiles).toBe(Math.ceil(3 * 1.2));
      expect(suggested.maxLines).toBe(Math.ceil(300 * 1.2));
      expect(suggested.maxSize).toBe(Math.ceil(3500 * 1.2));
      expect(suggested.maxComplexity).toBe(Math.ceil(20 * 1.2));
      expect(suggested.maxDepth).toBe(4); // 2 + 2
    });
  });

  describe('calculateUtilization', () => {
    it('should calculate utilization percentages', () => {
      const utilization = enforcer.calculateUtilization(
        mockStatistics,
        mockBoundary
      );
      
      expect(utilization.files).toBe(6); // 3/50 * 100
      expect(utilization.lines).toBe(6); // 300/5000 * 100
      expect(utilization.size).toBeCloseTo(0.067, 2); // 3500/(5*1024*1024) * 100
      expect(utilization.complexity).toBe(20); // 20/100 * 100
      expect(utilization.overall).toBeGreaterThanOrEqual(0);
      expect(utilization.overall).toBeLessThanOrEqual(100);
    });

    it('should cap utilization at 100%', () => {
      mockStatistics.totalFiles = 100;
      mockBoundary.maxFiles = 50;
      
      const utilization = enforcer.calculateUtilization(
        mockStatistics,
        mockBoundary
      );
      
      expect(utilization.files).toBe(100); // Capped at 100
    });
  });

  describe('validateBoundaryConfig', () => {
    it('should validate valid configuration', () => {
      const result = enforcer.validateBoundaryConfig(mockBoundary);
      
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should detect invalid maxFiles', () => {
      mockBoundary.maxFiles = -1;
      
      const result = enforcer.validateBoundaryConfig(mockBoundary);
      
      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('maxFiles'))).toBe(true);
    });

    it('should detect invalid maxLines', () => {
      mockBoundary.maxLines = 0;
      
      const result = enforcer.validateBoundaryConfig(mockBoundary);
      
      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('maxLines'))).toBe(true);
    });

    it('should detect invalid patterns', () => {
      mockBoundary.forbiddenPatterns = ['[invalid regex'];
      
      const result = enforcer.validateBoundaryConfig(mockBoundary);
      
      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('Invalid forbidden pattern'))).toBe(true);
    });
  });

  describe('suggestions generation', () => {
    it('should generate helpful suggestions', () => {
      mockBoundary.maxFiles = 2;
      mockStatistics.totalFiles = 10;
      
      const result = enforcer.enforce(mockItems, mockBoundary, mockStatistics);
      
      expect(result.suggestions.length).toBeGreaterThan(0);
      expect(result.suggestions.some(s => 
        s.includes('split') || s.includes('reduce')
      )).toBe(true);
    });

    it('should suggest removing largest file for size violations', () => {
      mockBoundary.maxSize = 3000;
      mockStatistics.largestFile = 'src/huge.ts';
      
      const result = enforcer.enforce(mockItems, mockBoundary, mockStatistics);
      
      expect(result.suggestions.some(s => 
        s.includes('src/huge.ts')
      )).toBe(true);
    });

    it('should suggest refactoring for complexity violations', () => {
      mockBoundary.maxComplexity = 10;
      mockStatistics.mostComplexFile = 'src/complex.ts';
      
      const result = enforcer.enforce(mockItems, mockBoundary, mockStatistics);
      
      expect(result.suggestions.some(s => 
        s.includes('src/complex.ts') && s.includes('refactoring')
      )).toBe(true);
    });
  });
});
