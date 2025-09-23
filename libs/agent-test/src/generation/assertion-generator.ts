/**
 * @fileoverview Assertion generation for tests
 * @module @forge/agent-test/generation/assertion-generator
 * @version 1.0.0
 */

import { TestInput, TestOutput, TestAssertion, AssertionLibrary } from '../types';
import { AssertionGenerationError } from '../errors';

/**
 * Assertion generator for creating test assertions
 */
export class AssertionGenerator {
  /**
   * Generate assertions for test inputs and outputs
   */
  public async generate(
    functionName: string,
    inputs: TestInput[],
    outputs: TestOutput[],
    assertionLibrary: AssertionLibrary
  ): Promise<TestAssertion[]> {
    const assertions: TestAssertion[] = [];

    try {
      // Generate output assertions
      for (const output of outputs) {
        const outputAssertions = this.generateOutputAssertions(output, assertionLibrary);
        assertions.push(...outputAssertions);
      }

      // Generate type assertions
      const typeAssertions = this.generateTypeAssertions(outputs, assertionLibrary);
      assertions.push(...typeAssertions);

      // Generate property assertions for objects
      const propertyAssertions = this.generatePropertyAssertions(outputs, assertionLibrary);
      assertions.push(...propertyAssertions);

      // Generate array assertions
      const arrayAssertions = this.generateArrayAssertions(outputs, assertionLibrary);
      assertions.push(...arrayAssertions);

      // Generate promise assertions
      const promiseAssertions = this.generatePromiseAssertions(outputs, assertionLibrary);
      assertions.push(...promiseAssertions);

      // Generate error assertions if applicable
      const errorAssertions = this.generateErrorAssertions(functionName, inputs, assertionLibrary);
      assertions.push(...errorAssertions);

      return assertions;
    } catch (error) {
      throw new AssertionGenerationError(
        `Failed to generate assertions: ${error.message}`,
        { functionName, error }
      );
    }
  }

  /**
   * Generate output value assertions
   */
  private generateOutputAssertions(
    output: TestOutput,
    assertionLibrary: AssertionLibrary
  ): TestAssertion[] {
    const assertions: TestAssertion[] = [];
    const comparison = output.comparison || 'equals';

    switch (assertionLibrary) {
      case AssertionLibrary.VITEST:
      case AssertionLibrary.JEST_EXPECT:
      case AssertionLibrary.EXPECT:
        assertions.push(this.generateExpectAssertion(output, comparison));
        break;
      case AssertionLibrary.CHAI:
        assertions.push(this.generateChaiAssertion(output, comparison));
        break;
      case AssertionLibrary.NODE_ASSERT:
      case AssertionLibrary.ASSERT:
        assertions.push(this.generateAssertAssertion(output, comparison));
        break;
      case AssertionLibrary.SHOULD:
        assertions.push(this.generateShouldAssertion(output, comparison));
        break;
    }

    return assertions;
  }

  /**
   * Generate expect-style assertion
   */
  private generateExpectAssertion(output: TestOutput, comparison: string): TestAssertion {
    let assertionType = 'toBe';
    
    switch (comparison) {
      case 'equals':
        assertionType = output.type === 'object' ? 'toEqual' : 'toBe';
        break;
      case 'contains':
        assertionType = 'toContain';
        break;
      case 'matches':
        assertionType = 'toMatch';
        break;
      case 'greater':
        assertionType = 'toBeGreaterThan';
        break;
      case 'less':
        assertionType = 'toBeLessThan';
        break;
      case 'between':
        assertionType = 'toBeGreaterThanOrEqual';
        break;
    }

    return {
      type: assertionType,
      actual: 'result',
      expected: JSON.stringify(output.value),
      message: output.description
    };
  }

  /**
   * Generate Chai assertion
   */
  private generateChaiAssertion(output: TestOutput, comparison: string): TestAssertion {
    let assertionType = 'equal';
    
    switch (comparison) {
      case 'equals':
        assertionType = output.type === 'object' ? 'deep.equal' : 'equal';
        break;
      case 'contains':
        assertionType = 'include';
        break;
      case 'matches':
        assertionType = 'match';
        break;
      case 'greater':
        assertionType = 'above';
        break;
      case 'less':
        assertionType = 'below';
        break;
      case 'between':
        assertionType = 'within';
        break;
    }

    return {
      type: assertionType,
      actual: 'result',
      expected: JSON.stringify(output.value),
      message: output.description
    };
  }

  /**
   * Generate assert-style assertion
   */
  private generateAssertAssertion(output: TestOutput, comparison: string): TestAssertion {
    let assertionType = 'strictEqual';
    
    switch (comparison) {
      case 'equals':
        assertionType = output.type === 'object' ? 'deepStrictEqual' : 'strictEqual';
        break;
      case 'contains':
        assertionType = 'ok'; // Will need custom logic
        break;
      case 'matches':
        assertionType = 'match';
        break;
      case 'greater':
        assertionType = 'ok'; // Will need custom comparison
        break;
      case 'less':
        assertionType = 'ok'; // Will need custom comparison
        break;
      case 'between':
        assertionType = 'ok'; // Will need custom comparison
        break;
    }

    return {
      type: assertionType,
      actual: 'result',
      expected: JSON.stringify(output.value),
      message: output.description
    };
  }

  /**
   * Generate should-style assertion
   */
  private generateShouldAssertion(output: TestOutput, comparison: string): TestAssertion {
    let assertionType = 'equal';
    
    switch (comparison) {
      case 'equals':
        assertionType = output.type === 'object' ? 'eql' : 'equal';
        break;
      case 'contains':
        assertionType = 'include';
        break;
      case 'matches':
        assertionType = 'match';
        break;
      case 'greater':
        assertionType = 'above';
        break;
      case 'less':
        assertionType = 'below';
        break;
      case 'between':
        assertionType = 'within';
        break;
    }

    return {
      type: assertionType,
      actual: 'result',
      expected: JSON.stringify(output.value),
      message: output.description
    };
  }

  /**
   * Generate type assertions
   */
  private generateTypeAssertions(
    outputs: TestOutput[],
    assertionLibrary: AssertionLibrary
  ): TestAssertion[] {
    const assertions: TestAssertion[] = [];

    for (const output of outputs) {
      const typeAssertion = this.createTypeAssertion(output.type, assertionLibrary);
      if (typeAssertion) {
        assertions.push(typeAssertion);
      }
    }

    return assertions;
  }

  /**
   * Create type assertion
   */
  private createTypeAssertion(type: string, assertionLibrary: AssertionLibrary): TestAssertion | null {
    const baseType = type.toLowerCase().replace(/<.*>/, '');

    switch (assertionLibrary) {
      case AssertionLibrary.VITEST:
      case AssertionLibrary.JEST_EXPECT:
        if (baseType === 'array') {
          return {
            type: 'toBeInstanceOf',
            actual: 'result',
            expected: 'Array'
          };
        }
        if (baseType === 'date') {
          return {
            type: 'toBeInstanceOf',
            actual: 'result',
            expected: 'Date'
          };
        }
        if (['string', 'number', 'boolean', 'object', 'function'].includes(baseType)) {
          return {
            type: 'toHaveProperty',
            actual: 'typeof result',
            expected: `'${baseType}'`
          };
        }
        break;

      case AssertionLibrary.CHAI:
        if (['string', 'number', 'boolean', 'object', 'function', 'array'].includes(baseType)) {
          return {
            type: 'to.be.a',
            actual: 'result',
            expected: `'${baseType}'`
          };
        }
        break;

      case AssertionLibrary.NODE_ASSERT:
        return {
          type: 'strictEqual',
          actual: `typeof result`,
          expected: `'${baseType}'`
        };
    }

    return null;
  }

  /**
   * Generate property assertions for objects
   */
  private generatePropertyAssertions(
    outputs: TestOutput[],
    assertionLibrary: AssertionLibrary
  ): TestAssertion[] {
    const assertions: TestAssertion[] = [];

    for (const output of outputs) {
      if (output.type === 'object' && typeof output.value === 'object' && output.value !== null) {
        const properties = Object.keys(output.value);
        
        for (const prop of properties) {
          assertions.push(this.createPropertyAssertion(prop, output.value[prop], assertionLibrary));
        }
      }
    }

    return assertions;
  }

  /**
   * Create property assertion
   */
  private createPropertyAssertion(
    property: string,
    value: any,
    assertionLibrary: AssertionLibrary
  ): TestAssertion {
    switch (assertionLibrary) {
      case AssertionLibrary.VITEST:
      case AssertionLibrary.JEST_EXPECT:
        return {
          type: 'toHaveProperty',
          actual: 'result',
          expected: `'${property}'`
        };

      case AssertionLibrary.CHAI:
        return {
          type: 'to.have.property',
          actual: 'result',
          expected: `'${property}'`
        };

      case AssertionLibrary.NODE_ASSERT:
        return {
          type: 'ok',
          actual: `'${property}' in result`,
          expected: 'true'
        };

      default:
        return {
          type: 'property',
          actual: `result.${property}`,
          expected: JSON.stringify(value)
        };
    }
  }

  /**
   * Generate array assertions
   */
  private generateArrayAssertions(
    outputs: TestOutput[],
    assertionLibrary: AssertionLibrary
  ): TestAssertion[] {
    const assertions: TestAssertion[] = [];

    for (const output of outputs) {
      if (output.type === 'array' || Array.isArray(output.value)) {
        const arrayAssertions = this.createArrayAssertions(output.value, assertionLibrary);
        assertions.push(...arrayAssertions);
      }
    }

    return assertions;
  }

  /**
   * Create array assertions
   */
  private createArrayAssertions(value: any[], assertionLibrary: AssertionLibrary): TestAssertion[] {
    const assertions: TestAssertion[] = [];

    switch (assertionLibrary) {
      case AssertionLibrary.VITEST:
      case AssertionLibrary.JEST_EXPECT:
        assertions.push({
          type: 'toHaveLength',
          actual: 'result',
          expected: value.length.toString()
        });
        if (value.length > 0) {
          assertions.push({
            type: 'toContain',
            actual: 'result',
            expected: JSON.stringify(value[0])
          });
        }
        break;

      case AssertionLibrary.CHAI:
        assertions.push({
          type: 'to.have.lengthOf',
          actual: 'result',
          expected: value.length.toString()
        });
        if (value.length > 0) {
          assertions.push({
            type: 'to.include',
            actual: 'result',
            expected: JSON.stringify(value[0])
          });
        }
        break;

      case AssertionLibrary.NODE_ASSERT:
        assertions.push({
          type: 'strictEqual',
          actual: 'result.length',
          expected: value.length.toString()
        });
        break;
    }

    return assertions;
  }

  /**
   * Generate promise assertions
   */
  private generatePromiseAssertions(
    outputs: TestOutput[],
    assertionLibrary: AssertionLibrary
  ): TestAssertion[] {
    const assertions: TestAssertion[] = [];

    for (const output of outputs) {
      if (output.type.includes('Promise') || output.type.includes('async')) {
        const promiseAssertion = this.createPromiseAssertion(output, assertionLibrary);
        if (promiseAssertion) {
          assertions.push(promiseAssertion);
        }
      }
    }

    return assertions;
  }

  /**
   * Create promise assertion
   */
  private createPromiseAssertion(
    output: TestOutput,
    assertionLibrary: AssertionLibrary
  ): TestAssertion | null {
    switch (assertionLibrary) {
      case AssertionLibrary.VITEST:
      case AssertionLibrary.JEST_EXPECT:
        return {
          type: 'resolves.toBe',
          actual: 'result',
          expected: JSON.stringify(output.value),
          message: 'Promise should resolve to expected value'
        };

      case AssertionLibrary.CHAI:
        return {
          type: 'to.eventually.equal',
          actual: 'result',
          expected: JSON.stringify(output.value),
          message: 'Promise should eventually equal expected value'
        };

      default:
        return null;
    }
  }

  /**
   * Generate error assertions
   */
  private generateErrorAssertions(
    functionName: string,
    inputs: TestInput[],
    assertionLibrary: AssertionLibrary
  ): TestAssertion[] {
    const assertions: TestAssertion[] = [];

    // Check for invalid inputs that should throw
    for (const input of inputs) {
      if (input.value === null || input.value === undefined) {
        const errorAssertion = this.createErrorAssertion(functionName, input, assertionLibrary);
        if (errorAssertion) {
          assertions.push(errorAssertion);
        }
      }
    }

    return assertions;
  }

  /**
   * Create error assertion
   */
  private createErrorAssertion(
    functionName: string,
    input: TestInput,
    assertionLibrary: AssertionLibrary
  ): TestAssertion | null {
    switch (assertionLibrary) {
      case AssertionLibrary.VITEST:
      case AssertionLibrary.JEST_EXPECT:
        return {
          type: 'toThrow',
          actual: `() => ${functionName}(${input.name})`,
          expected: 'Error',
          message: `Should throw when ${input.name} is ${input.value}`
        };

      case AssertionLibrary.CHAI:
        return {
          type: 'to.throw',
          actual: `() => ${functionName}(${input.name})`,
          expected: 'Error',
          message: `Should throw when ${input.name} is ${input.value}`
        };

      case AssertionLibrary.NODE_ASSERT:
        return {
          type: 'throws',
          actual: `() => ${functionName}(${input.name})`,
          expected: 'Error',
          message: `Should throw when ${input.name} is ${input.value}`
        };

      default:
        return null;
    }
  }

  /**
   * Generate snapshot assertions
   */
  public generateSnapshotAssertions(
    outputs: TestOutput[],
    assertionLibrary: AssertionLibrary
  ): TestAssertion[] {
    const assertions: TestAssertion[] = [];

    if (assertionLibrary === AssertionLibrary.VITEST || assertionLibrary === AssertionLibrary.JEST_EXPECT) {
      for (const output of outputs) {
        if (output.type === 'object' || output.type === 'array') {
          assertions.push({
            type: 'toMatchSnapshot',
            actual: 'result',
            expected: '',
            message: 'Should match snapshot'
          });
        }
      }
    }

    return assertions;
  }

  /**
   * Generate performance assertions
   */
  public generatePerformanceAssertions(
    maxDuration: number,
    assertionLibrary: AssertionLibrary
  ): TestAssertion[] {
    const assertions: TestAssertion[] = [];

    switch (assertionLibrary) {
      case AssertionLibrary.VITEST:
      case AssertionLibrary.JEST_EXPECT:
        assertions.push({
          type: 'toBeLessThan',
          actual: 'performance.now() - startTime',
          expected: maxDuration.toString(),
          message: `Should complete within ${maxDuration}ms`
        });
        break;

      case AssertionLibrary.CHAI:
        assertions.push({
          type: 'to.be.below',
          actual: 'performance.now() - startTime',
          expected: maxDuration.toString(),
          message: `Should complete within ${maxDuration}ms`
        });
        break;
    }

    return assertions;
  }

  /**
   * Generate custom assertions
   */
  public generateCustomAssertion(
    actual: string,
    expected: string,
    comparison: string,
    assertionLibrary: AssertionLibrary
  ): TestAssertion {
    return {
      type: comparison,
      actual,
      expected,
      message: `Custom assertion: ${actual} ${comparison} ${expected}`
    };
  }

  /**
   * Validate assertion
   */
  public validateAssertion(assertion: TestAssertion): boolean {
    if (!assertion.type) return false;
    if (!assertion.actual) return false;
    if (assertion.expected === undefined) return false;
    
    return true;
  }

  /**
   * Format assertion for code generation
   */
  public formatAssertion(assertion: TestAssertion, assertionLibrary: AssertionLibrary): string {
    switch (assertionLibrary) {
      case AssertionLibrary.VITEST:
      case AssertionLibrary.JEST_EXPECT:
      case AssertionLibrary.EXPECT:
        return this.formatExpectAssertion(assertion);
      
      case AssertionLibrary.CHAI:
        return this.formatChaiAssertion(assertion);
      
      case AssertionLibrary.NODE_ASSERT:
      case AssertionLibrary.ASSERT:
        return this.formatAssertAssertion(assertion);
      
      case AssertionLibrary.SHOULD:
        return this.formatShouldAssertion(assertion);
      
      default:
        return `// ${assertion.type}: ${assertion.actual} === ${assertion.expected}`;
    }
  }

  /**
   * Format expect-style assertion
   */
  private formatExpectAssertion(assertion: TestAssertion): string {
    const negation = assertion.negated ? '.not' : '';
    
    if (assertion.type.includes('.')) {
      // Handle chained assertions like resolves.toBe
      return `expect(${assertion.actual})${negation}.${assertion.type}(${assertion.expected})`;
    }
    
    return `expect(${assertion.actual})${negation}.${assertion.type}(${assertion.expected})`;
  }

  /**
   * Format Chai assertion
   */
  private formatChaiAssertion(assertion: TestAssertion): string {
    const negation = assertion.negated ? '.not' : '';
    return `expect(${assertion.actual})${negation}.${assertion.type}(${assertion.expected})`;
  }

  /**
   * Format assert-style assertion
   */
  private formatAssertAssertion(assertion: TestAssertion): string {
    if (assertion.negated) {
      // Node assert doesn't have a direct negation, need to use different methods
      switch (assertion.type) {
        case 'strictEqual':
          return `assert.notStrictEqual(${assertion.actual}, ${assertion.expected})`;
        case 'deepStrictEqual':
          return `assert.notDeepStrictEqual(${assertion.actual}, ${assertion.expected})`;
        default:
          return `assert.ok(!(${assertion.actual} === ${assertion.expected}))`;
      }
    }
    
    return `assert.${assertion.type}(${assertion.actual}, ${assertion.expected})`;
  }

  /**
   * Format should-style assertion
   */
  private formatShouldAssertion(assertion: TestAssertion): string {
    const negation = assertion.negated ? '.not' : '';
    return `${assertion.actual}.should${negation}.${assertion.type}(${assertion.expected})`;
  }
}
