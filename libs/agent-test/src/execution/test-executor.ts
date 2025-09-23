/**
 * @fileoverview Test execution engine
 * @module @forge/agent-test/execution/test-executor
 * @version 1.0.0
 */

import { spawn, ChildProcess } from 'child_process';
import { Worker } from 'worker_threads';
import { performance } from 'perf_hooks';
import {
  TestSuite,
  TestCase,
  TestExecutionResult,
  TestExecutionOptions,
  TestStatus,
  TestFramework,
  AssertionResult,
  MemoryUsage,
  CPUUsage
} from '../types';
import { TestExecutionError, TestTimeoutError, ParallelExecutionError } from '../errors';

/**
 * Test execution engine
 */
export class TestExecutor {
  private readonly workers: Map<number, Worker>;
  private readonly processes: Map<string, ChildProcess>;
  private readonly timeouts: Map<string, NodeJS.Timeout>;
  private readonly results: Map<string, TestExecutionResult[]>;

  constructor() {
    this.workers = new Map();
    this.processes = new Map();
    this.timeouts = new Map();
    this.results = new Map();
  }

  /**
   * Execute a test suite
   */
  public async executeSuite(
    suite: TestSuite,
    options: TestExecutionOptions = {}
  ): Promise<TestExecutionResult[]> {
    const results: TestExecutionResult[] = [];
    const framework = suite.config?.framework || TestFramework.VITEST;

    try {
      // Setup test environment
      await this.setupEnvironment(suite, options);

      // Execute beforeAll hook
      if (suite.beforeAll) {
        await this.executeHook(suite.beforeAll, 'beforeAll', framework);
      }

      // Execute test cases
      if (options.parallel && suite.testCases.length > 1) {
        const parallelResults = await this.executeParallel(suite.testCases, suite, options);
        results.push(...parallelResults);
      } else {
        for (const testCase of suite.testCases) {
          // Execute beforeEach hook
          if (suite.beforeEach) {
            await this.executeHook(suite.beforeEach, 'beforeEach', framework);
          }

          // Execute test
          const result = await this.executeTestCase(testCase, suite, options);
          results.push(result);

          // Execute afterEach hook
          if (suite.afterEach) {
            await this.executeHook(suite.afterEach, 'afterEach', framework);
          }

          // Check for bail option
          if (options.bail && result.status === TestStatus.FAILED) {
            break;
          }
        }
      }

      // Execute afterAll hook
      if (suite.afterAll) {
        await this.executeHook(suite.afterAll, 'afterAll', framework);
      }

      // Store results
      this.results.set(suite.id, results);

      return results;
    } catch (error) {
      throw new TestExecutionError(
        `Failed to execute test suite: ${error.message}`,
        { suite: suite.id, error }
      );
    } finally {
      await this.cleanupEnvironment(suite);
    }
  }

  /**
   * Execute a single test case
   */
  public async executeTestCase(
    testCase: TestCase,
    suite: TestSuite,
    options: TestExecutionOptions = {}
  ): Promise<TestExecutionResult> {
    const startTime = new Date();
    const startPerf = performance.now();
    const startMemory = process.memoryUsage();
    const startCpu = process.cpuUsage();

    // Check skip condition
    if (testCase.skipCondition && this.evaluateCondition(testCase.skipCondition)) {
      return this.createSkippedResult(testCase, suite, startTime);
    }

    const timeout = testCase.timeout || options.timeout || 5000;
    const executionId = `${suite.id}-${testCase.id}-${Date.now()}`;

    try {
      // Setup timeout
      const timeoutPromise = this.setupTimeout(executionId, timeout);

      // Execute test
      const executionPromise = this.runTestCode(testCase, suite, options);

      // Race between execution and timeout
      const assertions = await Promise.race([
        executionPromise,
        timeoutPromise
      ]) as AssertionResult[];

      // Calculate metrics
      const endTime = new Date();
      const duration = performance.now() - startPerf;
      const memoryUsage = this.calculateMemoryUsage(startMemory, process.memoryUsage());
      const cpuUsage = this.calculateCpuUsage(startCpu, process.cpuUsage());

      // Determine status
      const status = assertions.every(a => a.passed) ? TestStatus.PASSED : TestStatus.FAILED;

      return {
        id: executionId,
        suiteId: suite.id,
        testCaseId: testCase.id,
        status,
        startTime,
        endTime,
        duration,
        assertions,
        memoryUsage,
        cpuUsage
      };

    } catch (error) {
      const endTime = new Date();
      const duration = performance.now() - startPerf;

      if (error.message === 'TIMEOUT') {
        throw new TestTimeoutError(
          `Test case timed out after ${timeout}ms`,
          { testCase: testCase.id, timeout }
        );
      }

      return {
        id: executionId,
        suiteId: suite.id,
        testCaseId: testCase.id,
        status: TestStatus.ERROR,
        startTime,
        endTime,
        duration,
        error,
        assertions: []
      };

    } finally {
      // Cleanup timeout
      this.clearTimeout(executionId);
    }
  }

  /**
   * Execute tests in parallel
   */
  private async executeParallel(
    testCases: TestCase[],
    suite: TestSuite,
    options: TestExecutionOptions
  ): Promise<TestExecutionResult[]> {
    const workerCount = options.workers || 4;
    const results: TestExecutionResult[] = [];
    const failedWorkers: number[] = [];

    try {
      // Create worker pool
      const workers = await this.createWorkerPool(workerCount);

      // Distribute tests to workers
      const chunks = this.chunkTests(testCases, workerCount);
      const promises: Promise<TestExecutionResult[]>[] = [];

      for (let i = 0; i < chunks.length; i++) {
        const worker = workers[i];
        const chunk = chunks[i];
        
        promises.push(
          this.executeInWorker(worker, chunk, suite, options)
            .catch(error => {
              failedWorkers.push(i);
              throw error;
            })
        );
      }

      // Wait for all workers to complete
      const workerResults = await Promise.allSettled(promises);

      // Collect results
      for (const result of workerResults) {
        if (result.status === 'fulfilled') {
          results.push(...result.value);
        }
      }

      // Check for failures
      if (failedWorkers.length > 0) {
        throw new ParallelExecutionError(
          `${failedWorkers.length} workers failed during execution`,
          failedWorkers
        );
      }

      return results;

    } finally {
      // Cleanup workers
      await this.cleanupWorkers();
    }
  }

  /**
   * Execute test code
   */
  private async runTestCode(
    testCase: TestCase,
    suite: TestSuite,
    options: TestExecutionOptions
  ): Promise<AssertionResult[]> {
    const framework = suite.config?.framework || TestFramework.VITEST;
    const assertions: AssertionResult[] = [];

    try {
      // Create test context
      const context = this.createTestContext(testCase, suite, options);

      // Setup mocks
      if (testCase.mocks) {
        await this.setupMocks(testCase.mocks, framework);
      }

      // Execute setup
      if (testCase.setup) {
        await this.executeCode(testCase.setup, context);
      }

      // Execute test code
      const testFunction = this.createTestFunction(testCase.code, context);
      await testFunction();

      // Execute assertions
      for (const assertion of testCase.assertions) {
        const result = await this.executeAssertion(assertion, context);
        assertions.push(result);
      }

      // Execute teardown
      if (testCase.teardown) {
        await this.executeCode(testCase.teardown, context);
      }

      // Cleanup mocks
      if (testCase.mocks) {
        await this.cleanupMocks(testCase.mocks, framework);
      }

    } catch (error) {
      // If code throws, create failed assertion
      assertions.push({
        passed: false,
        actual: 'Error thrown',
        expected: 'No error',
        message: error.message,
        stack: error.stack
      });
    }

    return assertions;
  }

  /**
   * Execute a test hook
   */
  private async executeHook(
    hookCode: string,
    hookType: string,
    framework: TestFramework
  ): Promise<void> {
    try {
      const hookFunction = new Function('async', hookCode);
      await hookFunction();
    } catch (error) {
      throw new TestExecutionError(
        `Failed to execute ${hookType} hook: ${error.message}`,
        { hookType, error }
      );
    }
  }

  /**
   * Setup test environment
   */
  private async setupEnvironment(
    suite: TestSuite,
    options: TestExecutionOptions
  ): Promise<void> {
    // Set environment variables
    if (suite.config?.env) {
      for (const [key, value] of Object.entries(suite.config.env)) {
        process.env[key] = value;
      }
    }

    // Create output directory
    if (options.outputDir) {
      const fs = await import('fs/promises');
      await fs.mkdir(options.outputDir, { recursive: true });
    }
  }

  /**
   * Cleanup test environment
   */
  private async cleanupEnvironment(suite: TestSuite): Promise<void> {
    // Restore environment variables
    if (suite.config?.env) {
      for (const key of Object.keys(suite.config.env)) {
        delete process.env[key];
      }
    }

    // Clear timeouts
    for (const [id, timeout] of this.timeouts) {
      clearTimeout(timeout);
    }
    this.timeouts.clear();

    // Terminate processes
    for (const [id, process] of this.processes) {
      process.kill();
    }
    this.processes.clear();
  }

  /**
   * Setup timeout for test execution
   */
  private setupTimeout(id: string, timeout: number): Promise<never> {
    return new Promise((_, reject) => {
      const timer = setTimeout(() => {
        reject(new Error('TIMEOUT'));
      }, timeout);
      this.timeouts.set(id, timer);
    });
  }

  /**
   * Clear timeout
   */
  private clearTimeout(id: string): void {
    const timeout = this.timeouts.get(id);
    if (timeout) {
      clearTimeout(timeout);
      this.timeouts.delete(id);
    }
  }

  /**
   * Create test context
   */
  private createTestContext(
    testCase: TestCase,
    suite: TestSuite,
    options: TestExecutionOptions
  ): Record<string, any> {
    return {
      testCase,
      suite,
      options,
      console: {
        log: (...args: any[]) => this.captureOutput('log', args),
        error: (...args: any[]) => this.captureOutput('error', args),
        warn: (...args: any[]) => this.captureOutput('warn', args),
        info: (...args: any[]) => this.captureOutput('info', args)
      },
      expect: this.createExpectFunction(),
      assert: this.createAssertFunction()
    };
  }

  /**
   * Create test function from code
   */
  private createTestFunction(code: string, context: Record<string, any>): Function {
    const functionBody = `
      return async function() {
        ${code}
      }
    `;
    const contextKeys = Object.keys(context);
    const contextValues = Object.values(context);
    return new Function(...contextKeys, functionBody)(...contextValues);
  }

  /**
   * Execute code string
   */
  private async executeCode(code: string, context: Record<string, any>): Promise<any> {
    const func = this.createTestFunction(code, context);
    return await func();
  }

  /**
   * Execute assertion
   */
  private async executeAssertion(
    assertion: any,
    context: Record<string, any>
  ): Promise<AssertionResult> {
    try {
      const actualFunc = new Function('context', `return ${assertion.actual}`);
      const expectedFunc = new Function('context', `return ${assertion.expected}`);
      
      const actual = actualFunc(context);
      const expected = expectedFunc(context);
      
      const passed = this.compareValues(actual, expected, assertion.type);
      
      return {
        passed,
        actual,
        expected,
        message: assertion.message
      };
    } catch (error) {
      return {
        passed: false,
        actual: 'Error',
        expected: assertion.expected,
        message: error.message,
        stack: error.stack
      };
    }
  }

  /**
   * Compare values for assertion
   */
  private compareValues(actual: any, expected: any, type: string): boolean {
    switch (type) {
      case 'toBe':
      case 'equals':
      case 'strictEqual':
        return actual === expected;
      
      case 'toEqual':
      case 'deepEqual':
      case 'deepStrictEqual':
        return JSON.stringify(actual) === JSON.stringify(expected);
      
      case 'toContain':
      case 'contains':
        return String(actual).includes(String(expected));
      
      case 'toMatch':
      case 'matches':
        return new RegExp(expected).test(actual);
      
      case 'toBeGreaterThan':
      case 'greater':
        return actual > expected;
      
      case 'toBeLessThan':
      case 'less':
        return actual < expected;
      
      case 'toBeDefined':
        return actual !== undefined;
      
      case 'toBeUndefined':
        return actual === undefined;
      
      case 'toBeNull':
        return actual === null;
      
      case 'toBeTruthy':
        return !!actual;
      
      case 'toBeFalsy':
        return !actual;
      
      case 'throws':
        try {
          if (typeof actual === 'function') {
            actual();
          }
          return false;
        } catch {
          return true;
        }
      
      default:
        return actual === expected;
    }
  }

  /**
   * Setup mocks
   */
  private async setupMocks(mocks: any[], framework: TestFramework): Promise<void> {
    // Mock setup would depend on the framework
    // This is a simplified version
    for (const mock of mocks) {
      if (framework === TestFramework.VITEST) {
        // vi.mock(mock.target, ...)
      } else if (framework === TestFramework.JEST) {
        // jest.mock(mock.target, ...)
      }
    }
  }

  /**
   * Cleanup mocks
   */
  private async cleanupMocks(mocks: any[], framework: TestFramework): Promise<void> {
    // Mock cleanup would depend on the framework
    if (framework === TestFramework.VITEST) {
      // vi.clearAllMocks()
    } else if (framework === TestFramework.JEST) {
      // jest.clearAllMocks()
    }
  }

  /**
   * Create expect function
   */
  private createExpectFunction(): Function {
    return (actual: any) => ({
      toBe: (expected: any) => {
        if (actual !== expected) {
          throw new Error(`Expected ${actual} to be ${expected}`);
        }
      },
      toEqual: (expected: any) => {
        if (JSON.stringify(actual) !== JSON.stringify(expected)) {
          throw new Error(`Expected ${actual} to equal ${expected}`);
        }
      },
      toThrow: () => {
        try {
          if (typeof actual === 'function') {
            actual();
          }
          throw new Error(`Expected function to throw`);
        } catch {
          // Expected to throw
        }
      }
    });
  }

  /**
   * Create assert function
   */
  private createAssertFunction(): Function {
    return {
      strictEqual: (actual: any, expected: any) => {
        if (actual !== expected) {
          throw new Error(`Expected ${actual} to strictly equal ${expected}`);
        }
      },
      deepStrictEqual: (actual: any, expected: any) => {
        if (JSON.stringify(actual) !== JSON.stringify(expected)) {
          throw new Error(`Expected ${actual} to deep strictly equal ${expected}`);
        }
      },
      throws: (fn: Function) => {
        try {
          fn();
          throw new Error(`Expected function to throw`);
        } catch {
          // Expected to throw
        }
      }
    };
  }

  /**
   * Capture console output
   */
  private captureOutput(type: string, args: any[]): void {
    // Store output for later retrieval
    const output = args.map(arg => 
      typeof arg === 'object' ? JSON.stringify(arg) : String(arg)
    ).join(' ');
    
    // Would store in result.consoleOutput
    console[type](...args); // Pass through for now
  }

  /**
   * Evaluate skip condition
   */
  private evaluateCondition(condition: string): boolean {
    try {
      const func = new Function(`return ${condition}`);
      return func();
    } catch {
      return false;
    }
  }

  /**
   * Create skipped result
   */
  private createSkippedResult(
    testCase: TestCase,
    suite: TestSuite,
    startTime: Date
  ): TestExecutionResult {
    return {
      id: `${suite.id}-${testCase.id}-skipped`,
      suiteId: suite.id,
      testCaseId: testCase.id,
      status: TestStatus.SKIPPED,
      startTime,
      endTime: startTime,
      duration: 0,
      assertions: []
    };
  }

  /**
   * Calculate memory usage
   */
  private calculateMemoryUsage(
    start: NodeJS.MemoryUsage,
    end: NodeJS.MemoryUsage
  ): MemoryUsage {
    return {
      rss: end.rss - start.rss,
      heapTotal: end.heapTotal - start.heapTotal,
      heapUsed: end.heapUsed - start.heapUsed,
      external: end.external - start.external,
      arrayBuffers: end.arrayBuffers - start.arrayBuffers
    };
  }

  /**
   * Calculate CPU usage
   */
  private calculateCpuUsage(
    start: NodeJS.CpuUsage,
    end: NodeJS.CpuUsage
  ): CPUUsage {
    return {
      user: (end.user - start.user) / 1000, // Convert to ms
      system: (end.system - start.system) / 1000
    };
  }

  /**
   * Create worker pool
   */
  private async createWorkerPool(count: number): Promise<Worker[]> {
    const workers: Worker[] = [];
    
    for (let i = 0; i < count; i++) {
      const worker = new Worker(__filename, {
        workerData: { workerId: i }
      });
      workers.push(worker);
      this.workers.set(i, worker);
    }
    
    return workers;
  }

  /**
   * Chunk tests for parallel execution
   */
  private chunkTests(tests: TestCase[], chunks: number): TestCase[][] {
    const result: TestCase[][] = [];
    const chunkSize = Math.ceil(tests.length / chunks);
    
    for (let i = 0; i < tests.length; i += chunkSize) {
      result.push(tests.slice(i, i + chunkSize));
    }
    
    return result;
  }

  /**
   * Execute tests in a worker
   */
  private async executeInWorker(
    worker: Worker,
    tests: TestCase[],
    suite: TestSuite,
    options: TestExecutionOptions
  ): Promise<TestExecutionResult[]> {
    return new Promise((resolve, reject) => {
      worker.postMessage({ tests, suite, options });
      
      worker.on('message', (results: TestExecutionResult[]) => {
        resolve(results);
      });
      
      worker.on('error', (error) => {
        reject(error);
      });
    });
  }

  /**
   * Cleanup workers
   */
  private async cleanupWorkers(): Promise<void> {
    for (const [id, worker] of this.workers) {
      await worker.terminate();
    }
    this.workers.clear();
  }

  /**
   * Get execution results
   */
  public getResults(suiteId: string): TestExecutionResult[] | undefined {
    return this.results.get(suiteId);
  }

  /**
   * Clear all results
   */
  public clearResults(): void {
    this.results.clear();
  }
}
