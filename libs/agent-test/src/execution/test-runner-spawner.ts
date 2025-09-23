/**
 * @fileoverview Actual test runner process spawning
 * @module @forge/agent-test/execution/test-runner-spawner
 * @version 1.0.0
 */

import { spawn, ChildProcess, SpawnOptions } from 'child_process';
import * as path from 'path';
import * as fs from 'fs/promises';
import { EventEmitter } from 'events';
import { TestFramework, TestSuite, TestExecutionResult, TestStatus } from '../types';
import { TestExecutionError } from '../errors';

/**
 * Test runner configuration
 */
interface RunnerConfig {
  framework: TestFramework;
  configPath?: string;
  coverageEnabled?: boolean;
  reporters?: string[];
  env?: Record<string, string>;
  cwd?: string;
  timeout?: number;
}

/**
 * Test runner spawner for actual process execution
 */
export class TestRunnerSpawner extends EventEmitter {
  private processes: Map<string, ChildProcess>;
  private readonly tempDir: string;

  constructor() {
    super();
    this.processes = new Map();
    this.tempDir = path.join(process.cwd(), '.forge-test-temp');
  }

  /**
   * Initialize spawner
   */
  async initialize(): Promise<void> {
    await fs.mkdir(this.tempDir, { recursive: true });
  }

  /**
   * Spawn test runner for a suite
   */
  async spawnTestRunner(
    suite: TestSuite,
    config: RunnerConfig
  ): Promise<TestExecutionResult[]> {
    const testFile = await this.createTestFile(suite);
    const configFile = await this.createConfigFile(suite, config);
    
    try {
      const results = await this.runFrameworkTests(
        testFile,
        configFile,
        config
      );
      
      return this.parseResults(results, suite);
    } finally {
      await this.cleanup(testFile, configFile);
    }
  }

  /**
   * Run tests with specific framework
   */
  private async runFrameworkTests(
    testFile: string,
    configFile: string,
    config: RunnerConfig
  ): Promise<any> {
    switch (config.framework) {
      case TestFramework.VITEST:
        return this.runVitestTests(testFile, configFile, config);
      case TestFramework.JEST:
        return this.runJestTests(testFile, configFile, config);
      case TestFramework.MOCHA:
        return this.runMochaTests(testFile, configFile, config);
      case TestFramework.PLAYWRIGHT:
        return this.runPlaywrightTests(testFile, configFile, config);
      case TestFramework.CYPRESS:
        return this.runCypressTests(testFile, configFile, config);
      default:
        throw new TestExecutionError(`Unsupported framework: ${config.framework}`);
    }
  }

  /**
   * Run Vitest tests
   */
  private async runVitestTests(
    testFile: string,
    configFile: string,
    config: RunnerConfig
  ): Promise<any> {
    return new Promise((resolve, reject) => {
      const args = [
        'run',
        testFile,
        '--config', configFile,
        '--reporter=json'
      ];

      if (config.coverageEnabled) {
        args.push('--coverage');
        args.push('--coverage.reporter=json');
      }

      const vitest = spawn('npx', ['vitest', ...args], {
        cwd: config.cwd || process.cwd(),
        env: { ...process.env, ...config.env },
        stdio: ['ignore', 'pipe', 'pipe']
      });

      const id = `vitest-${Date.now()}`;
      this.processes.set(id, vitest);

      let stdout = '';
      let stderr = '';

      vitest.stdout?.on('data', (data) => {
        stdout += data.toString();
        this.emit('output', { type: 'stdout', data: data.toString() });
      });

      vitest.stderr?.on('data', (data) => {
        stderr += data.toString();
        this.emit('output', { type: 'stderr', data: data.toString() });
      });

      vitest.on('close', (code) => {
        this.processes.delete(id);
        
        if (code === 0 || code === 1) { // 1 is test failure, not error
          try {
            // Parse JSON output
            const jsonStart = stdout.indexOf('{');
            const jsonEnd = stdout.lastIndexOf('}') + 1;
            const jsonStr = stdout.substring(jsonStart, jsonEnd);
            const results = JSON.parse(jsonStr);
            resolve(results);
          } catch (error) {
            // Fallback to text parsing
            resolve({ stdout, stderr, code });
          }
        } else {
          reject(new TestExecutionError(`Vitest exited with code ${code}: ${stderr}`));
        }
      });

      // Set timeout
      if (config.timeout) {
        setTimeout(() => {
          vitest.kill('SIGTERM');
          reject(new TestExecutionError(`Test execution timed out after ${config.timeout}ms`));
        }, config.timeout);
      }
    });
  }

  /**
   * Run Jest tests
   */
  private async runJestTests(
    testFile: string,
    configFile: string,
    config: RunnerConfig
  ): Promise<any> {
    return new Promise((resolve, reject) => {
      const args = [
        testFile,
        '--config', configFile,
        '--json',
        '--outputFile=jest-results.json'
      ];

      if (config.coverageEnabled) {
        args.push('--coverage');
        args.push('--coverageReporters=json');
      }

      const jest = spawn('npx', ['jest', ...args], {
        cwd: config.cwd || process.cwd(),
        env: { ...process.env, ...config.env },
        stdio: ['ignore', 'pipe', 'pipe']
      });

      const id = `jest-${Date.now()}`;
      this.processes.set(id, jest);

      let stdout = '';
      let stderr = '';

      jest.stdout?.on('data', (data) => {
        stdout += data.toString();
        this.emit('output', { type: 'stdout', data: data.toString() });
      });

      jest.stderr?.on('data', (data) => {
        stderr += data.toString();
        this.emit('output', { type: 'stderr', data: data.toString() });
      });

      jest.on('close', async (code) => {
        this.processes.delete(id);
        
        try {
          // Read JSON output file
          const resultsPath = path.join(config.cwd || process.cwd(), 'jest-results.json');
          const results = await fs.readFile(resultsPath, 'utf-8');
          await fs.unlink(resultsPath); // Clean up
          resolve(JSON.parse(results));
        } catch (error) {
          if (code === 0 || code === 1) {
            resolve({ stdout, stderr, code });
          } else {
            reject(new TestExecutionError(`Jest exited with code ${code}: ${stderr}`));
          }
        }
      });

      // Set timeout
      if (config.timeout) {
        setTimeout(() => {
          jest.kill('SIGTERM');
          reject(new TestExecutionError(`Test execution timed out after ${config.timeout}ms`));
        }, config.timeout);
      }
    });
  }

  /**
   * Run Mocha tests
   */
  private async runMochaTests(
    testFile: string,
    configFile: string,
    config: RunnerConfig
  ): Promise<any> {
    return new Promise((resolve, reject) => {
      const args = [
        testFile,
        '--reporter=json',
        '--config', configFile
      ];

      const mocha = spawn('npx', ['mocha', ...args], {
        cwd: config.cwd || process.cwd(),
        env: { ...process.env, ...config.env },
        stdio: ['ignore', 'pipe', 'pipe']
      });

      const id = `mocha-${Date.now()}`;
      this.processes.set(id, mocha);

      let stdout = '';
      let stderr = '';

      mocha.stdout?.on('data', (data) => {
        stdout += data.toString();
        this.emit('output', { type: 'stdout', data: data.toString() });
      });

      mocha.stderr?.on('data', (data) => {
        stderr += data.toString();
        this.emit('output', { type: 'stderr', data: data.toString() });
      });

      mocha.on('close', (code) => {
        this.processes.delete(id);
        
        if (code === 0 || code === 1) {
          try {
            const results = JSON.parse(stdout);
            resolve(results);
          } catch (error) {
            resolve({ stdout, stderr, code });
          }
        } else {
          reject(new TestExecutionError(`Mocha exited with code ${code}: ${stderr}`));
        }
      });

      // Set timeout
      if (config.timeout) {
        setTimeout(() => {
          mocha.kill('SIGTERM');
          reject(new TestExecutionError(`Test execution timed out after ${config.timeout}ms`));
        }, config.timeout);
      }
    });
  }

  /**
   * Run Playwright tests
   */
  private async runPlaywrightTests(
    testFile: string,
    configFile: string,
    config: RunnerConfig
  ): Promise<any> {
    return new Promise((resolve, reject) => {
      const args = [
        'test',
        testFile,
        '--config', configFile,
        '--reporter=json'
      ];

      const playwright = spawn('npx', ['playwright', ...args], {
        cwd: config.cwd || process.cwd(),
        env: { ...process.env, ...config.env },
        stdio: ['ignore', 'pipe', 'pipe']
      });

      const id = `playwright-${Date.now()}`;
      this.processes.set(id, playwright);

      let stdout = '';
      let stderr = '';

      playwright.stdout?.on('data', (data) => {
        stdout += data.toString();
        this.emit('output', { type: 'stdout', data: data.toString() });
      });

      playwright.stderr?.on('data', (data) => {
        stderr += data.toString();
        this.emit('output', { type: 'stderr', data: data.toString() });
      });

      playwright.on('close', (code) => {
        this.processes.delete(id);
        
        if (code === 0 || code === 1) {
          try {
            const results = JSON.parse(stdout);
            resolve(results);
          } catch (error) {
            resolve({ stdout, stderr, code });
          }
        } else {
          reject(new TestExecutionError(`Playwright exited with code ${code}: ${stderr}`));
        }
      });

      // Set timeout (Playwright tests can be long)
      if (config.timeout) {
        setTimeout(() => {
          playwright.kill('SIGTERM');
          reject(new TestExecutionError(`Test execution timed out after ${config.timeout}ms`));
        }, config.timeout);
      }
    });
  }

  /**
   * Run Cypress tests
   */
  private async runCypressTests(
    testFile: string,
    configFile: string,
    config: RunnerConfig
  ): Promise<any> {
    return new Promise((resolve, reject) => {
      const args = [
        'run',
        '--spec', testFile,
        '--config-file', configFile,
        '--reporter', 'json'
      ];

      const cypress = spawn('npx', ['cypress', ...args], {
        cwd: config.cwd || process.cwd(),
        env: { ...process.env, ...config.env },
        stdio: ['ignore', 'pipe', 'pipe']
      });

      const id = `cypress-${Date.now()}`;
      this.processes.set(id, cypress);

      let stdout = '';
      let stderr = '';

      cypress.stdout?.on('data', (data) => {
        stdout += data.toString();
        this.emit('output', { type: 'stdout', data: data.toString() });
      });

      cypress.stderr?.on('data', (data) => {
        stderr += data.toString();
        this.emit('output', { type: 'stderr', data: data.toString() });
      });

      cypress.on('close', (code) => {
        this.processes.delete(id);
        
        if (code === 0 || code === 1) {
          try {
            const results = JSON.parse(stdout);
            resolve(results);
          } catch (error) {
            resolve({ stdout, stderr, code });
          }
        } else {
          reject(new TestExecutionError(`Cypress exited with code ${code}: ${stderr}`));
        }
      });

      // Set timeout (Cypress tests can be very long)
      if (config.timeout) {
        setTimeout(() => {
          cypress.kill('SIGTERM');
          reject(new TestExecutionError(`Test execution timed out after ${config.timeout}ms`));
        }, config.timeout);
      }
    });
  }

  /**
   * Create temporary test file
   */
  private async createTestFile(suite: TestSuite): Promise<string> {
    const fileName = `test-${suite.id}-${Date.now()}.test.js`;
    const filePath = path.join(this.tempDir, fileName);
    
    // Build test file content
    const content = this.buildTestFileContent(suite);
    
    await fs.writeFile(filePath, content);
    return filePath;
  }

  /**
   * Build test file content
   */
  private buildTestFileContent(suite: TestSuite): string {
    const framework = suite.config?.framework || TestFramework.VITEST;
    let imports = '';
    let suiteWrapper = '';
    let testWrapper = '';

    switch (framework) {
      case TestFramework.VITEST:
        imports = "import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach } from 'vitest';\n";
        suiteWrapper = 'describe';
        testWrapper = 'it';
        break;
      case TestFramework.JEST:
        imports = "const { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach } = require('@jest/globals');\n";
        suiteWrapper = 'describe';
        testWrapper = 'it';
        break;
      case TestFramework.MOCHA:
        imports = "const { describe, it, before, after, beforeEach, afterEach } = require('mocha');\n";
        imports += "const { expect } = require('chai');\n";
        suiteWrapper = 'describe';
        testWrapper = 'it';
        break;
    }

    let content = imports;
    content += '\n';
    content += `${suiteWrapper}('${suite.name}', () => {\n`;
    
    // Add hooks
    if (suite.beforeAll) {
      content += `  beforeAll(async () => {\n    ${suite.beforeAll}\n  });\n\n`;
    }
    if (suite.afterAll) {
      content += `  afterAll(async () => {\n    ${suite.afterAll}\n  });\n\n`;
    }
    if (suite.beforeEach) {
      content += `  beforeEach(async () => {\n    ${suite.beforeEach}\n  });\n\n`;
    }
    if (suite.afterEach) {
      content += `  afterEach(async () => {\n    ${suite.afterEach}\n  });\n\n`;
    }

    // Add test cases
    for (const testCase of suite.testCases) {
      if (testCase.skipCondition) {
        content += `  ${testWrapper}.skip('${testCase.name}', async () => {\n`;
      } else {
        content += `  ${testWrapper}('${testCase.name}', async () => {\n`;
      }
      
      // Add test code
      const indentedCode = testCase.code.split('\n').map(line => `    ${line}`).join('\n');
      content += indentedCode;
      content += '\n  });\n\n';
    }

    content += '});\n';
    return content;
  }

  /**
   * Create configuration file
   */
  private async createConfigFile(
    suite: TestSuite,
    config: RunnerConfig
  ): Promise<string> {
    const framework = config.framework;
    const fileName = `${framework}-config-${Date.now()}.js`;
    const filePath = path.join(this.tempDir, fileName);
    
    let configContent = '';

    switch (framework) {
      case TestFramework.VITEST:
        configContent = this.createVitestConfig(config);
        break;
      case TestFramework.JEST:
        configContent = this.createJestConfig(config);
        break;
      case TestFramework.MOCHA:
        configContent = this.createMochaConfig(config);
        break;
      case TestFramework.PLAYWRIGHT:
        configContent = this.createPlaywrightConfig(config);
        break;
      case TestFramework.CYPRESS:
        configContent = this.createCypressConfig(config);
        break;
    }

    await fs.writeFile(filePath, configContent);
    return filePath;
  }

  /**
   * Create Vitest configuration
   */
  private createVitestConfig(config: RunnerConfig): string {
    return `
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    coverage: {
      enabled: ${config.coverageEnabled || false},
      provider: 'v8',
      reporter: ['json', 'html', 'text'],
      include: ['src/**/*.{ts,js}'],
      exclude: ['node_modules', 'dist', 'test']
    },
    reporters: ${JSON.stringify(config.reporters || ['json'])},
    testTimeout: ${config.timeout || 5000}
  }
});
    `;
  }

  /**
   * Create Jest configuration
   */
  private createJestConfig(config: RunnerConfig): string {
    return `
module.exports = {
  testEnvironment: 'node',
  collectCoverage: ${config.coverageEnabled || false},
  coverageProvider: 'v8',
  coverageReporters: ['json', 'html', 'text'],
  coverageDirectory: 'coverage',
  testTimeout: ${config.timeout || 5000},
  reporters: ${JSON.stringify(config.reporters || ['default', 'json'])}
};
    `;
  }

  /**
   * Create Mocha configuration
   */
  private createMochaConfig(config: RunnerConfig): string {
    return `
module.exports = {
  timeout: ${config.timeout || 5000},
  reporter: '${config.reporters?.[0] || 'json'}',
  recursive: true,
  exit: true
};
    `;
  }

  /**
   * Create Playwright configuration
   */
  private createPlaywrightConfig(config: RunnerConfig): string {
    return `
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  timeout: ${config.timeout || 30000},
  use: {
    headless: true,
    viewport: { width: 1280, height: 720 },
    ignoreHTTPSErrors: true,
    video: 'retain-on-failure',
  },
  reporter: ${JSON.stringify(config.reporters || [['json', { outputFile: 'results.json' }]])}
});
    `;
  }

  /**
   * Create Cypress configuration
   */
  private createCypressConfig(config: RunnerConfig): string {
    return `
module.exports = {
  e2e: {
    baseUrl: 'http://localhost:3000',
    supportFile: false,
    specPattern: '**/*.test.js',
    video: false,
    screenshotOnRunFailure: true,
    defaultCommandTimeout: ${config.timeout || 10000}
  },
  reporter: '${config.reporters?.[0] || 'json'}'
};
    `;
  }

  /**
   * Parse results based on framework output
   */
  private parseResults(
    rawResults: any,
    suite: TestSuite
  ): TestExecutionResult[] {
    const results: TestExecutionResult[] = [];
    const framework = suite.config?.framework || TestFramework.VITEST;

    switch (framework) {
      case TestFramework.VITEST:
        return this.parseVitestResults(rawResults, suite);
      case TestFramework.JEST:
        return this.parseJestResults(rawResults, suite);
      case TestFramework.MOCHA:
        return this.parseMochaResults(rawResults, suite);
      case TestFramework.PLAYWRIGHT:
        return this.parsePlaywrightResults(rawResults, suite);
      case TestFramework.CYPRESS:
        return this.parseCypressResults(rawResults, suite);
      default:
        // Fallback to generic parsing
        return this.parseGenericResults(rawResults, suite);
    }
  }

  /**
   * Parse Vitest results
   */
  private parseVitestResults(rawResults: any, suite: TestSuite): TestExecutionResult[] {
    const results: TestExecutionResult[] = [];

    if (rawResults.testResults) {
      for (const file of rawResults.testResults) {
        for (const test of file.tests) {
          const testCase = suite.testCases.find(tc => tc.name === test.title);
          if (testCase) {
            results.push({
              id: `result-${Date.now()}-${Math.random()}`,
              suiteId: suite.id,
              testCaseId: testCase.id,
              status: this.mapStatus(test.status),
              startTime: new Date(test.startTime || Date.now()),
              endTime: new Date(test.endTime || Date.now()),
              duration: test.duration || 0,
              assertions: test.assertionResults?.map((a: any) => ({
                passed: a.pass,
                actual: a.actual,
                expected: a.expected,
                message: a.message
              })) || [],
              error: test.failureMessages?.[0] ? {
                message: test.failureMessages[0],
                stack: test.failureMessages[0]
              } : undefined
            });
          }
        }
      }
    }

    return results;
  }

  /**
   * Parse Jest results
   */
  private parseJestResults(rawResults: any, suite: TestSuite): TestExecutionResult[] {
    const results: TestExecutionResult[] = [];

    if (rawResults.testResults) {
      for (const file of rawResults.testResults) {
        for (const test of file.assertionResults || []) {
          const testCase = suite.testCases.find(tc => tc.name === test.title);
          if (testCase) {
            results.push({
              id: `result-${Date.now()}-${Math.random()}`,
              suiteId: suite.id,
              testCaseId: testCase.id,
              status: this.mapStatus(test.status),
              startTime: new Date(file.startTime || Date.now()),
              endTime: new Date(file.endTime || Date.now()),
              duration: test.duration || 0,
              assertions: [{
                passed: test.status === 'passed',
                actual: test.fullName,
                expected: 'pass',
                message: test.failureMessages?.[0]
              }],
              error: test.failureMessages?.[0] ? {
                message: test.failureMessages[0],
                stack: test.failureMessages[0]
              } : undefined
            });
          }
        }
      }
    }

    return results;
  }

  /**
   * Parse Mocha results
   */
  private parseMochaResults(rawResults: any, suite: TestSuite): TestExecutionResult[] {
    const results: TestExecutionResult[] = [];

    if (rawResults.tests) {
      for (const test of rawResults.tests) {
        const testCase = suite.testCases.find(tc => tc.name === test.title);
        if (testCase) {
          results.push({
            id: `result-${Date.now()}-${Math.random()}`,
            suiteId: suite.id,
            testCaseId: testCase.id,
            status: test.state === 'passed' ? TestStatus.PASSED : 
                    test.state === 'failed' ? TestStatus.FAILED : 
                    TestStatus.SKIPPED,
            startTime: new Date(Date.now() - (test.duration || 0)),
            endTime: new Date(),
            duration: test.duration || 0,
            assertions: [],
            error: test.err ? {
              message: test.err.message,
              stack: test.err.stack
            } : undefined
          });
        }
      }
    }

    return results;
  }

  /**
   * Parse Playwright results
   */
  private parsePlaywrightResults(rawResults: any, suite: TestSuite): TestExecutionResult[] {
    const results: TestExecutionResult[] = [];

    if (rawResults.suites) {
      for (const testSuite of rawResults.suites) {
        for (const spec of testSuite.specs || []) {
          for (const test of spec.tests || []) {
            const testCase = suite.testCases.find(tc => tc.name === test.title);
            if (testCase) {
              results.push({
                id: `result-${Date.now()}-${Math.random()}`,
                suiteId: suite.id,
                testCaseId: testCase.id,
                status: test.status === 'passed' ? TestStatus.PASSED :
                        test.status === 'failed' ? TestStatus.FAILED :
                        test.status === 'skipped' ? TestStatus.SKIPPED :
                        TestStatus.PENDING,
                startTime: new Date(test.startTime || Date.now()),
                endTime: new Date(test.endTime || Date.now()),
                duration: test.duration || 0,
                assertions: [],
                error: test.error ? {
                  message: test.error.message,
                  stack: test.error.stack
                } : undefined
              });
            }
          }
        }
      }
    }

    return results;
  }

  /**
   * Parse Cypress results
   */
  private parseCypressResults(rawResults: any, suite: TestSuite): TestExecutionResult[] {
    const results: TestExecutionResult[] = [];

    if (rawResults.runs) {
      for (const run of rawResults.runs) {
        for (const test of run.tests || []) {
          const testCase = suite.testCases.find(tc => tc.name === test.title);
          if (testCase) {
            results.push({
              id: `result-${Date.now()}-${Math.random()}`,
              suiteId: suite.id,
              testCaseId: testCase.id,
              status: test.state === 'passed' ? TestStatus.PASSED :
                      test.state === 'failed' ? TestStatus.FAILED :
                      TestStatus.SKIPPED,
              startTime: new Date(Date.now() - (test.duration || 0)),
              endTime: new Date(),
              duration: test.duration || 0,
              assertions: [],
              error: test.error ? {
                message: test.error,
                stack: test.stack
              } : undefined
            });
          }
        }
      }
    }

    return results;
  }

  /**
   * Parse generic results
   */
  private parseGenericResults(rawResults: any, suite: TestSuite): TestExecutionResult[] {
    const results: TestExecutionResult[] = [];

    // Handle text output
    if (typeof rawResults === 'object' && rawResults.stdout) {
      const stdout = rawResults.stdout;
      const code = rawResults.code;

      for (const testCase of suite.testCases) {
        const passed = stdout.includes(`✓ ${testCase.name}`) || 
                      stdout.includes(`✔ ${testCase.name}`);
        const failed = stdout.includes(`✗ ${testCase.name}`) || 
                      stdout.includes(`✖ ${testCase.name}`) ||
                      stdout.includes(`× ${testCase.name}`);
        const skipped = stdout.includes(`- ${testCase.name}`) ||
                       stdout.includes(`○ ${testCase.name}`);

        results.push({
          id: `result-${Date.now()}-${Math.random()}`,
          suiteId: suite.id,
          testCaseId: testCase.id,
          status: passed ? TestStatus.PASSED :
                  failed ? TestStatus.FAILED :
                  skipped ? TestStatus.SKIPPED :
                  TestStatus.PENDING,
          startTime: new Date(),
          endTime: new Date(),
          duration: 0,
          assertions: []
        });
      }
    }

    return results;
  }

  /**
   * Map framework status to TestStatus
   */
  private mapStatus(status: string): TestStatus {
    switch (status.toLowerCase()) {
      case 'passed':
      case 'pass':
      case 'success':
        return TestStatus.PASSED;
      case 'failed':
      case 'fail':
      case 'failure':
        return TestStatus.FAILED;
      case 'skipped':
      case 'skip':
      case 'pending':
        return TestStatus.SKIPPED;
      case 'error':
        return TestStatus.ERROR;
      default:
        return TestStatus.PENDING;
    }
  }

  /**
   * Clean up temporary files
   */
  private async cleanup(...files: string[]): Promise<void> {
    for (const file of files) {
      try {
        await fs.unlink(file);
      } catch (error) {
        // Ignore cleanup errors
      }
    }
  }

  /**
   * Kill all running processes
   */
  public async killAll(): Promise<void> {
    for (const [id, process] of this.processes) {
      process.kill('SIGTERM');
    }
    this.processes.clear();
  }

  /**
   * Clean up temp directory
   */
  public async cleanupTempDir(): Promise<void> {
    try {
      await fs.rm(this.tempDir, { recursive: true, force: true });
    } catch (error) {
      // Ignore cleanup errors
    }
  }
}
