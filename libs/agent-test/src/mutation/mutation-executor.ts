/**
 * @fileoverview Mutation testing execution implementation
 * @module @forge/agent-test/mutation/mutation-executor
 * @version 1.0.0
 */

import * as parser from '@babel/parser';
import traverse from '@babel/traverse';
import generate from '@babel/generator';
import * as t from '@babel/types';
import { TestSuite, TestExecutionResult, TestStatus } from '../types';
import { TestExecutor } from '../execution/test-executor';
import { TestExecutionError } from '../errors';

/**
 * Mutation operator types
 */
export enum MutationOperator {
  // Arithmetic operators
  ARITHMETIC_OPERATOR = 'arithmetic_operator',
  
  // Relational operators
  RELATIONAL_OPERATOR = 'relational_operator',
  
  // Logical operators
  LOGICAL_OPERATOR = 'logical_operator',
  
  // Assignment operators
  ASSIGNMENT_OPERATOR = 'assignment_operator',
  
  // Unary operators
  UNARY_OPERATOR = 'unary_operator',
  
  // Constant replacement
  CONSTANT_REPLACEMENT = 'constant_replacement',
  
  // Boolean replacement
  BOOLEAN_REPLACEMENT = 'boolean_replacement',
  
  // String mutations
  STRING_MUTATION = 'string_mutation',
  
  // Array mutations
  ARRAY_MUTATION = 'array_mutation',
  
  // Control flow mutations
  CONTROL_FLOW = 'control_flow',
  
  // Method call mutations
  METHOD_CALL = 'method_call',
  
  // Exception handling mutations
  EXCEPTION_HANDLING = 'exception_handling',
  
  // Return statement mutations
  RETURN_STATEMENT = 'return_statement',
  
  // Increment/decrement mutations
  INCREMENT_DECREMENT = 'increment_decrement',
  
  // Null/undefined mutations
  NULL_UNDEFINED = 'null_undefined'
}

/**
 * Mutation
 */
export interface Mutation {
  id: string;
  operator: MutationOperator;
  location: {
    start: { line: number; column: number };
    end: { line: number; column: number };
  };
  original: string;
  mutated: string;
  description: string;
  filePath: string;
}

/**
 * Mutation test result
 */
export interface MutationTestResult {
  mutation: Mutation;
  killed: boolean;
  survived: boolean;
  timedOut: boolean;
  errorThrown: boolean;
  killingTests: string[];
  executionTime: number;
}

/**
 * Mutation score
 */
export interface MutationScore {
  totalMutants: number;
  killedMutants: number;
  survivedMutants: number;
  timedOutMutants: number;
  errorMutants: number;
  mutationScore: number; // Percentage
  mutationCoverage: number; // Percentage
  strengthScore: number; // How strong the test suite is
}

/**
 * Mutation testing executor
 */
export class MutationExecutor {
  private testExecutor: TestExecutor;
  private mutationTimeout: number;

  constructor(mutationTimeout: number = 10000) {
    this.testExecutor = new TestExecutor();
    this.mutationTimeout = mutationTimeout;
  }

  /**
   * Execute mutation testing
   */
  public async executeMutationTesting(
    sourceCode: string,
    testSuite: TestSuite,
    filePath: string
  ): Promise<{
    results: MutationTestResult[];
    score: MutationScore;
    report: string;
  }> {
    try {
      // Generate mutations
      const mutations = await this.generateMutations(sourceCode, filePath);
      
      // Execute baseline tests to ensure they pass
      const baselineResults = await this.runBaselineTests(sourceCode, testSuite);
      
      if (!this.allTestsPass(baselineResults)) {
        throw new TestExecutionError(
          'Baseline tests must pass before mutation testing'
        );
      }
      
      // Execute mutations
      const results = await this.executeMutations(
        sourceCode,
        mutations,
        testSuite
      );
      
      // Calculate mutation score
      const score = this.calculateMutationScore(results);
      
      // Generate report
      const report = this.generateReport(results, score);
      
      return { results, score, report };
    } catch (error) {
      throw new TestExecutionError(
        `Mutation testing failed: ${error.message}`,
        { error }
      );
    }
  }

  /**
   * Generate mutations
   */
  private async generateMutations(
    sourceCode: string,
    filePath: string
  ): Promise<Mutation[]> {
    const mutations: Mutation[] = [];
    const ast = parser.parse(sourceCode, {
      sourceType: 'module',
      plugins: ['typescript', 'jsx', 'decorators-legacy']
    });

    // Apply different mutation operators
    mutations.push(...this.generateArithmeticMutations(ast, sourceCode, filePath));
    mutations.push(...this.generateRelationalMutations(ast, sourceCode, filePath));
    mutations.push(...this.generateLogicalMutations(ast, sourceCode, filePath));
    mutations.push(...this.generateUnaryMutations(ast, sourceCode, filePath));
    mutations.push(...this.generateConstantMutations(ast, sourceCode, filePath));
    mutations.push(...this.generateBooleanMutations(ast, sourceCode, filePath));
    mutations.push(...this.generateStringMutations(ast, sourceCode, filePath));
    mutations.push(...this.generateArrayMutations(ast, sourceCode, filePath));
    mutations.push(...this.generateControlFlowMutations(ast, sourceCode, filePath));
    mutations.push(...this.generateMethodCallMutations(ast, sourceCode, filePath));
    mutations.push(...this.generateReturnStatementMutations(ast, sourceCode, filePath));
    mutations.push(...this.generateIncrementDecrementMutations(ast, sourceCode, filePath));

    return mutations;
  }

  /**
   * Generate arithmetic mutations
   */
  private generateArithmeticMutations(
    ast: any,
    sourceCode: string,
    filePath: string
  ): Mutation[] {
    const mutations: Mutation[] = [];
    const operators = {
      '+': ['-', '*', '/'],
      '-': ['+', '*', '/'],
      '*': ['+', '-', '/'],
      '/': ['+', '-', '*'],
      '%': ['+', '-', '*', '/']
    };

    traverse(ast, {
      BinaryExpression(path) {
        const operator = path.node.operator;
        if (operators[operator]) {
          for (const mutatedOp of operators[operator]) {
            const original = generate(path.node).code;
            const mutatedNode = t.cloneNode(path.node);
            mutatedNode.operator = mutatedOp;
            const mutated = generate(mutatedNode).code;

            mutations.push({
              id: `mutation-${mutations.length}`,
              operator: MutationOperator.ARITHMETIC_OPERATOR,
              location: path.node.loc,
              original,
              mutated,
              description: `Replace ${operator} with ${mutatedOp}`,
              filePath
            });
          }
        }
      }
    });

    return mutations;
  }

  /**
   * Generate relational mutations
   */
  private generateRelationalMutations(
    ast: any,
    sourceCode: string,
    filePath: string
  ): Mutation[] {
    const mutations: Mutation[] = [];
    const operators = {
      '<': ['<=', '>', '>=', '==', '!='],
      '<=': ['<', '>', '>=', '==', '!='],
      '>': ['>=', '<', '<=', '==', '!='],
      '>=': ['>', '<', '<=', '==', '!='],
      '==': ['!=', '<', '<=', '>', '>='],
      '===': ['!==', '<', '<=', '>', '>='],
      '!=': ['==', '<', '<=', '>', '>='],
      '!==': ['===', '<', '<=', '>', '>=']
    };

    traverse(ast, {
      BinaryExpression(path) {
        const operator = path.node.operator;
        if (operators[operator]) {
          for (const mutatedOp of operators[operator]) {
            const original = generate(path.node).code;
            const mutatedNode = t.cloneNode(path.node);
            mutatedNode.operator = mutatedOp;
            const mutated = generate(mutatedNode).code;

            mutations.push({
              id: `mutation-${mutations.length}`,
              operator: MutationOperator.RELATIONAL_OPERATOR,
              location: path.node.loc,
              original,
              mutated,
              description: `Replace ${operator} with ${mutatedOp}`,
              filePath
            });
          }
        }
      }
    });

    return mutations;
  }

  /**
   * Generate logical mutations
   */
  private generateLogicalMutations(
    ast: any,
    sourceCode: string,
    filePath: string
  ): Mutation[] {
    const mutations: Mutation[] = [];
    const operators = {
      '&&': ['||'],
      '||': ['&&']
    };

    traverse(ast, {
      LogicalExpression(path) {
        const operator = path.node.operator;
        if (operators[operator]) {
          for (const mutatedOp of operators[operator]) {
            const original = generate(path.node).code;
            const mutatedNode = t.cloneNode(path.node);
            mutatedNode.operator = mutatedOp;
            const mutated = generate(mutatedNode).code;

            mutations.push({
              id: `mutation-${mutations.length}`,
              operator: MutationOperator.LOGICAL_OPERATOR,
              location: path.node.loc,
              original,
              mutated,
              description: `Replace ${operator} with ${mutatedOp}`,
              filePath
            });
          }
        }
      }
    });

    return mutations;
  }

  /**
   * Generate unary mutations
   */
  private generateUnaryMutations(
    ast: any,
    sourceCode: string,
    filePath: string
  ): Mutation[] {
    const mutations: Mutation[] = [];

    traverse(ast, {
      UnaryExpression(path) {
        if (path.node.operator === '!') {
          const original = generate(path.node).code;
          const mutated = generate(path.node.argument).code;

          mutations.push({
            id: `mutation-${mutations.length}`,
            operator: MutationOperator.UNARY_OPERATOR,
            location: path.node.loc,
            original,
            mutated,
            description: 'Remove negation operator',
            filePath
          });
        }

        if (path.node.operator === '-') {
          const original = generate(path.node).code;
          const mutated = generate(path.node.argument).code;

          mutations.push({
            id: `mutation-${mutations.length}`,
            operator: MutationOperator.UNARY_OPERATOR,
            location: path.node.loc,
            original,
            mutated,
            description: 'Remove unary minus',
            filePath
          });
        }
      }
    });

    return mutations;
  }

  /**
   * Generate constant mutations
   */
  private generateConstantMutations(
    ast: any,
    sourceCode: string,
    filePath: string
  ): Mutation[] {
    const mutations: Mutation[] = [];

    traverse(ast, {
      NumericLiteral(path) {
        const value = path.node.value;
        const mutatedValues = [
          value + 1,
          value - 1,
          0,
          1,
          -1
        ].filter(v => v !== value);

        for (const mutatedValue of mutatedValues.slice(0, 2)) {
          const original = generate(path.node).code;
          const mutatedNode = t.numericLiteral(mutatedValue);
          const mutated = generate(mutatedNode).code;

          mutations.push({
            id: `mutation-${mutations.length}`,
            operator: MutationOperator.CONSTANT_REPLACEMENT,
            location: path.node.loc,
            original,
            mutated,
            description: `Replace ${value} with ${mutatedValue}`,
            filePath
          });
        }
      }
    });

    return mutations;
  }

  /**
   * Generate boolean mutations
   */
  private generateBooleanMutations(
    ast: any,
    sourceCode: string,
    filePath: string
  ): Mutation[] {
    const mutations: Mutation[] = [];

    traverse(ast, {
      BooleanLiteral(path) {
        const value = path.node.value;
        const original = generate(path.node).code;
        const mutatedNode = t.booleanLiteral(!value);
        const mutated = generate(mutatedNode).code;

        mutations.push({
          id: `mutation-${mutations.length}`,
          operator: MutationOperator.BOOLEAN_REPLACEMENT,
          location: path.node.loc,
          original,
          mutated,
          description: `Replace ${value} with ${!value}`,
          filePath
        });
      }
    });

    return mutations;
  }

  /**
   * Generate string mutations
   */
  private generateStringMutations(
    ast: any,
    sourceCode: string,
    filePath: string
  ): Mutation[] {
    const mutations: Mutation[] = [];

    traverse(ast, {
      StringLiteral(path) {
        const value = path.node.value;
        if (value.length > 0) {
          const original = generate(path.node).code;
          const mutatedNode = t.stringLiteral('');
          const mutated = generate(mutatedNode).code;

          mutations.push({
            id: `mutation-${mutations.length}`,
            operator: MutationOperator.STRING_MUTATION,
            location: path.node.loc,
            original,
            mutated,
            description: 'Replace string with empty string',
            filePath
          });
        }
      }
    });

    return mutations;
  }

  /**
   * Generate array mutations
   */
  private generateArrayMutations(
    ast: any,
    sourceCode: string,
    filePath: string
  ): Mutation[] {
    const mutations: Mutation[] = [];

    traverse(ast, {
      ArrayExpression(path) {
        if (path.node.elements.length > 0) {
          const original = generate(path.node).code;
          const mutatedNode = t.arrayExpression([]);
          const mutated = generate(mutatedNode).code;

          mutations.push({
            id: `mutation-${mutations.length}`,
            operator: MutationOperator.ARRAY_MUTATION,
            location: path.node.loc,
            original,
            mutated,
            description: 'Replace array with empty array',
            filePath
          });
        }
      }
    });

    return mutations;
  }

  /**
   * Generate control flow mutations
   */
  private generateControlFlowMutations(
    ast: any,
    sourceCode: string,
    filePath: string
  ): Mutation[] {
    const mutations: Mutation[] = [];

    traverse(ast, {
      IfStatement(path) {
        // Remove if condition (always true)
        const original = generate(path.node.test).code;
        const mutatedTrue = 'true';

        mutations.push({
          id: `mutation-${mutations.length}`,
          operator: MutationOperator.CONTROL_FLOW,
          location: path.node.test.loc,
          original,
          mutated: mutatedTrue,
          description: 'Replace if condition with true',
          filePath
        });

        // Remove if condition (always false)
        const mutatedFalse = 'false';

        mutations.push({
          id: `mutation-${mutations.length}`,
          operator: MutationOperator.CONTROL_FLOW,
          location: path.node.test.loc,
          original,
          mutated: mutatedFalse,
          description: 'Replace if condition with false',
          filePath
        });
      }
    });

    return mutations;
  }

  /**
   * Generate method call mutations
   */
  private generateMethodCallMutations(
    ast: any,
    sourceCode: string,
    filePath: string
  ): Mutation[] {
    const mutations: Mutation[] = [];

    traverse(ast, {
      CallExpression(path) {
        if (t.isMemberExpression(path.node.callee)) {
          const property = path.node.callee.property;
          
          // Mutate array methods
          if (t.isIdentifier(property)) {
            const methodMutations = {
              'map': 'filter',
              'filter': 'map',
              'find': 'filter',
              'findIndex': 'indexOf',
              'some': 'every',
              'every': 'some',
              'push': 'pop',
              'pop': 'push',
              'shift': 'unshift',
              'unshift': 'shift'
            };

            const methodName = property.name;
            if (methodMutations[methodName]) {
              const original = generate(path.node).code;
              const mutatedProperty = t.identifier(methodMutations[methodName]);
              const mutatedCallee = t.memberExpression(
                path.node.callee.object,
                mutatedProperty
              );
              const mutatedNode = t.callExpression(
                mutatedCallee,
                path.node.arguments
              );
              const mutated = generate(mutatedNode).code;

              mutations.push({
                id: `mutation-${mutations.length}`,
                operator: MutationOperator.METHOD_CALL,
                location: path.node.loc,
                original,
                mutated,
                description: `Replace ${methodName} with ${methodMutations[methodName]}`,
                filePath
              });
            }
          }
        }
      }
    });

    return mutations;
  }

  /**
   * Generate return statement mutations
   */
  private generateReturnStatementMutations(
    ast: any,
    sourceCode: string,
    filePath: string
  ): Mutation[] {
    const mutations: Mutation[] = [];

    traverse(ast, {
      ReturnStatement(path) {
        if (path.node.argument) {
          const original = generate(path.node).code;
          
          // Return null instead
          const mutatedNull = t.returnStatement(t.nullLiteral());
          const mutatedNullCode = generate(mutatedNull).code;

          mutations.push({
            id: `mutation-${mutations.length}`,
            operator: MutationOperator.RETURN_STATEMENT,
            location: path.node.loc,
            original,
            mutated: mutatedNullCode,
            description: 'Replace return value with null',
            filePath
          });

          // Return undefined instead
          const mutatedUndefined = t.returnStatement();
          const mutatedUndefinedCode = generate(mutatedUndefined).code;

          mutations.push({
            id: `mutation-${mutations.length}`,
            operator: MutationOperator.RETURN_STATEMENT,
            location: path.node.loc,
            original,
            mutated: mutatedUndefinedCode,
            description: 'Replace return value with undefined',
            filePath
          });
        }
      }
    });

    return mutations;
  }

  /**
   * Generate increment/decrement mutations
   */
  private generateIncrementDecrementMutations(
    ast: any,
    sourceCode: string,
    filePath: string
  ): Mutation[] {
    const mutations: Mutation[] = [];

    traverse(ast, {
      UpdateExpression(path) {
        const operator = path.node.operator;
        const original = generate(path.node).code;
        
        const mutatedOp = operator === '++' ? '--' : '++';
        const mutatedNode = t.updateExpression(
          mutatedOp,
          path.node.argument,
          path.node.prefix
        );
        const mutated = generate(mutatedNode).code;

        mutations.push({
          id: `mutation-${mutations.length}`,
          operator: MutationOperator.INCREMENT_DECREMENT,
          location: path.node.loc,
          original,
          mutated,
          description: `Replace ${operator} with ${mutatedOp}`,
          filePath
        });
      }
    });

    return mutations;
  }

  /**
   * Run baseline tests
   */
  private async runBaselineTests(
    sourceCode: string,
    testSuite: TestSuite
  ): Promise<TestExecutionResult[]> {
    return await this.testExecutor.executeSuite(testSuite, {
      timeout: this.mutationTimeout
    });
  }

  /**
   * Check if all tests pass
   */
  private allTestsPass(results: TestExecutionResult[]): boolean {
    return results.every(r => 
      r.status === TestStatus.PASSED || 
      r.status === TestStatus.SKIPPED
    );
  }

  /**
   * Execute mutations
   */
  private async executeMutations(
    originalCode: string,
    mutations: Mutation[],
    testSuite: TestSuite
  ): Promise<MutationTestResult[]> {
    const results: MutationTestResult[] = [];

    for (const mutation of mutations) {
      const result = await this.executeSingleMutation(
        originalCode,
        mutation,
        testSuite
      );
      results.push(result);
    }

    return results;
  }

  /**
   * Execute single mutation
   */
  private async executeSingleMutation(
    originalCode: string,
    mutation: Mutation,
    testSuite: TestSuite
  ): Promise<MutationTestResult> {
    const startTime = Date.now();

    try {
      // Apply mutation to code
      const mutatedCode = this.applyMutation(originalCode, mutation);

      // Run tests against mutated code
      const testResults = await this.runTestsWithMutatedCode(
        mutatedCode,
        testSuite
      );

      const executionTime = Date.now() - startTime;

      // Check if mutation was killed
      const failedTests = testResults.filter(r => 
        r.status === TestStatus.FAILED
      );

      const killed = failedTests.length > 0;
      const survived = !killed && testResults.every(r => 
        r.status === TestStatus.PASSED || 
        r.status === TestStatus.SKIPPED
      );

      return {
        mutation,
        killed,
        survived,
        timedOut: false,
        errorThrown: false,
        killingTests: failedTests.map(t => t.testCaseId),
        executionTime
      };

    } catch (error) {
      const executionTime = Date.now() - startTime;

      if (error.message.includes('timeout')) {
        return {
          mutation,
          killed: false,
          survived: false,
          timedOut: true,
          errorThrown: false,
          killingTests: [],
          executionTime
        };
      }

      return {
        mutation,
        killed: false,
        survived: false,
        timedOut: false,
        errorThrown: true,
        killingTests: [],
        executionTime
      };
    }
  }

  /**
   * Apply mutation to code
   */
  private applyMutation(originalCode: string, mutation: Mutation): string {
    // Simple string replacement (would need more sophisticated approach for production)
    return originalCode.replace(mutation.original, mutation.mutated);
  }

  /**
   * Run tests with mutated code
   */
  private async runTestsWithMutatedCode(
    mutatedCode: string,
    testSuite: TestSuite
  ): Promise<TestExecutionResult[]> {
    // In production, this would:
    // 1. Write mutated code to temp file
    // 2. Run test suite against mutated code
    // 3. Collect results
    // For now, simulate test execution
    
    return await this.testExecutor.executeSuite(testSuite, {
      timeout: this.mutationTimeout
    });
  }

  /**
   * Calculate mutation score
   */
  private calculateMutationScore(results: MutationTestResult[]): MutationScore {
    const totalMutants = results.length;
    const killedMutants = results.filter(r => r.killed).length;
    const survivedMutants = results.filter(r => r.survived).length;
    const timedOutMutants = results.filter(r => r.timedOut).length;
    const errorMutants = results.filter(r => r.errorThrown).length;

    const mutationScore = totalMutants > 0 
      ? (killedMutants / totalMutants) * 100 
      : 0;

    const mutationCoverage = totalMutants > 0
      ? ((killedMutants + timedOutMutants) / totalMutants) * 100
      : 0;

    const strengthScore = this.calculateStrengthScore(results);

    return {
      totalMutants,
      killedMutants,
      survivedMutants,
      timedOutMutants,
      errorMutants,
      mutationScore: Math.round(mutationScore * 100) / 100,
      mutationCoverage: Math.round(mutationCoverage * 100) / 100,
      strengthScore: Math.round(strengthScore * 100) / 100
    };
  }

  /**
   * Calculate strength score
   */
  private calculateStrengthScore(results: MutationTestResult[]): number {
    if (results.length === 0) return 0;

    let score = 0;
    const weights = {
      [MutationOperator.ARITHMETIC_OPERATOR]: 1.0,
      [MutationOperator.RELATIONAL_OPERATOR]: 1.2,
      [MutationOperator.LOGICAL_OPERATOR]: 1.3,
      [MutationOperator.CONTROL_FLOW]: 1.5,
      [MutationOperator.RETURN_STATEMENT]: 1.4,
      [MutationOperator.METHOD_CALL]: 1.1,
      [MutationOperator.CONSTANT_REPLACEMENT]: 0.8,
      [MutationOperator.BOOLEAN_REPLACEMENT]: 0.9,
      [MutationOperator.STRING_MUTATION]: 0.7,
      [MutationOperator.ARRAY_MUTATION]: 0.9,
      [MutationOperator.UNARY_OPERATOR]: 1.0,
      [MutationOperator.ASSIGNMENT_OPERATOR]: 1.1,
      [MutationOperator.EXCEPTION_HANDLING]: 1.4,
      [MutationOperator.INCREMENT_DECREMENT]: 0.9,
      [MutationOperator.NULL_UNDEFINED]: 1.0
    };

    for (const result of results) {
      if (result.killed) {
        const weight = weights[result.mutation.operator] || 1.0;
        score += weight;
      }
    }

    const maxScore = results.reduce((sum, r) => 
      sum + (weights[r.mutation.operator] || 1.0), 0
    );

    return maxScore > 0 ? (score / maxScore) * 100 : 0;
  }

  /**
   * Generate mutation testing report
   */
  private generateReport(
    results: MutationTestResult[],
    score: MutationScore
  ): string {
    const lines: string[] = [
      '╔════════════════════════════════════════════════════════════════╗',
      '║                   MUTATION TESTING REPORT                      ║',
      '╚════════════════════════════════════════════════════════════════╝',
      '',
      '📊 Overall Statistics:',
      `   Total Mutants:       ${score.totalMutants}`,
      `   Killed:              ${score.killedMutants} (${score.mutationScore}%)`,
      `   Survived:            ${score.survivedMutants}`,
      `   Timed Out:           ${score.timedOutMutants}`,
      `   Errors:              ${score.errorMutants}`,
      '',
      '📈 Scores:',
      `   Mutation Score:      ${score.mutationScore}%`,
      `   Mutation Coverage:   ${score.mutationCoverage}%`,
      `   Test Strength:       ${score.strengthScore}%`,
      '',
      '🎯 Survived Mutants (Top 10):'
    ];

    // List survived mutants
    const survivedMutants = results
      .filter(r => r.survived)
      .slice(0, 10);

    for (const result of survivedMutants) {
      lines.push(`   - ${result.mutation.description}`);
      lines.push(`     Location: Line ${result.mutation.location.start.line}`);
      lines.push(`     Original: ${result.mutation.original}`);
      lines.push(`     Mutated: ${result.mutation.mutated}`);
      lines.push('');
    }

    // Mutation operator breakdown
    lines.push('📊 Breakdown by Mutation Operator:');
    
    const operatorStats = new Map<MutationOperator, { killed: number; total: number }>();
    
    for (const result of results) {
      const operator = result.mutation.operator;
      if (!operatorStats.has(operator)) {
        operatorStats.set(operator, { killed: 0, total: 0 });
      }
      const stats = operatorStats.get(operator)!;
      stats.total++;
      if (result.killed) stats.killed++;
    }

    for (const [operator, stats] of operatorStats) {
      const percentage = stats.total > 0 
        ? Math.round((stats.killed / stats.total) * 100) 
        : 0;
      lines.push(`   ${operator}: ${stats.killed}/${stats.total} (${percentage}%)`);
    }

    lines.push('');
    lines.push('💪 Recommendations:');
    
    if (score.mutationScore < 60) {
      lines.push('   ⚠️  Low mutation score - add more comprehensive tests');
    } else if (score.mutationScore < 80) {
      lines.push('   ⚡ Moderate mutation score - improve test coverage');
    } else {
      lines.push('   ✅ Good mutation score - test suite is effective');
    }

    if (survivedMutants.length > 0) {
      lines.push('   📝 Focus on testing areas where mutants survived');
    }

    lines.push('');
    lines.push('╔════════════════════════════════════════════════════════════════╗');
    lines.push('║                        END OF REPORT                           ║');
    lines.push('╚════════════════════════════════════════════════════════════════╝');

    return lines.join('\n');
  }
}
