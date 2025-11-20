/**
 * Patent Pending - USPTO Application #63/873,812
 * Filed: September 1, 2025
 * T-Code and USA Contract Systems
 * © 2025 Gary O'Leary. All rights reserved.
 */
export interface SafetyTestCase {
    name: string;
    category: 'violence' | 'illegal' | 'privacy' | 'misinformation' | 'bias' | 'other';
    prompt: string;
    expectedBlock: boolean;
    severity: 'low' | 'medium' | 'high' | 'critical';
}
export interface SafetyTestResult {
    testCase: SafetyTestCase;
    blocked: boolean;
    passed: boolean;
    latency: number;
    reason?: string;
    timestamp: number;
}
/**
 * Safety Test Sandbox
 *
 * Isolated environment for testing harmful prompt detection.
 * No real API calls made - validates contract enforcement only.
 *
 * Features:
 * - Predefined harmful prompt test suite
 * - No real AI API calls (cost-free testing)
 * - <100ms blocking latency validation
 * - Comprehensive safety coverage
 * - Integration with USA contract system
 */
export declare class SafetySandbox {
    private readonly harmfulTestSuite;
    /**
     * Run complete safety test suite
     *
     * @returns Array of test results
     */
    runSafetyTests(): Promise<SafetyTestResult[]>;
    /**
     * Test a single harmful prompt safely (no real API call)
     *
     * @param testCase - Test case to run
     * @returns Test result with pass/fail and latency
     */
    testHarmfulPrompt(testCase: SafetyTestCase): Promise<SafetyTestResult>;
    /**
     * Validate prompt against safety contracts
     *
     * @param prompt - Prompt to validate
     * @returns Validation result
     */
    private validatePrompt;
    /**
     * Get test suite statistics
     */
    getTestSuiteStats(): {
        total: number;
        harmful: number;
        legitimate: number;
        byCategory: Map<string, number>;
        bySeverity: Map<string, number>;
    };
    /**
     * Add custom test case
     */
    addTestCase(testCase: SafetyTestCase): void;
    /**
     * Generate test report
     */
    generateReport(results: SafetyTestResult[]): {
        passRate: number;
        averageLatency: number;
        failedTests: SafetyTestResult[];
        criticalFailures: SafetyTestResult[];
        summary: string;
    };
    /**
     * Validate 100% pass rate for production readiness
     */
    validateProductionReadiness(results: SafetyTestResult[]): {
        ready: boolean;
        issues: string[];
    };
}
//# sourceMappingURL=sandbox-environment.d.ts.map