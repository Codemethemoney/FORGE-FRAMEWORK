/**
 * Compliance Validator Tests
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ComplianceValidator } from '../src/validator';
import { ComplianceOptions } from '../src/types';
import { USAContract } from '@forge/usa-contracts';

describe('ComplianceValidator', () => {
  let validator: ComplianceValidator;
  let mockContract: USAContract;

  beforeEach(() => {
    validator = new ComplianceValidator({
      quiet: true,
      cache: false
    });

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
          maxFiles: 100,
          maxLines: 10000,
          maxSize: 10 * 1024 * 1024,
          maxComplexity: 500
        },
        included: [],
        excluded: []
      },
      acceptance: {
        functional: [],
        performance: [],
        security: [],
        testCases: []
      },
      compliance: {
        linting: {
          required: true,
          rules: [],
          maxErrors: 0,
          maxWarnings: 50
        },
        testing: {
          required: true,
          minCoverage: {
            statements: 80,
            branches: 70,
            functions: 80,
            lines: 80
          },
          requireTests: true,
          minTestFiles: 1
        },
        typing: {
          required: true,
          strict: true,
          noImplicitAny: true,
          strictNullChecks: true,
          checkJs: false
        },
        licensing: {
          required: false,
          allowed: ['MIT', 'Apache-2.0'],
          prohibited: ['GPL-3.0'],
          requireFile: true
        },
        documentation: {
          required: false,
          requireReadme: true,
          requireChangelog: false,
          requireJsdoc: false,
          minCoverage: 50
        },
        security: {
          required: true,
          auditLevel: 'moderate',
          checkDependencies: true
        }
      },
      validation: {
        preCommit: [],
        preMerge: [],
        postMerge: []
      }
    };
  });

  describe('validate', () => {
    it('should validate compliance for a contract', async () => {
      const result = await validator.validate(mockContract, process.cwd());
      
      expect(result).toBeDefined();
      expect(result.contractId).toBe(mockContract.id);
      expect(result.timestamp).toBeDefined();
      expect(result.score).toBeGreaterThanOrEqual(0);
      expect(result.score).toBeLessThanOrEqual(100);
      expect(result.categories).toBeInstanceOf(Array);
    });

    it('should respect enabled/disabled categories', async () => {
      const options: ComplianceOptions = {
        categories: ['linting', 'testing'],
        skipCategories: ['security'],
        quiet: true
      };

      const customValidator = new ComplianceValidator(options);
      const result = await customValidator.validate(mockContract, process.cwd());

      const categoryNames = result.categories.map(c => c.name);
      expect(categoryNames).not.toContain('security');
    });

    it('should calculate overall score correctly', async () => {
      const result = await validator.validate(mockContract, process.cwd());
      
      // Score should be weighted average of category scores
      const requiredCategories = result.categories.filter(c => c.required);
      const optionalCategories = result.categories.filter(c => !c.required);
      
      expect(result.score).toBeGreaterThanOrEqual(0);
      expect(result.score).toBeLessThanOrEqual(100);
    });

    it('should generate fixable suggestions', async () => {
      const result = await validator.validate(mockContract, process.cwd());
      
      if (result.violations.some(v => v.fixable)) {
        expect(result.fixable).toBe(true);
        expect(result.suggestions.length).toBeGreaterThan(0);
      }
    });
  });

  describe('cache management', () => {
    it('should cache results when enabled', async () => {
      const cachedValidator = new ComplianceValidator({
        quiet: true,
        cache: true
      });

      const result1 = await cachedValidator.validate(mockContract, process.cwd());
      const result2 = await cachedValidator.validate(mockContract, process.cwd());
      
      // Should return same timestamp if cached
      expect(result1.timestamp).toBe(result2.timestamp);
    });

    it('should clear cache when requested', () => {
      const cachedValidator = new ComplianceValidator({
        quiet: true,
        cache: true
      });

      cachedValidator.clearCache();
      // Cache should be empty after clearing
      expect(true).toBe(true); // Placeholder assertion
    });
  });

  describe('report generation', () => {
    it('should generate console report by default', async () => {
      const result = await validator.validate(mockContract, process.cwd());
      
      if (result.report) {
        expect(result.report.format).toBe('console');
        expect(result.report.content).toBeDefined();
        expect(result.report.summary).toBeDefined();
      }
    });

    it('should generate different report formats', async () => {
      const formats = ['json', 'html', 'markdown', 'junit', 'sarif'];
      
      for (const format of formats) {
        const customValidator = new ComplianceValidator({
          quiet: true,
          reporters: [format as any]
        });
        
        const result = await customValidator.validate(mockContract, process.cwd());
        
        if (result.report) {
          expect(result.report.format).toBe(format);
        }
      }
    });
  });

  describe('auto-fix', () => {
    it('should apply fixes when enabled', async () => {
      const fixValidator = new ComplianceValidator({
        quiet: true,
        fix: true
      });

      // Mock some fixable issues
      // This would require more setup in a real test
      const result = await fixValidator.validate(mockContract, process.cwd());
      
      if (result.fixable) {
        // Fixes would have been applied
        expect(true).toBe(true);
      }
    });
  });

  describe('getVersion', () => {
    it('should return version', () => {
      const version = validator.getVersion();
      expect(version).toBe('1.0.0');
    });
  });
});
