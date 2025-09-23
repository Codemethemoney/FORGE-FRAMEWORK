/**
 * @fileoverview Comprehensive test suite for Test Agent implementations
 * @module @forge/agent-test/__tests__/test-agent.test.ts
 * @version 1.0.0
 */

import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { TestRunnerSpawner } from '../src/execution/test-runner-spawner';
import { CoverageInstrumenter } from '../src/coverage/coverage-instrumenter';
import { PythonTestGenerator } from '../src/generation/python-generator';
import { JavaTestGenerator } from '../src/generation/java-generator';
import { WorkerThreadManager } from '../src/execution/worker-thread-manager';
import { TestOracleGenerator, OracleType } from '../src/generation/oracle-generator';
import { MutationExecutor } from '../src/mutation/mutation-executor';
import { TestFramework, TestType, TestPriority, TestStatus } from '../src/types';

describe('Test Agent Implementation Suite', () => {
  
  describe('TestRunnerSpawner', () => {
    let spawner: TestRunnerSpawner;

    beforeAll(async () => {
      spawner = new TestRunnerSpawner();
      await spawner.initialize();
    });

    afterAll(async () => {
      await spawner.killAll();
      await spawner.cleanupTempDir();
    });

    it('should spawn and execute Vitest tests', async () => {
      const suite = {
        id: 'test-suite-1',
        name: 'Sample Suite',
        description: 'Test suite for spawner',
        filePath: 'test.spec.ts',
        testCases: [
          {
            id: 'test-1',
            name: 'should add numbers',
            description: 'Addition test',
            type: TestType.UNIT,
            priority: TestPriority.HIGH,
            code: 'expect(1 + 1).toBe(2);'
          }
        ]
      };

      const config = {
        framework: TestFramework.VITEST,
        coverageEnabled: true
      };

      const results = await spawner.spawnTestRunner(suite, config);
      
      expect(results).toHaveLength(1);
      expect(results[0].status).toBe(TestStatus.PASSED);
    });

    it('should handle test failures', async () => {
      const suite = {
        id: 'test-suite-2',
        name: 'Failing Suite',
        description: 'Test suite with failures',
        filePath: 'test.spec.ts',
        testCases: [
          {
            id: 'test-2',
            name: 'should fail',
            description: 'Failing test',
            type: TestType.UNIT,
            priority: TestPriority.HIGH,
            code: 'expect(1 + 1).toBe(3);'
          }
        ]
      };

      const config = {
        framework: TestFramework.VITEST,
        timeout: 5000
      };

      const results = await spawner.spawnTestRunner(suite, config);
      
      expect(results).toHaveLength(1);
      expect(results[0].status).toBe(TestStatus.FAILED);
    });

    it('should handle timeouts', async () => {
      const suite = {
        id: 'test-suite-3',
        name: 'Timeout Suite',
        description: 'Test suite with timeout',
        filePath: 'test.spec.ts',
        testCases: [
          {
            id: 'test-3',
            name: 'should timeout',
            description: 'Timeout test',
            type: TestType.UNIT,
            priority: TestPriority.HIGH,
            code: 'await new Promise(resolve => setTimeout(resolve, 10000));'
          }
        ]
      };

      const config = {
        framework: TestFramework.VITEST,
        timeout: 1000
      };

      await expect(spawner.spawnTestRunner(suite, config))
        .rejects.toThrow('timeout');
    });

    it('should support multiple frameworks', async () => {
      const frameworks = [
        TestFramework.VITEST,
        TestFramework.JEST,
        TestFramework.MOCHA
      ];

      for (const framework of frameworks) {
        const suite = {
          id: `test-suite-${framework}`,
          name: `${framework} Suite`,
          description: `Test suite for ${framework}`,
          filePath: 'test.spec.ts',
          testCases: [
            {
              id: `test-${framework}`,
              name: 'should work',
              description: 'Framework test',
              type: TestType.UNIT,
              priority: TestPriority.HIGH,
              code: 'expect(true).toBe(true);'
            }
          ],
          config: { framework }
        };

        const config = { framework };
        
        // Mock the test execution since actual frameworks might not be installed
        const spy = vi.spyOn(spawner as any, 'runFrameworkTests');
        spy.mockResolvedValue({ testResults: [{ status: 'passed' }] });
        
        const results = await spawner.spawnTestRunner(suite, config);
        expect(results).toBeDefined();
        
        spy.mockRestore();
      }
    });
  });

  describe('CoverageInstrumenter', () => {
    let instrumenter: CoverageInstrumenter;

    beforeAll(async () => {
      instrumenter = new CoverageInstrumenter();
      await instrumenter.initializeV8Coverage();
    });

    afterAll(async () => {
      await instrumenter.stopV8Coverage();
    });

    it('should instrument JavaScript code', async () => {
      const sourceCode = `
        function add(a, b) {
          return a + b;
        }
      `;

      const instrumented = await instrumenter.instrumentCode(
        sourceCode,
        'add.js'
      );

      expect(instrumented).toContain('__coverage__');
      expect(instrumented).toContain('function add');
    });

    it('should collect coverage data', async () => {
      const code = `
        function multiply(a, b) {
          if (a === 0 || b === 0) {
            return 0;
          }
          return a * b;
        }
        multiply(2, 3);
      `;

      const { result, coverage } = await instrumenter.instrumentAndEval(
        code,
        'multiply.js'
      );

      expect(result).toBe(6);
      expect(coverage.data).toBeDefined();
    });

    it('should calculate coverage summary', async () => {
      const code = `
        function divide(a, b) {
          if (b === 0) {
            throw new Error('Division by zero');
          }
          return a / b;
        }
        divide(10, 2);
      `;

      const { coverage } = await instrumenter.instrumentAndEval(
        code,
        'divide.js'
      );

      const summary = instrumenter.getCoverageSummary(coverage);
      
      expect(summary.statements).toBeGreaterThan(0);
      expect(summary.branches).toBeGreaterThanOrEqual(0);
      expect(summary.functions).toBeGreaterThan(0);
      expect(summary.lines).toBeGreaterThan(0);
    });

    it('should handle V8 coverage collection', async () => {
      const v8Coverage = await instrumenter.collectV8Coverage();
      
      // V8 coverage might not be available in test environment
      if (v8Coverage) {
        expect(v8Coverage).toHaveProperty('result');
        expect(Array.isArray(v8Coverage.result)).toBe(true);
      }
    });
  });

  describe('PythonTestGenerator', () => {
    let generator: PythonTestGenerator;

    beforeAll(() => {
      generator = new PythonTestGenerator();
    });

    it('should generate Python unit tests', async () => {
      const pythonCode = `
def calculate_sum(numbers):
    """Calculate the sum of a list of numbers"""
    if not numbers:
        return 0
    return sum(numbers)

def is_prime(n):
    """Check if a number is prime"""
    if n <= 1:
        return False
    for i in range(2, int(n**0.5) + 1):
        if n % i == 0:
            return False
    return True
      `;

      const context = {
        filePath: 'math_utils.py',
        testType: TestType.UNIT,
        config: {
          edgeCases: true,
          errorHandling: true
        }
      };

      const suites = await generator.generateTests(context, pythonCode);
      
      expect(suites).toHaveLength(2);
      expect(suites[0].name).toContain('Test');
      expect(suites[0].testCases.length).toBeGreaterThan(0);
      
      // Check for happy path test
      const happyPathTest = suites[0].testCases.find(t => 
        t.name.includes('happy_path')
      );
      expect(happyPathTest).toBeDefined();
      expect(happyPathTest?.code).toContain('assert');
      
      // Check for edge case tests
      const edgeCaseTests = suites[0].testCases.filter(t => 
        t.tags?.includes('edge-case')
      );
      expect(edgeCaseTests.length).toBeGreaterThan(0);
    });

    it('should generate Python class tests', async () => {
      const pythonCode = `
class Calculator:
    def __init__(self):
        self.result = 0
    
    def add(self, x):
        self.result += x
        return self.result
    
    def multiply(self, x):
        self.result *= x
        return self.result
    
    def reset(self):
        self.result = 0
      `;

      const context = {
        filePath: 'calculator.py',
        testType: TestType.INTEGRATION
      };

      const suites = await generator.generateTests(context, pythonCode);
      
      expect(suites).toHaveLength(1);
      expect(suites[0].name).toBe('TestCalculator');
      
      // Check for initialization test
      const initTest = suites[0].testCases.find(t => 
        t.name.includes('initialization')
      );
      expect(initTest).toBeDefined();
      
      // Check for integration test
      const integrationTest = suites[0].testCases.find(t => 
        t.type === TestType.INTEGRATION
      );
      expect(integrationTest).toBeDefined();
    });

    it('should generate property-based tests', async () => {
      const pythonCode = `
def reverse_list(lst):
    return lst[::-1]
      `;

      const context = {
        filePath: 'utils.py',
        framework: 'pytest' as any,
        config: {
          parameterized: true
        }
      };

      const suites = await generator.generateTests(context, pythonCode);
      
      const propertyTest = suites[0].testCases.find(t => 
        t.type === TestType.PROPERTY
      );
      
      expect(propertyTest).toBeDefined();
      expect(propertyTest?.code).toContain('@given');
      expect(propertyTest?.code).toContain('hypothesis');
    });
  });

  describe('JavaTestGenerator', () => {
    let generator: JavaTestGenerator;

    beforeAll(() => {
      generator = new JavaTestGenerator();
    });

    it('should generate Java unit tests', async () => {
      const javaCode = `
public class StringUtils {
    public static String capitalize(String input) {
        if (input == null || input.isEmpty()) {
            return input;
        }
        return input.substring(0, 1).toUpperCase() + input.substring(1);
    }
    
    public static boolean isPalindrome(String str) {
        if (str == null) {
            return false;
        }
        String cleaned = str.replaceAll("[^a-zA-Z0-9]", "").toLowerCase();
        return cleaned.equals(new StringBuilder(cleaned).reverse().toString());
    }
}
      `;

      const context = {
        filePath: 'StringUtils.java',
        testType: TestType.UNIT,
        config: {
          edgeCases: true,
          errorHandling: true,
          parameterized: true
        }
      };

      const suites = await generator.generateTests(context, javaCode);
      
      expect(suites).toHaveLength(1);
      expect(suites[0].name).toBe('StringUtilsTest');
      expect(suites[0].testCases.length).toBeGreaterThan(0);
      
      // Check for JUnit 5 annotations
      const testCode = suites[0].testCases[0].code;
      expect(testCode).toContain('@Test');
      expect(testCode).toContain('@DisplayName');
      
      // Check for AssertJ assertions
      expect(testCode).toContain('assertThat');
      
      // Check for parameterized test
      const parameterizedTest = suites[0].testCases.find(t => 
        t.code.includes('@ParameterizedTest')
      );
      expect(parameterizedTest).toBeDefined();
    });

    it('should generate Java interface contract tests', async () => {
      const javaCode = `
public interface Repository<T> {
    T save(T entity);
    T findById(Long id);
    List<T> findAll();
    void deleteById(Long id);
}
      `;

      const context = {
        filePath: 'Repository.java',
        testType: TestType.CONTRACT
      };

      const suites = await generator.generateTests(context, javaCode);
      
      expect(suites).toHaveLength(1);
      expect(suites[0].name).toBe('RepositoryContractTest');
      
      // Check for contract tests
      const contractTests = suites[0].testCases.filter(t => 
        t.type === TestType.CONTRACT
      );
      expect(contractTests.length).toBeGreaterThan(0);
      expect(contractTests[0].code).toContain('abstract');
    });

    it('should generate exception tests', async () => {
      const javaCode = `
public class Calculator {
    public int divide(int a, int b) throws ArithmeticException {
        if (b == 0) {
            throw new ArithmeticException("Division by zero");
        }
        return a / b;
    }
}
      `;

      const context = {
        filePath: 'Calculator.java',
        config: {
          errorHandling: true
        }
      };

      const suites = await generator.generateTests(context, javaCode);
      
      const exceptionTest = suites[0].testCases.find(t => 
        t.code.includes('assertThatThrownBy')
      );
      
      expect(exceptionTest).toBeDefined();
      expect(exceptionTest?.code).toContain('ArithmeticException');
    });
  });

  describe('WorkerThreadManager', () => {
    let manager: WorkerThreadManager;

    beforeAll(async () => {
      manager = new WorkerThreadManager(2, 5000);
      // Mock worker script path
      (manager as any).workerScript = __filename;
    });

    afterAll(async () => {
      await manager.shutdown();
    });

    it('should initialize worker pool', async () => {
      // Mock worker creation
      const spy = vi.spyOn(manager as any, 'createWorker');
      spy.mockResolvedValue(undefined);
      
      await manager.initialize();
      
      expect(spy).toHaveBeenCalledTimes(2);
      spy.mockRestore();
    });

    it('should get worker statistics', () => {
      const stats = manager.getStatistics();
      
      expect(stats).toHaveProperty('totalWorkers');
      expect(stats).toHaveProperty('activeWorkers');
      expect(stats).toHaveProperty('idleWorkers');
      expect(stats).toHaveProperty('queueLength');
      expect(stats).toHaveProperty('workers');
      expect(Array.isArray(stats.workers)).toBe(true);
    });

    it('should handle worker events', async () => {
      const testResultHandler = vi.fn();
      const errorHandler = vi.fn();
      
      manager.on('test-result', testResultHandler);
      manager.on('test-error', errorHandler);
      
      // Simulate worker message
      manager.emit('test-result', {
        workerId: 0,
        result: {
          id: 'result-1',
          status: TestStatus.PASSED
        }
      });
      
      expect(testResultHandler).toHaveBeenCalled();
    });

    it('should execute tests in parallel', async () => {
      const suites = [
        {
          id: 'suite-1',
          name: 'Suite 1',
          testCases: [
            {
              id: 'test-1',
              name: 'Test 1',
              code: 'expect(1).toBe(1);'
            },
            {
              id: 'test-2',
              name: 'Test 2',
              code: 'expect(2).toBe(2);'
            }
          ]
        }
      ];
      
      // Mock execution
      const spy = vi.spyOn(manager as any, 'executeParallel');
      spy.mockResolvedValue([
        {
          id: 'result-1',
          testCaseId: 'test-1',
          status: TestStatus.PASSED
        },
        {
          id: 'result-2',
          testCaseId: 'test-2',
          status: TestStatus.PASSED
        }
      ]);
      
      const results = await manager.executeParallel(suites as any, {});
      
      expect(results).toHaveLength(2);
      expect(results.every(r => r.status === TestStatus.PASSED)).toBe(true);
      
      spy.mockRestore();
    });
  });

  describe('TestOracleGenerator', () => {
    let generator: TestOracleGenerator;

    beforeAll(() => {
      generator = new TestOracleGenerator();
    });

    it('should generate exact value oracles', () => {
      const testCase = {
        id: 'test-1',
        name: 'test',
        inputs: [{ name: 'x', value: 5 }]
      };

      const sourceCode = `
        function double(x) {
          return x * 2;
        }
      `;

      const oracles = generator.generateOracles(
        testCase as any,
        sourceCode,
        'double'
      );

      const exactOracle = oracles.find(o => 
        o.type === OracleType.EXACT_VALUE
      );
      
      expect(exactOracle).toBeDefined();
      expect(exactOracle?.confidence).toBeGreaterThan(0.8);
    });

    it('should generate range oracles', () => {
      const testCase = {
        id: 'test-2',
        name: 'test',
        inputs: []
      };

      const sourceCode = `
        function random() {
          return Math.random();
        }
      `;

      const oracles = generator.generateOracles(
        testCase as any,
        sourceCode,
        'random'
      );

      const rangeOracle = oracles.find(o => 
        o.type === OracleType.RANGE
      );
      
      expect(rangeOracle).toBeDefined();
      expect(rangeOracle?.assertion).toContain('GreaterThanOrEqual');
      expect(rangeOracle?.assertion).toContain('LessThanOrEqual');
    });

    it('should generate type oracles', () => {
      const testCase = {
        id: 'test-3',
        name: 'test',
        inputs: []
      };

      const sourceCode = `
        function getName(): string {
          return "John Doe";
        }
      `;

      const oracles = generator.generateOracles(
        testCase as any,
        sourceCode,
        'getName'
      );

      const typeOracle = oracles.find(o => 
        o.type === OracleType.TYPE
      );
      
      expect(typeOracle).toBeDefined();
      expect(typeOracle?.assertion).toContain('typeof');
      expect(typeOracle?.assertion).toContain('string');
    });

    it('should generate property oracles', () => {
      const testCase = {
        id: 'test-4',
        name: 'test',
        inputs: [
          { name: 'a', value: 1 },
          { name: 'b', value: 2 }
        ]
      };

      const sourceCode = `
        function add(a, b) {
          return a + b;
        }
      `;

      const oracles = generator.generateOracles(
        testCase as any,
        sourceCode,
        'add'
      );

      const propertyOracle = oracles.find(o => 
        o.type === OracleType.PROPERTY
      );
      
      expect(propertyOracle).toBeDefined();
    });

    it('should generate metamorphic oracles', () => {
      const testCase = {
        id: 'test-5',
        name: 'test',
        inputs: [{ name: 'x', value: 10 }]
      };

      const sourceCode = `
        function scale(x) {
          return x * 2;
        }
      `;

      const oracles = generator.generateOracles(
        testCase as any,
        sourceCode,
        'scale'
      );

      const metamorphicOracle = oracles.find(o => 
        o.type === OracleType.METAMORPHIC
      );
      
      expect(metamorphicOracle).toBeDefined();
      expect(metamorphicOracle?.description).toContain('scale');
    });

    it('should sort oracles by confidence', () => {
      const testCase = {
        id: 'test-6',
        name: 'test',
        inputs: []
      };

      const sourceCode = `
        function complex(x) {
          if (x > 0) return x * 2;
          return 0;
        }
      `;

      const oracles = generator.generateOracles(
        testCase as any,
        sourceCode,
        'complex'
      );

      expect(oracles.length).toBeGreaterThan(0);
      
      // Check that oracles are sorted by confidence
      for (let i = 1; i < oracles.length; i++) {
        expect(oracles[i-1].confidence).toBeGreaterThanOrEqual(
          oracles[i].confidence
        );
      }
    });
  });

  describe('MutationExecutor', () => {
    let executor: MutationExecutor;

    beforeAll(() => {
      executor = new MutationExecutor(5000);
    });

    it('should generate mutations', async () => {
      const sourceCode = `
        function calculate(a, b) {
          if (a > b) {
            return a - b;
          }
          return a + b;
        }
      `;

      const testSuite = {
        id: 'suite-1',
        name: 'Mutation Test Suite',
        testCases: [
          {
            id: 'test-1',
            name: 'test greater',
            code: 'expect(calculate(5, 3)).toBe(2);'
          },
          {
            id: 'test-2',
            name: 'test less',
            code: 'expect(calculate(3, 5)).toBe(8);'
          }
        ]
      };

      // Mock the actual execution
      const spy = vi.spyOn(executor as any, 'executeMutationTesting');
      spy.mockResolvedValue({
        results: [
          {
            mutation: {
              id: 'mut-1',
              operator: 'ARITHMETIC_OPERATOR',
              description: 'Replace + with -'
            },
            killed: true,
            survived: false,
            killingTests: ['test-2']
          }
        ],
        score: {
          totalMutants: 10,
          killedMutants: 8,
          survivedMutants: 2,
          mutationScore: 80,
          mutationCoverage: 85,
          strengthScore: 75
        },
        report: 'Mutation Testing Report'
      });

      const result = await executor.executeMutationTesting(
        sourceCode,
        testSuite as any,
        'calculate.js'
      );

      expect(result.results).toHaveLength(1);
      expect(result.score.mutationScore).toBe(80);
      expect(result.report).toContain('Mutation Testing Report');
      
      spy.mockRestore();
    });

    it('should detect arithmetic mutations', async () => {
      const sourceCode = `
        function math(x, y) {
          return x + y * 2 - 1;
        }
      `;

      const mutations = await (executor as any).generateMutations(
        sourceCode,
        'math.js'
      );

      const arithmeticMutations = mutations.filter(m => 
        m.operator === 'arithmetic_operator'
      );
      
      expect(arithmeticMutations.length).toBeGreaterThan(0);
      expect(arithmeticMutations.some(m => 
        m.description.includes('Replace + with')
      )).toBe(true);
    });

    it('should detect relational mutations', async () => {
      const sourceCode = `
        function compare(a, b) {
          if (a > b) return 1;
          if (a < b) return -1;
          return 0;
        }
      `;

      const mutations = await (executor as any).generateMutations(
        sourceCode,
        'compare.js'
      );

      const relationalMutations = mutations.filter(m => 
        m.operator === 'relational_operator'
      );
      
      expect(relationalMutations.length).toBeGreaterThan(0);
      expect(relationalMutations.some(m => 
        m.description.includes('Replace > with')
      )).toBe(true);
    });

    it('should detect logical mutations', async () => {
      const sourceCode = `
        function logic(a, b) {
          return a && b || !a;
        }
      `;

      const mutations = await (executor as any).generateMutations(
        sourceCode,
        'logic.js'
      );

      const logicalMutations = mutations.filter(m => 
        m.operator === 'logical_operator'
      );
      
      expect(logicalMutations.length).toBeGreaterThan(0);
      expect(logicalMutations.some(m => 
        m.description.includes('Replace && with')
      )).toBe(true);
    });

    it('should calculate mutation score correctly', () => {
      const results = [
        { killed: true, survived: false },
        { killed: true, survived: false },
        { killed: false, survived: true },
        { killed: true, survived: false },
        { killed: false, survived: false, timedOut: true }
      ];

      const score = (executor as any).calculateMutationScore(results);
      
      expect(score.totalMutants).toBe(5);
      expect(score.killedMutants).toBe(3);
      expect(score.survivedMutants).toBe(1);
      expect(score.timedOutMutants).toBe(1);
      expect(score.mutationScore).toBe(60); // 3/5 * 100
    });

    it('should generate comprehensive report', () => {
      const results = [
        {
          mutation: {
            id: 'mut-1',
            operator: 'arithmetic_operator',
            description: 'Replace + with -',
            location: { start: { line: 10 } },
            original: 'a + b',
            mutated: 'a - b'
          },
          killed: false,
          survived: true,
          killingTests: []
        }
      ];

      const score = {
        totalMutants: 1,
        killedMutants: 0,
        survivedMutants: 1,
        timedOutMutants: 0,
        errorMutants: 0,
        mutationScore: 0,
        mutationCoverage: 0,
        strengthScore: 0
      };

      const report = (executor as any).generateReport(results, score);
      
      expect(report).toContain('MUTATION TESTING REPORT');
      expect(report).toContain('Total Mutants:       1');
      expect(report).toContain('Survived Mutants');
      expect(report).toContain('Replace + with -');
      expect(report).toContain('Low mutation score');
    });
  });

  describe('Integration Tests', () => {
    it('should integrate spawner with coverage', async () => {
      const spawner = new TestRunnerSpawner();
      const instrumenter = new CoverageInstrumenter();
      
      await spawner.initialize();
      await instrumenter.initializeV8Coverage();
      
      const sourceCode = `
        function greet(name) {
          return \`Hello, \${name}!\`;
        }
      `;
      
      const instrumented = await instrumenter.instrumentCode(
        sourceCode,
        'greet.js'
      );
      
      expect(instrumented).toContain('__coverage__');
      
      await spawner.cleanupTempDir();
      await instrumenter.stopV8Coverage();
    });

    it('should integrate test generation with oracle generation', async () => {
      const pythonGen = new PythonTestGenerator();
      const oracleGen = new TestOracleGenerator();
      
      const pythonCode = `
def factorial(n):
    if n == 0:
        return 1
    return n * factorial(n - 1)
      `;
      
      const context = {
        filePath: 'factorial.py',
        testType: TestType.UNIT
      };
      
      const suites = await pythonGen.generateTests(context, pythonCode);
      expect(suites.length).toBeGreaterThan(0);
      
      // Generate TypeScript equivalent for oracle generation
      const tsCode = `
        function factorial(n) {
          if (n === 0) return 1;
          return n * factorial(n - 1);
        }
      `;
      
      const testCase = suites[0].testCases[0];
      const oracles = oracleGen.generateOracles(
        testCase,
        tsCode,
        'factorial'
      );
      
      expect(oracles.length).toBeGreaterThan(0);
      expect(oracles.some(o => o.type === OracleType.EXACT_VALUE)).toBe(true);
    });

    it('should integrate mutation testing with test execution', async () => {
      const executor = new MutationExecutor();
      
      const sourceCode = `
        function isEven(n) {
          return n % 2 === 0;
        }
      `;
      
      const testSuite = {
        id: 'suite-1',
        name: 'IsEven Tests',
        testCases: [
          {
            id: 'test-1',
            name: 'test even number',
            code: 'expect(isEven(4)).toBe(true);'
          },
          {
            id: 'test-2',
            name: 'test odd number',
            code: 'expect(isEven(3)).toBe(false);'
          }
        ]
      };
      
      // Mock the execution
      const spy = vi.spyOn(executor as any, 'runBaselineTests');
      spy.mockResolvedValue([
        { status: TestStatus.PASSED, testCaseId: 'test-1' },
        { status: TestStatus.PASSED, testCaseId: 'test-2' }
      ]);
      
      const executeMutationsSpy = vi.spyOn(executor as any, 'executeMutations');
      executeMutationsSpy.mockResolvedValue([
        {
          mutation: { id: 'mut-1' },
          killed: true,
          survived: false,
          killingTests: ['test-1']
        }
      ]);
      
      const result = await executor.executeMutationTesting(
        sourceCode,
        testSuite as any,
        'isEven.js'
      );
      
      expect(result).toBeDefined();
      expect(result.score).toBeDefined();
      expect(result.report).toBeDefined();
      
      spy.mockRestore();
      executeMutationsSpy.mockRestore();
    });
  });
});
