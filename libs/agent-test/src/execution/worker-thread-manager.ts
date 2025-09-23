/**
 * @fileoverview Full worker thread communication for parallel test execution
 * @module @forge/agent-test/execution/worker-thread-manager
 * @version 1.0.0
 */

import { Worker, isMainThread, parentPort, workerData } from 'worker_threads';
import { EventEmitter } from 'events';
import * as os from 'os';
import * as path from 'path';
import { TestSuite, TestCase, TestExecutionResult, TestStatus, TestExecutionOptions } from '../types';
import { ParallelExecutionError, TestExecutionError } from '../errors';

/**
 * Worker message types
 */
export enum WorkerMessageType {
  EXECUTE_TEST = 'EXECUTE_TEST',
  TEST_RESULT = 'TEST_RESULT',
  TEST_ERROR = 'TEST_ERROR',
  WORKER_READY = 'WORKER_READY',
  WORKER_BUSY = 'WORKER_BUSY',
  WORKER_IDLE = 'WORKER_IDLE',
  COVERAGE_DATA = 'COVERAGE_DATA',
  LOG_MESSAGE = 'LOG_MESSAGE',
  HEARTBEAT = 'HEARTBEAT',
  SHUTDOWN = 'SHUTDOWN'
}

/**
 * Worker message interface
 */
export interface WorkerMessage {
  type: WorkerMessageType;
  workerId: number;
  timestamp: Date;
  payload?: any;
}

/**
 * Worker state
 */
export enum WorkerState {
  INITIALIZING = 'INITIALIZING',
  IDLE = 'IDLE',
  BUSY = 'BUSY',
  ERROR = 'ERROR',
  TERMINATED = 'TERMINATED'
}

/**
 * Worker info
 */
export interface WorkerInfo {
  id: number;
  worker: Worker;
  state: WorkerState;
  currentTest?: string;
  testsExecuted: number;
  errors: number;
  lastHeartbeat: Date;
}

/**
 * Worker thread manager for parallel test execution
 */
export class WorkerThreadManager extends EventEmitter {
  private workers: Map<number, WorkerInfo>;
  private testQueue: Array<{ suite: TestSuite; testCase: TestCase }>;
  private results: Map<string, TestExecutionResult>;
  private readonly maxWorkers: number;
  private readonly workerTimeout: number;
  private heartbeatInterval?: NodeJS.Timeout;
  private readonly workerScript: string;

  constructor(maxWorkers?: number, workerTimeout: number = 30000) {
    super();
    this.workers = new Map();
    this.testQueue = [];
    this.results = new Map();
    this.maxWorkers = maxWorkers || os.cpus().length;
    this.workerTimeout = workerTimeout;
    this.workerScript = path.join(__dirname, 'test-worker.js');
  }

  /**
   * Initialize worker pool
   */
  public async initialize(): Promise<void> {
    for (let i = 0; i < this.maxWorkers; i++) {
      await this.createWorker(i);
    }

    // Start heartbeat monitoring
    this.startHeartbeatMonitoring();
  }

  /**
   * Create a worker
   */
  private async createWorker(id: number): Promise<void> {
    return new Promise((resolve, reject) => {
      const worker = new Worker(this.workerScript, {
        workerData: {
          workerId: id,
          isTestWorker: true
        }
      });

      const workerInfo: WorkerInfo = {
        id,
        worker,
        state: WorkerState.INITIALIZING,
        testsExecuted: 0,
        errors: 0,
        lastHeartbeat: new Date()
      };

      this.workers.set(id, workerInfo);

      // Setup message handling
      worker.on('message', (message: WorkerMessage) => {
        this.handleWorkerMessage(id, message);
      });

      worker.on('error', (error) => {
        this.handleWorkerError(id, error);
      });

      worker.on('exit', (code) => {
        this.handleWorkerExit(id, code);
      });

      // Wait for worker ready signal
      worker.once('message', (message: WorkerMessage) => {
        if (message.type === WorkerMessageType.WORKER_READY) {
          workerInfo.state = WorkerState.IDLE;
          this.emit('worker-ready', id);
          resolve();
        } else {
          reject(new Error(`Worker ${id} failed to initialize`));
        }
      });

      // Set initialization timeout
      setTimeout(() => {
        if (workerInfo.state === WorkerState.INITIALIZING) {
          reject(new Error(`Worker ${id} initialization timeout`));
        }
      }, 10000);
    });
  }

  /**
   * Execute tests in parallel
   */
  public async executeParallel(
    suites: TestSuite[],
    options: TestExecutionOptions
  ): Promise<TestExecutionResult[]> {
    // Build test queue
    for (const suite of suites) {
      for (const testCase of suite.testCases) {
        this.testQueue.push({ suite, testCase });
      }
    }

    // Distribute tests to workers
    await this.distributeTests();

    // Wait for all tests to complete
    await this.waitForCompletion();

    // Collect results
    return Array.from(this.results.values());
  }

  /**
   * Distribute tests to workers
   */
  private async distributeTests(): Promise<void> {
    const promises: Promise<void>[] = [];

    for (const [id, workerInfo] of this.workers) {
      if (workerInfo.state === WorkerState.IDLE && this.testQueue.length > 0) {
        promises.push(this.assignTestToWorker(id));
      }
    }

    await Promise.all(promises);
  }

  /**
   * Assign test to worker
   */
  private async assignTestToWorker(workerId: number): Promise<void> {
    const workerInfo = this.workers.get(workerId);
    if (!workerInfo || workerInfo.state !== WorkerState.IDLE) {
      return;
    }

    const test = this.testQueue.shift();
    if (!test) {
      return;
    }

    workerInfo.state = WorkerState.BUSY;
    workerInfo.currentTest = test.testCase.id;

    const message: WorkerMessage = {
      type: WorkerMessageType.EXECUTE_TEST,
      workerId,
      timestamp: new Date(),
      payload: {
        suite: this.serializeSuite(test.suite),
        testCase: this.serializeTestCase(test.testCase)
      }
    };

    workerInfo.worker.postMessage(message);

    // Set execution timeout
    setTimeout(() => {
      if (workerInfo.state === WorkerState.BUSY && 
          workerInfo.currentTest === test.testCase.id) {
        this.handleTestTimeout(workerId, test.testCase.id);
      }
    }, this.workerTimeout);
  }

  /**
   * Handle worker message
   */
  private handleWorkerMessage(workerId: number, message: WorkerMessage): void {
    const workerInfo = this.workers.get(workerId);
    if (!workerInfo) return;

    switch (message.type) {
      case WorkerMessageType.TEST_RESULT:
        this.handleTestResult(workerId, message.payload);
        break;

      case WorkerMessageType.TEST_ERROR:
        this.handleTestError(workerId, message.payload);
        break;

      case WorkerMessageType.WORKER_IDLE:
        workerInfo.state = WorkerState.IDLE;
        workerInfo.currentTest = undefined;
        // Assign next test if available
        if (this.testQueue.length > 0) {
          this.assignTestToWorker(workerId);
        }
        break;

      case WorkerMessageType.COVERAGE_DATA:
        this.emit('coverage-data', message.payload);
        break;

      case WorkerMessageType.LOG_MESSAGE:
        this.emit('log', message.payload);
        break;

      case WorkerMessageType.HEARTBEAT:
        workerInfo.lastHeartbeat = new Date();
        break;

      default:
        this.emit('unknown-message', message);
    }
  }

  /**
   * Handle test result
   */
  private handleTestResult(workerId: number, result: TestExecutionResult): void {
    const workerInfo = this.workers.get(workerId);
    if (!workerInfo) return;

    // Store result
    this.results.set(result.testCaseId, result);
    
    // Update worker stats
    workerInfo.testsExecuted++;
    
    // Emit result event
    this.emit('test-result', { workerId, result });
    
    // Mark worker as idle
    workerInfo.state = WorkerState.IDLE;
    workerInfo.currentTest = undefined;
    
    // Assign next test
    if (this.testQueue.length > 0) {
      this.assignTestToWorker(workerId);
    }
  }

  /**
   * Handle test error
   */
  private handleTestError(workerId: number, error: any): void {
    const workerInfo = this.workers.get(workerId);
    if (!workerInfo) return;

    // Create error result
    const errorResult: TestExecutionResult = {
      id: `error-${Date.now()}`,
      suiteId: 'unknown',
      testCaseId: workerInfo.currentTest || 'unknown',
      status: TestStatus.ERROR,
      startTime: new Date(),
      endTime: new Date(),
      duration: 0,
      error,
      assertions: []
    };

    this.results.set(errorResult.testCaseId, errorResult);
    
    // Update worker stats
    workerInfo.errors++;
    
    // Emit error event
    this.emit('test-error', { workerId, error });
    
    // Mark worker as idle
    workerInfo.state = WorkerState.IDLE;
    workerInfo.currentTest = undefined;
    
    // Assign next test
    if (this.testQueue.length > 0) {
      this.assignTestToWorker(workerId);
    }
  }

  /**
   * Handle test timeout
   */
  private handleTestTimeout(workerId: number, testId: string): void {
    const workerInfo = this.workers.get(workerId);
    if (!workerInfo) return;

    // Create timeout result
    const timeoutResult: TestExecutionResult = {
      id: `timeout-${Date.now()}`,
      suiteId: 'unknown',
      testCaseId: testId,
      status: TestStatus.ERROR,
      startTime: new Date(),
      endTime: new Date(),
      duration: this.workerTimeout,
      error: new Error(`Test timeout after ${this.workerTimeout}ms`),
      assertions: []
    };

    this.results.set(testId, timeoutResult);
    
    // Restart worker
    this.restartWorker(workerId);
  }

  /**
   * Handle worker error
   */
  private handleWorkerError(workerId: number, error: Error): void {
    const workerInfo = this.workers.get(workerId);
    if (!workerInfo) return;

    workerInfo.state = WorkerState.ERROR;
    this.emit('worker-error', { workerId, error });

    // Restart worker
    this.restartWorker(workerId);
  }

  /**
   * Handle worker exit
   */
  private handleWorkerExit(workerId: number, code: number): void {
    const workerInfo = this.workers.get(workerId);
    if (!workerInfo) return;

    workerInfo.state = WorkerState.TERMINATED;
    this.emit('worker-exit', { workerId, code });

    // Restart worker if unexpected exit
    if (code !== 0) {
      this.restartWorker(workerId);
    }
  }

  /**
   * Restart worker
   */
  private async restartWorker(workerId: number): Promise<void> {
    const workerInfo = this.workers.get(workerId);
    if (!workerInfo) return;

    // Terminate existing worker
    await workerInfo.worker.terminate();
    
    // Create new worker
    await this.createWorker(workerId);
    
    // Reassign test if needed
    if (workerInfo.currentTest && this.testQueue.length > 0) {
      await this.assignTestToWorker(workerId);
    }
  }

  /**
   * Wait for all tests to complete
   */
  private async waitForCompletion(): Promise<void> {
    return new Promise((resolve) => {
      const checkInterval = setInterval(() => {
        const allIdle = Array.from(this.workers.values()).every(
          w => w.state === WorkerState.IDLE || w.state === WorkerState.TERMINATED
        );

        if (allIdle && this.testQueue.length === 0) {
          clearInterval(checkInterval);
          resolve();
        }
      }, 100);
    });
  }

  /**
   * Start heartbeat monitoring
   */
  private startHeartbeatMonitoring(): void {
    this.heartbeatInterval = setInterval(() => {
      const now = new Date();
      
      for (const [id, workerInfo] of this.workers) {
        const timeSinceHeartbeat = now.getTime() - workerInfo.lastHeartbeat.getTime();
        
        if (timeSinceHeartbeat > 60000) { // 1 minute without heartbeat
          this.emit('worker-unresponsive', { workerId: id });
          this.restartWorker(id);
        }
      }
    }, 30000); // Check every 30 seconds
  }

  /**
   * Stop heartbeat monitoring
   */
  private stopHeartbeatMonitoring(): void {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = undefined;
    }
  }

  /**
   * Serialize test suite (remove functions)
   */
  private serializeSuite(suite: TestSuite): any {
    return {
      ...suite,
      beforeAll: suite.beforeAll ? suite.beforeAll.toString() : undefined,
      afterAll: suite.afterAll ? suite.afterAll.toString() : undefined,
      beforeEach: suite.beforeEach ? suite.beforeEach.toString() : undefined,
      afterEach: suite.afterEach ? suite.afterEach.toString() : undefined
    };
  }

  /**
   * Serialize test case (remove functions)
   */
  private serializeTestCase(testCase: TestCase): any {
    return {
      ...testCase,
      setup: testCase.setup ? testCase.setup.toString() : undefined,
      teardown: testCase.teardown ? testCase.teardown.toString() : undefined
    };
  }

  /**
   * Get worker statistics
   */
  public getStatistics(): any {
    const stats = {
      totalWorkers: this.workers.size,
      activeWorkers: 0,
      idleWorkers: 0,
      errorWorkers: 0,
      totalTestsExecuted: 0,
      totalErrors: 0,
      queueLength: this.testQueue.length,
      resultsCount: this.results.size,
      workers: []
    };

    for (const [id, workerInfo] of this.workers) {
      if (workerInfo.state === WorkerState.BUSY) stats.activeWorkers++;
      if (workerInfo.state === WorkerState.IDLE) stats.idleWorkers++;
      if (workerInfo.state === WorkerState.ERROR) stats.errorWorkers++;
      
      stats.totalTestsExecuted += workerInfo.testsExecuted;
      stats.totalErrors += workerInfo.errors;
      
      stats.workers.push({
        id,
        state: workerInfo.state,
        currentTest: workerInfo.currentTest,
        testsExecuted: workerInfo.testsExecuted,
        errors: workerInfo.errors,
        lastHeartbeat: workerInfo.lastHeartbeat
      });
    }

    return stats;
  }

  /**
   * Shutdown all workers
   */
  public async shutdown(): Promise<void> {
    this.stopHeartbeatMonitoring();

    const shutdownPromises: Promise<void>[] = [];

    for (const [id, workerInfo] of this.workers) {
      const promise = new Promise<void>((resolve) => {
        const message: WorkerMessage = {
          type: WorkerMessageType.SHUTDOWN,
          workerId: id,
          timestamp: new Date()
        };

        workerInfo.worker.postMessage(message);

        // Give worker time to clean up
        setTimeout(async () => {
          await workerInfo.worker.terminate();
          resolve();
        }, 5000);
      });

      shutdownPromises.push(promise);
    }

    await Promise.all(shutdownPromises);
    this.workers.clear();
    this.testQueue = [];
    this.results.clear();
  }
}

/**
 * Worker thread implementation
 */
if (!isMainThread) {
  // This code runs in the worker thread
  const { workerId, isTestWorker } = workerData;

  if (!isTestWorker) {
    process.exit(1);
  }

  // Send ready signal
  parentPort?.postMessage({
    type: WorkerMessageType.WORKER_READY,
    workerId,
    timestamp: new Date()
  });

  // Setup heartbeat
  const heartbeatInterval = setInterval(() => {
    parentPort?.postMessage({
      type: WorkerMessageType.HEARTBEAT,
      workerId,
      timestamp: new Date()
    });
  }, 30000);

  // Handle messages from main thread
  parentPort?.on('message', async (message: WorkerMessage) => {
    switch (message.type) {
      case WorkerMessageType.EXECUTE_TEST:
        await executeTestInWorker(message.payload);
        break;

      case WorkerMessageType.SHUTDOWN:
        clearInterval(heartbeatInterval);
        process.exit(0);
        break;
    }
  });

  /**
   * Execute test in worker
   */
  async function executeTestInWorker(payload: any): Promise<void> {
    const { suite, testCase } = payload;
    
    try {
      // Mark as busy
      parentPort?.postMessage({
        type: WorkerMessageType.WORKER_BUSY,
        workerId,
        timestamp: new Date()
      });

      // Execute test
      const result = await runTestCase(testCase, suite);

      // Send result
      parentPort?.postMessage({
        type: WorkerMessageType.TEST_RESULT,
        workerId,
        timestamp: new Date(),
        payload: result
      });

      // Collect coverage if available
      if (global.__coverage__) {
        parentPort?.postMessage({
          type: WorkerMessageType.COVERAGE_DATA,
          workerId,
          timestamp: new Date(),
          payload: global.__coverage__
        });
      }

    } catch (error) {
      // Send error
      parentPort?.postMessage({
        type: WorkerMessageType.TEST_ERROR,
        workerId,
        timestamp: new Date(),
        payload: {
          message: error.message,
          stack: error.stack
        }
      });
    } finally {
      // Mark as idle
      parentPort?.postMessage({
        type: WorkerMessageType.WORKER_IDLE,
        workerId,
        timestamp: new Date()
      });
    }
  }

  /**
   * Run test case
   */
  async function runTestCase(testCase: any, suite: any): Promise<TestExecutionResult> {
    const startTime = new Date();
    const startPerf = performance.now();

    try {
      // Execute setup
      if (testCase.setup) {
        await eval(`(${testCase.setup})()`);
      }

      // Execute test code
      await eval(`(async () => { ${testCase.code} })()`);

      // Execute teardown
      if (testCase.teardown) {
        await eval(`(${testCase.teardown})()`);
      }

      const endTime = new Date();
      const duration = performance.now() - startPerf;

      return {
        id: `result-${workerId}-${Date.now()}`,
        suiteId: suite.id,
        testCaseId: testCase.id,
        status: TestStatus.PASSED,
        startTime,
        endTime,
        duration,
        assertions: []
      };

    } catch (error) {
      const endTime = new Date();
      const duration = performance.now() - startPerf;

      return {
        id: `result-${workerId}-${Date.now()}`,
        suiteId: suite.id,
        testCaseId: testCase.id,
        status: TestStatus.FAILED,
        startTime,
        endTime,
        duration,
        error: {
          message: error.message,
          stack: error.stack
        },
        assertions: []
      };
    }
  }
}
