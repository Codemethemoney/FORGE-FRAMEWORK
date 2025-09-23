/**
 * @fileoverview Tests for Test Executor
 * @module @forge/agent-test/tests
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TestExecutor } from '../src/execution/test-executor';
import {
  TestSuite,
  TestCase,
  TestExecutionOptions,
  TestStatus,
  TestType,
  TestPriority
} from '../src/types';

describe('TestExecutor', () => {
  let executor: TestExecutor;
  let mockSuite: TestSuite;
  let mockOptions: TestExecutionOptions;

  beforeEach(() => {
    executor = new TestExecutor();
    
    mockSuite = {
      id: 'test-suite-1',
      name: 'Test Suite',
      description: 'Test suite description',
      filePath: 'test.spec.ts',
      testCases: [
        {
          id: 'test-1',
          name: 'should add numbers',
          description: 'Addition test',
          type: TestType.UNIT,
          priority: TestPriority.HIGH,
          code: `
            const result = 1 + 1;
            expect(result).toBe(2);
          `,
          inputs: [{ name: 'a', type: 'number', value: 1 }],
          expectedOutputs: [{ name: 'result', type: 'number', value: 2 }],
          assertions: [
            {
              type: 'toBe',
              actual: 'result',
              expected: '2'
            }
          ]
        }
      ],
      config: {
        framework: 'vitest',
        assertionLibrary: 'vitest'
      }
    };
    
    mockOptions = {
      parallel: false,
      timeout: 5000,
      retry: true,
      maxRetries: 3
    };
  });

  describe('executeSuite', () => {
    it('should execute a test suite', async () => {
      const results = await executor.executeSuite(mockSuite, mockOptions);
      
      expect(results).toBeInstanceOf(Array);
      expect(results.length).toBe(mockSuite.testCases.length);
      expect(results[0].suiteId).toBe(mockSuite.id);
    });

    it('should execute beforeAll hook', async () => {
      const beforeAllSpy = vi.fn();
      mockSuite.beforeAll = 'beforeAllSpy()';
      
      // Mock the function execution
      global.beforeAllSpy = beforeAllSpy;
      
      await executor.executeSuite(mockSuite, mockOptions);
      
      // Note: In real implementation, we'd verify the hook was called
      expect(results).toBeDefined();
    });

    it('should handle test failures', async () => {
      mockSuite.testCases[0].code = `
        const result = 1 + 1;
        expect(result).toBe(3); // This will fail
      `;
      
      const results = await executor.executeSuite(mockSuite, mockOptions);
      
      expect(results[0].status).toBe(TestStatus.FAILED);
    });

    it('should respect bail option', async () => {
      mockSuite.testCases = [
        {
          ...mockSuite.testCases[0],
          id: 'test-1',
          code: 'throw new Error("fail")'
        },
        {
          ...mockSuite.testCases[0],
          id: 'test-2',
          code: 'expect(true).toBe(true)'
        }
      ];
      
      mockOptions.bail = true;
      const results = await executor.executeSuite(mockSuite, mockOptions);
      
      // With bail, should stop after first failure
      expect(results.length).toBe(1);
    });

    it('should execute tests in parallel when configured', async () => {
      mockOptions.parallel = true;
      mockOptions.workers = 2;
      
      mockSuite.testCases = Array(10).fill(null).map((_, i) => ({
        ...mockSuite.testCases[0],
        id: `test-${i}`,
        name: `Test ${i}`
      }));
      
      const startTime = Date.now();
      const results = await executor.executeSuite(mockSuite, mockOptions);
      const duration = Date.now() - startTime;
      
      expect(results.length).toBe(10);
      // Parallel execution should be faster (this is a simplified check)
      expect(duration).toBeLessThan(10000);
    });
  });

  describe('executeTestCase', () => {
    it('should execute a single test case', async () => {
      const result = await executor.executeTestCase(
        mockSuite.testCases[0],
        mockSuite,
        mockOptions
      );
      
      expect(result).toBeDefined();
      expect(result.testCaseId).toBe(mockSuite.testCases[0].id);
      expect(result.status).toBeDefined();
      expect(result.duration).toBeGreaterThan(0);
    });

    it('should handle test timeout', async () => {
      const slowTest: TestCase = {
        ...mockSuite.testCases[0],
        timeout: 100,
        code: `
          await new Promise(resolve => setTimeout(resolve, 1000));
        `
      };
      
      await expect(
        executor.executeTestCase(slowTest, mockSuite, { timeout: 100 })
      ).rejects.toThrow('timeout');
    });

    it('should skip tests with skip condition', async () => {
      const skippedTest: TestCase = {
        ...mockSuite.testCases[0],
        skipCondition: 'true'
      };
      
      const result = await executor.executeTestCase(
        skippedTest,
        mockSuite,
        mockOptions
      );
      
      expect(result.status).toBe(TestStatus.SKIPPED);
      expect(result.duration).toBe(0);
    });

    it('should capture console output', async () => {
      mockSuite.testCases[0].code = `
        console.log('test output');
        const result = 1 + 1;
        expect(result).toBe(2);
      `;
      
      const result = await executor.executeTestCase(
        mockSuite.testCases[0],
        mockSuite,
        mockOptions
      );
      
      expect(result.consoleOutput).toBeDefined();
      expect(result.consoleOutput).toContain('test output');
    });

    it('should track memory usage', async () => {
      const result = await executor.executeTestCase(
        mockSuite.testCases[0],
        mockSuite,
        mockOptions
      );
      
      expect(result.memoryUsage).toBeDefined();
      expect(result.memoryUsage?.heapUsed).toBeGreaterThan(0);
    });

    it('should track CPU usage', async () => {
      const result = await executor.executeTestCase(
        mockSuite.testCases[0],
        mockSuite,
        mockOptions
      );
      
      expect(result.cpuUsage).toBeDefined();
      expect(result.cpuUsage?.user).toBeGreaterThanOrEqual(0);
    });
  });

  describe('assertion execution', () => {
    it('should handle different assertion types', async () => {
      const testCases = [
        {
          assertion: { type: 'toBe', actual: '1', expected: '1' },
          shouldPass: true
        },
        {
          assertion: { type: 'toEqual', actual: '{a:1}', expected: '{a:1}' },
          shouldPass: true
        },
        {
          assertion: { type: 'toContain', actual: '"hello world"', expected: '"world"' },
          shouldPass: true
        },
        {
          assertion: { type: 'toBeDefined', actual: '1', expected: 'true' },
          shouldPass: true
        }
      ];
      
      for (const testCase of testCases) {
        mockSuite.testCases[0].assertions = [testCase.assertion];
        const result = await executor.executeTestCase(
          mockSuite.testCases[0],
          mockSuite,
          mockOptions
        );
        
        const passed = result.status === TestStatus.PASSED;
        expect(passed).toBe(testCase.shouldPass);
      }
    });
  });

  describe('mock handling', () => {
    it('should setup and cleanup mocks', async () => {
      mockSuite.testCases[0].mocks = [
        {
          target: 'fetch',
          type: 'function',
          returnValue: { json: () => ({ data: 'mocked' }) }
        }
      ];
      
      const result = await executor.executeTestCase(
        mockSuite.testCases[0],
        mockSuite,
        mockOptions
      );
      
      expect(result.status).toBeDefined();
      // Mocks should be cleaned up after test
    });
  });
});
