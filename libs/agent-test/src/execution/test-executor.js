import { Worker } from 'worker_threads';
import { performance } from 'perf_hooks';
import { TestStatus, TestFramework } from '../types';
import { TestExecutionError, TestTimeoutError, ParallelExecutionError } from '../errors';
export class TestExecutor {
    workers;
    processes;
    timeouts;
    results;
    constructor() {
        this.workers = new Map();
        this.processes = new Map();
        this.timeouts = new Map();
        this.results = new Map();
    }
    async executeSuite(suite, options = {}) {
        const results = [];
        const framework = suite.config?.framework || TestFramework.VITEST;
        try {
            await this.setupEnvironment(suite, options);
            if (suite.beforeAll) {
                await this.executeHook(suite.beforeAll, 'beforeAll', framework);
            }
            if (options.parallel && suite.testCases.length > 1) {
                const parallelResults = await this.executeParallel(suite.testCases, suite, options);
                results.push(...parallelResults);
            }
            else {
                for (const testCase of suite.testCases) {
                    if (suite.beforeEach) {
                        await this.executeHook(suite.beforeEach, 'beforeEach', framework);
                    }
                    const result = await this.executeTestCase(testCase, suite, options);
                    results.push(result);
                    if (suite.afterEach) {
                        await this.executeHook(suite.afterEach, 'afterEach', framework);
                    }
                    if (options.bail && result.status === TestStatus.FAILED) {
                        break;
                    }
                }
            }
            if (suite.afterAll) {
                await this.executeHook(suite.afterAll, 'afterAll', framework);
            }
            this.results.set(suite.id, results);
            return results;
        }
        catch (error) {
            throw new TestExecutionError(`Failed to execute test suite: ${error.message}`, { suite: suite.id, error });
        }
        finally {
            await this.cleanupEnvironment(suite);
        }
    }
    async executeTestCase(testCase, suite, options = {}) {
        const startTime = new Date();
        const startPerf = performance.now();
        const startMemory = process.memoryUsage();
        const startCpu = process.cpuUsage();
        if (testCase.skipCondition && this.evaluateCondition(testCase.skipCondition)) {
            return this.createSkippedResult(testCase, suite, startTime);
        }
        const timeout = testCase.timeout || options.timeout || 5000;
        const executionId = `${suite.id}-${testCase.id}-${Date.now()}`;
        try {
            const timeoutPromise = this.setupTimeout(executionId, timeout);
            const executionPromise = this.runTestCode(testCase, suite, options);
            const assertions = await Promise.race([
                executionPromise,
                timeoutPromise
            ]);
            const endTime = new Date();
            const duration = performance.now() - startPerf;
            const memoryUsage = this.calculateMemoryUsage(startMemory, process.memoryUsage());
            const cpuUsage = this.calculateCpuUsage(startCpu, process.cpuUsage());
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
        }
        catch (error) {
            const endTime = new Date();
            const duration = performance.now() - startPerf;
            if (error.message === 'TIMEOUT') {
                throw new TestTimeoutError(`Test case timed out after ${timeout}ms`, { testCase: testCase.id, timeout });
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
        }
        finally {
            this.clearTimeout(executionId);
        }
    }
    async executeParallel(testCases, suite, options) {
        const workerCount = options.workers || 4;
        const results = [];
        const failedWorkers = [];
        try {
            const workers = await this.createWorkerPool(workerCount);
            const chunks = this.chunkTests(testCases, workerCount);
            const promises = [];
            for (let i = 0; i < chunks.length; i++) {
                const worker = workers[i];
                const chunk = chunks[i];
                promises.push(this.executeInWorker(worker, chunk, suite, options)
                    .catch(error => {
                    failedWorkers.push(i);
                    throw error;
                }));
            }
            const workerResults = await Promise.allSettled(promises);
            for (const result of workerResults) {
                if (result.status === 'fulfilled') {
                    results.push(...result.value);
                }
            }
            if (failedWorkers.length > 0) {
                throw new ParallelExecutionError(`${failedWorkers.length} workers failed during execution`, failedWorkers);
            }
            return results;
        }
        finally {
            await this.cleanupWorkers();
        }
    }
    async runTestCode(testCase, suite, options) {
        const framework = suite.config?.framework || TestFramework.VITEST;
        const assertions = [];
        try {
            const context = this.createTestContext(testCase, suite, options);
            if (testCase.mocks) {
                await this.setupMocks(testCase.mocks, framework);
            }
            if (testCase.setup) {
                await this.executeCode(testCase.setup, context);
            }
            const testFunction = this.createTestFunction(testCase.code, context);
            await testFunction();
            for (const assertion of testCase.assertions) {
                const result = await this.executeAssertion(assertion, context);
                assertions.push(result);
            }
            if (testCase.teardown) {
                await this.executeCode(testCase.teardown, context);
            }
            if (testCase.mocks) {
                await this.cleanupMocks(testCase.mocks, framework);
            }
        }
        catch (error) {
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
    async executeHook(hookCode, hookType, framework) {
        try {
            const hookFunction = new Function('async', hookCode);
            await hookFunction();
        }
        catch (error) {
            throw new TestExecutionError(`Failed to execute ${hookType} hook: ${error.message}`, { hookType, error });
        }
    }
    async setupEnvironment(suite, options) {
        if (suite.config?.env) {
            for (const [key, value] of Object.entries(suite.config.env)) {
                process.env[key] = value;
            }
        }
        if (options.outputDir) {
            const fs = await import('fs/promises');
            await fs.mkdir(options.outputDir, { recursive: true });
        }
    }
    async cleanupEnvironment(suite) {
        if (suite.config?.env) {
            for (const key of Object.keys(suite.config.env)) {
                delete process.env[key];
            }
        }
        for (const [id, timeout] of this.timeouts) {
            clearTimeout(timeout);
        }
        this.timeouts.clear();
        for (const [id, process] of this.processes) {
            process.kill();
        }
        this.processes.clear();
    }
    setupTimeout(id, timeout) {
        return new Promise((_, reject) => {
            const timer = setTimeout(() => {
                reject(new Error('TIMEOUT'));
            }, timeout);
            this.timeouts.set(id, timer);
        });
    }
    clearTimeout(id) {
        const timeout = this.timeouts.get(id);
        if (timeout) {
            clearTimeout(timeout);
            this.timeouts.delete(id);
        }
    }
    createTestContext(testCase, suite, options) {
        return {
            testCase,
            suite,
            options,
            console: {
                log: (...args) => this.captureOutput('log', args),
                error: (...args) => this.captureOutput('error', args),
                warn: (...args) => this.captureOutput('warn', args),
                info: (...args) => this.captureOutput('info', args)
            },
            expect: this.createExpectFunction(),
            assert: this.createAssertFunction()
        };
    }
    createTestFunction(code, context) {
        const functionBody = `
      return async function() {
        ${code}
      }
    `;
        const contextKeys = Object.keys(context);
        const contextValues = Object.values(context);
        return new Function(...contextKeys, functionBody)(...contextValues);
    }
    async executeCode(code, context) {
        const func = this.createTestFunction(code, context);
        return await func();
    }
    async executeAssertion(assertion, context) {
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
        }
        catch (error) {
            return {
                passed: false,
                actual: 'Error',
                expected: assertion.expected,
                message: error.message,
                stack: error.stack
            };
        }
    }
    compareValues(actual, expected, type) {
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
                }
                catch {
                    return true;
                }
            default:
                return actual === expected;
        }
    }
    async setupMocks(mocks, framework) {
        for (const mock of mocks) {
            if (framework === TestFramework.VITEST) {
            }
            else if (framework === TestFramework.JEST) {
            }
        }
    }
    async cleanupMocks(mocks, framework) {
        if (framework === TestFramework.VITEST) {
        }
        else if (framework === TestFramework.JEST) {
        }
    }
    createExpectFunction() {
        return (actual) => ({
            toBe: (expected) => {
                if (actual !== expected) {
                    throw new Error(`Expected ${actual} to be ${expected}`);
                }
            },
            toEqual: (expected) => {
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
                }
                catch {
                }
            }
        });
    }
    createAssertFunction() {
        return {
            strictEqual: (actual, expected) => {
                if (actual !== expected) {
                    throw new Error(`Expected ${actual} to strictly equal ${expected}`);
                }
            },
            deepStrictEqual: (actual, expected) => {
                if (JSON.stringify(actual) !== JSON.stringify(expected)) {
                    throw new Error(`Expected ${actual} to deep strictly equal ${expected}`);
                }
            },
            throws: (fn) => {
                try {
                    fn();
                    throw new Error(`Expected function to throw`);
                }
                catch {
                }
            }
        };
    }
    captureOutput(type, args) {
        const output = args.map(arg => typeof arg === 'object' ? JSON.stringify(arg) : String(arg)).join(' ');
        console[type](...args);
    }
    evaluateCondition(condition) {
        try {
            const func = new Function(`return ${condition}`);
            return func();
        }
        catch {
            return false;
        }
    }
    createSkippedResult(testCase, suite, startTime) {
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
    calculateMemoryUsage(start, end) {
        return {
            rss: end.rss - start.rss,
            heapTotal: end.heapTotal - start.heapTotal,
            heapUsed: end.heapUsed - start.heapUsed,
            external: end.external - start.external,
            arrayBuffers: end.arrayBuffers - start.arrayBuffers
        };
    }
    calculateCpuUsage(start, end) {
        return {
            user: (end.user - start.user) / 1000,
            system: (end.system - start.system) / 1000
        };
    }
    async createWorkerPool(count) {
        const workers = [];
        for (let i = 0; i < count; i++) {
            const worker = new Worker(__filename, {
                workerData: { workerId: i }
            });
            workers.push(worker);
            this.workers.set(i, worker);
        }
        return workers;
    }
    chunkTests(tests, chunks) {
        const result = [];
        const chunkSize = Math.ceil(tests.length / chunks);
        for (let i = 0; i < tests.length; i += chunkSize) {
            result.push(tests.slice(i, i + chunkSize));
        }
        return result;
    }
    async executeInWorker(worker, tests, suite, options) {
        return new Promise((resolve, reject) => {
            worker.postMessage({ tests, suite, options });
            worker.on('message', (results) => {
                resolve(results);
            });
            worker.on('error', (error) => {
                reject(error);
            });
        });
    }
    async cleanupWorkers() {
        for (const [id, worker] of this.workers) {
            await worker.terminate();
        }
        this.workers.clear();
    }
    getResults(suiteId) {
        return this.results.get(suiteId);
    }
    clearResults() {
        this.results.clear();
    }
}
