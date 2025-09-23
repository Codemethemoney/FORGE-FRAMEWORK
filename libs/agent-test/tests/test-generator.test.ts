/**
 * @fileoverview Tests for Test Generation Engine
 * @module @forge/agent-test/tests
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TestGenerationEngine } from '../src/generation/test-generator';
import {
  TestGenerationContext,
  TestType,
  TestStrategy,
  TestFramework,
  AssertionLibrary,
  TestPriority
} from '../src/types';

describe('TestGenerationEngine', () => {
  let engine: TestGenerationEngine;
  let mockContext: TestGenerationContext;

  beforeEach(() => {
    engine = new TestGenerationEngine();
    mockContext = {
      sourceCode: `
        export function add(a: number, b: number): number {
          return a + b;
        }
        
        export class Calculator {
          multiply(x: number, y: number): number {
            return x * y;
          }
        }
      `,
      filePath: 'test.ts',
      language: 'typescript',
      testType: TestType.UNIT,
      strategy: TestStrategy.EXAMPLE_BASED,
      framework: TestFramework.VITEST,
      assertionLibrary: AssertionLibrary.VITEST,
      coverageCriteria: ['statement', 'branch', 'function', 'line'],
      targetCoverage: 80
    };
  });

  describe('generateTests', () => {
    it('should generate tests for functions', async () => {
      const result = await engine.generateTests(mockContext);

      expect(result).toBeDefined();
      expect(result.suites).toBeInstanceOf(Array);
      expect(result.suites.length).toBeGreaterThan(0);
      expect(result.totalTestCases).toBeGreaterThan(0);
    });

    it('should generate tests for classes', async () => {
      const result = await engine.generateTests(mockContext);

      const classSuite = result.suites.find(s => s.name.includes('Calculator'));
      expect(classSuite).toBeDefined();
      expect(classSuite?.testCases.length).toBeGreaterThan(0);
    });

    it('should respect test type configuration', async () => {
      mockContext.testType = TestType.INTEGRATION;
      const result = await engine.generateTests(mockContext);

      expect(result).toBeDefined();
      // Integration tests should be generated
    });

    it('should handle edge cases when configured', async () => {
      mockContext.config = { edgeCases: true };
      const result = await engine.generateTests(mockContext);

      const hasEdgeCaseTests = result.suites.some(suite =>
        suite.testCases.some(test => 
          test.name.includes('edge') || test.tags?.includes('edge-case')
        )
      );
      expect(hasEdgeCaseTests).toBe(true);
    });

    it('should generate mocks for dependencies', async () => {
      const codeWithDeps = `
        import { fetchUser } from './api';
        
        export async function getUserName(id: string): Promise<string> {
          const user = await fetchUser(id);
          return user.name;
        }
      `;
      
      mockContext.sourceCode = codeWithDeps;
      const result = await engine.generateTests(mockContext);

      const hasMocks = result.suites.some(suite =>
        suite.testCases.some(test => test.mocks && test.mocks.length > 0)
      );
      expect(hasMocks).toBe(true);
    });

    it('should estimate coverage accurately', async () => {
      const result = await engine.generateTests(mockContext);

      expect(result.estimatedCoverage).toBeDefined();
      expect(result.estimatedCoverage.statements).toBeGreaterThan(0);
      expect(result.estimatedCoverage.statements).toBeLessThanOrEqual(100);
    });

    it('should handle different frameworks', async () => {
      mockContext.framework = TestFramework.JEST;
      const result = await engine.generateTests(mockContext);

      const testCode = result.suites[0]?.testCases[0]?.code;
      expect(testCode).toContain('jest');
    });

    it('should handle invalid source code gracefully', async () => {
      mockContext.sourceCode = 'invalid {{{ code';
      
      await expect(engine.generateTests(mockContext)).rejects.toThrow();
    });

    it('should prioritize test cases correctly', async () => {
      const result = await engine.generateTests(mockContext);

      const priorities = result.suites[0]?.testCases.map(t => t.priority);
      expect(priorities).toContain(TestPriority.HIGH);
      expect(priorities).toContain(TestPriority.MEDIUM);
    });

    it('should generate appropriate assertions', async () => {
      const result = await engine.generateTests(mockContext);

      const assertions = result.suites[0]?.testCases[0]?.assertions;
      expect(assertions).toBeDefined();
      expect(assertions?.length).toBeGreaterThan(0);
      expect(assertions?.[0].type).toBeDefined();
    });
  });

  describe('generateTypeScriptTests', () => {
    it('should handle arrow functions', async () => {
      mockContext.sourceCode = `
        export const multiply = (a: number, b: number): number => a * b;
      `;
      
      const result = await engine.generateTests(mockContext);
      expect(result.totalTestCases).toBeGreaterThan(0);
    });

    it('should handle async functions', async () => {
      mockContext.sourceCode = `
        export async function fetchData(url: string): Promise<any> {
          const response = await fetch(url);
          return response.json();
        }
      `;
      
      const result = await engine.generateTests(mockContext);
      const hasAsyncTest = result.suites[0]?.testCases[0]?.code.includes('async');
      expect(hasAsyncTest).toBe(true);
    });

    it('should handle generic functions', async () => {
      mockContext.sourceCode = `
        export function identity<T>(value: T): T {
          return value;
        }
      `;
      
      const result = await engine.generateTests(mockContext);
      expect(result.totalTestCases).toBeGreaterThan(0);
    });
  });

  describe('parameter validation', () => {
    it('should generate null parameter tests', async () => {
      const result = await engine.generateTests(mockContext);
      
      const hasNullTest = result.suites.some(suite =>
        suite.testCases.some(test => 
          test.name.includes('null') || test.code.includes('null')
        )
      );
      expect(hasNullTest).toBe(true);
    });

    it('should generate wrong type tests', async () => {
      const result = await engine.generateTests(mockContext);
      
      const hasTypeTest = result.suites.some(suite =>
        suite.testCases.some(test => 
          test.name.includes('type') || test.name.includes('wrong')
        )
      );
      expect(hasTypeTest).toBe(true);
    });
  });
});
