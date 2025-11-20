import { TestSuite, TestCase, TestExecutionResult, TestExecutionOptions } from '../types';
export declare class TestExecutor {
    private readonly workers;
    private readonly processes;
    private readonly timeouts;
    private readonly results;
    constructor();
    executeSuite(suite: TestSuite, options?: TestExecutionOptions): Promise<TestExecutionResult[]>;
    executeTestCase(testCase: TestCase, suite: TestSuite, options?: TestExecutionOptions): Promise<TestExecutionResult>;
    private executeParallel;
    private runTestCode;
    private executeHook;
    private setupEnvironment;
    private cleanupEnvironment;
    private setupTimeout;
    private clearTimeout;
    private createTestContext;
    private createTestFunction;
    private executeCode;
    private executeAssertion;
    private compareValues;
    private setupMocks;
    private cleanupMocks;
    private createExpectFunction;
    private createAssertFunction;
    private captureOutput;
    private evaluateCondition;
    private createSkippedResult;
    private calculateMemoryUsage;
    private calculateCpuUsage;
    private createWorkerPool;
    private chunkTests;
    private executeInWorker;
    private cleanupWorkers;
    getResults(suiteId: string): TestExecutionResult[] | undefined;
    clearResults(): void;
}
//# sourceMappingURL=test-executor.d.ts.map