/**
 * @fileoverview Edge case generation for comprehensive testing
 * @module @forge/agent-test/generation/edge-case-generator
 * @version 1.0.0
 */

import { FunctionDeclaration, MethodDeclaration, Type } from 'ts-morph';
import { TestCase, TestType, TestPriority, TestInput, TestOutput, TestAssertion } from '../types';
import { TestGenerationError } from '../errors';

/**
 * Edge case generator for comprehensive test coverage
 */
export class EdgeCaseGenerator {
  private readonly edgeCaseValues: Map<string, any[]>;

  constructor() {
    this.edgeCaseValues = this.initializeEdgeCaseValues();
  }

  /**
   * Initialize edge case values for different types
   */
  private initializeEdgeCaseValues(): Map<string, any[]> {
    const values = new Map<string, any[]>();

    // String edge cases
    values.set('string', [
      '',                          // Empty string
      ' ',                         // Single space
      '  ',                        // Multiple spaces
      '\t',                        // Tab
      '\n',                        // Newline
      '\r\n',                      // Windows newline
      'a',                         // Single character
      'A',                         // Single uppercase
      '0',                         // Single digit
      '!',                         // Special character
      'null',                      // String "null"
      'undefined',                 // String "undefined"
      'true',                      // String "true"
      'false',                     // String "false"
      '0',                         // String zero
      '-1',                        // String negative
      '1.5',                       // String decimal
      'NaN',                       // String NaN
      'Infinity',                  // String Infinity
      '🔥',                        // Emoji
      '你好',                      // Unicode
      'a'.repeat(1000),           // Very long string
      '<script>alert(1)</script>', // XSS attempt
      '../../../etc/passwd',      // Path traversal
      'DROP TABLE users;',        // SQL injection
      '${code}',                   // Template injection
      '\\',                        // Backslash
      '"',                         // Quote
      "'",                         // Single quote
      '`',                         // Backtick
    ]);

    // Number edge cases
    values.set('number', [
      0,                           // Zero
      -0,                          // Negative zero
      1,                           // One
      -1,                          // Negative one
      0.1,                         // Decimal
      -0.1,                        // Negative decimal
      0.0000001,                   // Very small
      1000000000,                  // Very large
      Number.MAX_SAFE_INTEGER,     // Max safe integer
      Number.MIN_SAFE_INTEGER,     // Min safe integer
      Number.MAX_VALUE,            // Max value
      Number.MIN_VALUE,            // Min value (smallest positive)
      Number.POSITIVE_INFINITY,    // Positive infinity
      Number.NEGATIVE_INFINITY,    // Negative infinity
      Number.NaN,                  // NaN
      Math.PI,                     // Pi
      Math.E,                      // Euler's number
      1e308,                       // Near max
      -1e308,                      // Near min
      0.1 + 0.2,                  // Floating point precision
      0.3 - 0.2 - 0.1,           // Floating point error
    ]);

    // Boolean edge cases
    values.set('boolean', [
      true,
      false,
      // Note: In TypeScript/JavaScript, truthy/falsy values might be relevant
    ]);

    // Array edge cases
    values.set('array', [
      [],                          // Empty array
      [undefined],                 // Single undefined
      [null],                      // Single null
      [0],                         // Single zero
      [1],                         // Single element
      [1, 2, 3],                  // Multiple elements
      [[1]],                       // Nested array
      [[[1]]],                     // Deeply nested
      new Array(1000),            // Large empty array
      new Array(1000).fill(0),    // Large filled array
      [1, '2', true, null, {}],   // Mixed types
      [...Array(100).keys()],     // Sequential numbers
      [1, , 3],                    // Sparse array
      Object.freeze([1, 2, 3]),    // Frozen array
    ]);

    // Object edge cases
    values.set('object', [
      {},                          // Empty object
      { a: 1 },                    // Single property
      { a: undefined },            // Undefined value
      { a: null },                 // Null value
      { '': 1 },                   // Empty key
      { ' ': 1 },                  // Space key
      { 'null': 1 },              // String null key
      { '0': 1 },                  // Numeric string key
      { [Symbol()]: 1 },          // Symbol key
      { __proto__: null },         // No prototype
      Object.create(null),         // Null prototype
      Object.freeze({}),           // Frozen object
      Object.seal({}),             // Sealed object
      new Proxy({}, {}),           // Proxy object
      { get a() { throw new Error(); } }, // Getter that throws
      { a: { b: { c: 1 } } },     // Nested object
      this.createCircularObject(), // Circular reference
      this.createLargeObject(),    // Large object
    ]);

    // Date edge cases
    values.set('date', [
      new Date(0),                 // Epoch
      new Date('1970-01-01'),     // Epoch string
      new Date(-1),                // Before epoch
      new Date('2038-01-19'),     // Y2K38
      new Date('2000-01-01'),     // Y2K
      new Date('2100-12-31'),     // Future
      new Date('1900-01-01'),     // Past
      new Date('Invalid'),         // Invalid date
      new Date(NaN),              // NaN date
      new Date(8640000000000000), // Max date
      new Date(-8640000000000000),// Min date
      new Date('2024-02-29'),     // Leap year
      new Date('2023-02-29'),     // Invalid leap
    ]);

    // Function edge cases
    values.set('function', [
      () => {},                    // Empty function
      function() {},               // Named empty
      async () => {},              // Async function
      function*() {},              // Generator
      () => { throw new Error(); }, // Throwing function
      () => undefined,             // Returns undefined
      () => null,                  // Returns null
      () => arguments,             // Returns arguments
      new Function(),              // Constructor function
      Math.max,                    // Built-in function
    ]);

    // Promise edge cases
    values.set('promise', [
      Promise.resolve(),           // Resolved empty
      Promise.resolve(null),       // Resolved null
      Promise.resolve(undefined),  // Resolved undefined
      Promise.resolve(0),          // Resolved zero
      Promise.resolve(''),         // Resolved empty string
      Promise.reject(new Error()), // Rejected
      Promise.race([]),            // Race empty
      Promise.all([]),             // All empty
      new Promise(() => {}),       // Never resolves
      Promise.resolve(Promise.resolve(1)), // Nested
    ]);

    // RegExp edge cases
    values.set('regex', [
      /./,                         // Any character
      /^$/,                        // Empty match
      /(?:)/,                      // Empty non-capturing
      /.*/,                        // Match all
      /[]/,                        // Empty character class
      /\b/,                        // Word boundary
      /\B/,                        // Non-word boundary
      /(?!)/,                      // Negative lookahead
      new RegExp(''),              // Empty regex
      new RegExp('.*', 'g'),       // Global flag
    ]);

    // Buffer/Binary edge cases (Node.js)
    values.set('buffer', [
      Buffer.alloc(0),             // Empty buffer
      Buffer.alloc(1),             // Single byte
      Buffer.alloc(1024),          // 1KB
      Buffer.from(''),             // From empty string
      Buffer.from([]),             // From empty array
      Buffer.from([0]),            // Single zero byte
      Buffer.from([255]),          // Single max byte
      Buffer.from('🔥', 'utf8'),  // Emoji buffer
    ]);

    return values;
  }

  /**
   * Create circular object for testing
   */
  private createCircularObject(): any {
    const obj: any = { a: 1 };
    obj.self = obj;
    return obj;
  }

  /**
   * Create large object for testing
   */
  private createLargeObject(): any {
    const obj: any = {};
    for (let i = 0; i < 1000; i++) {
      obj[`prop${i}`] = i;
    }
    return obj;
  }

  /**
   * Generate edge cases for a function
   */
  public async generateForFunction(func: FunctionDeclaration): Promise<TestCase[]> {
    const testCases: TestCase[] = [];
    const functionName = func.getName();
    if (!functionName) return testCases;

    const parameters = func.getParameters();
    
    for (const param of parameters) {
      const paramName = param.getName();
      const paramType = param.getType();
      const edgeCases = await this.generateParameterEdgeCases(functionName, paramName, paramType);
      testCases.push(...edgeCases);
    }

    // Generate combination edge cases
    if (parameters.length > 1) {
      const combinationCases = await this.generateCombinationEdgeCases(func);
      testCases.push(...combinationCases);
    }

    return testCases;
  }

  /**
   * Generate edge cases for a method
   */
  public async generateForMethod(method: MethodDeclaration): Promise<TestCase[]> {
    const testCases: TestCase[] = [];
    const methodName = method.getName();
    if (!methodName) return testCases;

    const parameters = method.getParameters();
    
    for (const param of parameters) {
      const paramName = param.getName();
      const paramType = param.getType();
      const edgeCases = await this.generateParameterEdgeCases(methodName, paramName, paramType);
      testCases.push(...edgeCases);
    }

    return testCases;
  }

  /**
   * Generate edge cases for a parameter
   */
  private async generateParameterEdgeCases(
    functionName: string,
    paramName: string,
    paramType: Type
  ): Promise<TestCase[]> {
    const testCases: TestCase[] = [];
    const typeText = paramType.getText();
    const baseType = this.extractBaseType(typeText);
    
    // Get edge case values for the type
    const edgeValues = this.getEdgeValuesForType(baseType);
    
    for (const value of edgeValues) {
      const testCase = this.createEdgeCaseTest(functionName, paramName, value, baseType);
      if (testCase) {
        testCases.push(testCase);
      }
    }

    // Add null/undefined tests if not already included
    if (!paramType.isNullable()) {
      testCases.push(this.createNullTest(functionName, paramName));
    }
    
    if (!paramType.isUndefined()) {
      testCases.push(this.createUndefinedTest(functionName, paramName));
    }

    return testCases;
  }

  /**
   * Extract base type from type string
   */
  private extractBaseType(typeText: string): string {
    // Remove generics
    let baseType = typeText.replace(/<.*>/g, '');
    
    // Remove array notation
    baseType = baseType.replace(/\[\]/g, '');
    
    // Handle union types - take the first type
    if (baseType.includes('|')) {
      baseType = baseType.split('|')[0].trim();
    }
    
    // Handle intersection types - take the first type
    if (baseType.includes('&')) {
      baseType = baseType.split('&')[0].trim();
    }
    
    // Remove Promise wrapper
    if (baseType.startsWith('Promise')) {
      baseType = 'promise';
    }
    
    // Normalize type names
    return baseType.toLowerCase();
  }

  /**
   * Get edge values for a type
   */
  private getEdgeValuesForType(type: string): any[] {
    const values = this.edgeCaseValues.get(type);
    if (values) {
      return values;
    }
    
    // Default edge cases for unknown types
    return [
      null,
      undefined,
      {},
      [],
      0,
      '',
      false
    ];
  }

  /**
   * Create edge case test
   */
  private createEdgeCaseTest(
    functionName: string,
    paramName: string,
    value: any,
    type: string
  ): TestCase | null {
    const valueString = this.formatValue(value);
    const testName = `should handle edge case: ${paramName} = ${valueString}`;
    
    return {
      id: `test-${functionName}-edge-${paramName}-${Date.now()}-${Math.random()}`,
      name: testName,
      description: `Edge case test for parameter ${paramName} with value ${valueString}`,
      type: TestType.UNIT,
      priority: TestPriority.MEDIUM,
      code: this.generateEdgeCaseCode(functionName, paramName, value),
      inputs: [{
        name: paramName,
        type: type,
        value: value,
        description: `Edge case value: ${valueString}`
      }],
      expectedOutputs: [],
      assertions: [{
        type: 'no-throw',
        actual: `${functionName}(${paramName})`,
        expected: 'undefined',
        message: 'Should handle edge case without throwing'
      }],
      tags: ['edge-case', type]
    };
  }

  /**
   * Create null test
   */
  private createNullTest(functionName: string, paramName: string): TestCase {
    return {
      id: `test-${functionName}-null-${paramName}-${Date.now()}`,
      name: `should handle null ${paramName}`,
      description: `Null parameter test for ${paramName}`,
      type: TestType.UNIT,
      priority: TestPriority.HIGH,
      code: `
        // Arrange
        const ${paramName} = null;
        
        // Act & Assert
        expect(() => ${functionName}(${paramName})).toThrow();
      `,
      inputs: [{
        name: paramName,
        type: 'null',
        value: null
      }],
      expectedOutputs: [],
      assertions: [{
        type: 'throws',
        actual: `${functionName}(null)`,
        expected: 'Error'
      }],
      tags: ['edge-case', 'null-check']
    };
  }

  /**
   * Create undefined test
   */
  private createUndefinedTest(functionName: string, paramName: string): TestCase {
    return {
      id: `test-${functionName}-undefined-${paramName}-${Date.now()}`,
      name: `should handle undefined ${paramName}`,
      description: `Undefined parameter test for ${paramName}`,
      type: TestType.UNIT,
      priority: TestPriority.HIGH,
      code: `
        // Arrange
        const ${paramName} = undefined;
        
        // Act & Assert
        expect(() => ${functionName}(${paramName})).toThrow();
      `,
      inputs: [{
        name: paramName,
        type: 'undefined',
        value: undefined
      }],
      expectedOutputs: [],
      assertions: [{
        type: 'throws',
        actual: `${functionName}(undefined)`,
        expected: 'Error'
      }],
      tags: ['edge-case', 'undefined-check']
    };
  }

  /**
   * Generate combination edge cases
   */
  private async generateCombinationEdgeCases(func: FunctionDeclaration): Promise<TestCase[]> {
    const testCases: TestCase[] = [];
    const functionName = func.getName();
    if (!functionName) return testCases;

    const parameters = func.getParameters();
    if (parameters.length < 2) return testCases;

    // Generate a few combination tests (not all combinations to avoid explosion)
    const combinations = [
      // All nulls
      parameters.map(p => ({ name: p.getName(), value: null })),
      // All undefined
      parameters.map(p => ({ name: p.getName(), value: undefined })),
      // Mix of valid and invalid
      parameters.map((p, i) => ({
        name: p.getName(),
        value: i === 0 ? null : this.getDefaultValue(p.getType().getText())
      })),
    ];

    for (const combination of combinations) {
      const testCase = this.createCombinationTest(functionName, combination);
      if (testCase) {
        testCases.push(testCase);
      }
    }

    return testCases;
  }

  /**
   * Create combination test
   */
  private createCombinationTest(
    functionName: string,
    combination: { name: string; value: any }[]
  ): TestCase | null {
    const paramString = combination.map(c => `${c.name}=${this.formatValue(c.value)}`).join(', ');
    
    return {
      id: `test-${functionName}-combination-${Date.now()}`,
      name: `should handle combination: ${paramString}`,
      description: `Combination edge case test`,
      type: TestType.UNIT,
      priority: TestPriority.LOW,
      code: this.generateCombinationCode(functionName, combination),
      inputs: combination.map(c => ({
        name: c.name,
        type: typeof c.value,
        value: c.value
      })),
      expectedOutputs: [],
      assertions: [{
        type: 'throws',
        actual: `${functionName}(${combination.map(c => c.name).join(', ')})`,
        expected: 'Error'
      }],
      tags: ['edge-case', 'combination']
    };
  }

  /**
   * Generate edge case code
   */
  private generateEdgeCaseCode(functionName: string, paramName: string, value: any): string {
    const valueStr = this.formatValueForCode(value);
    
    return `
      // Arrange
      const ${paramName} = ${valueStr};
      
      // Act
      let result;
      let error;
      try {
        result = ${functionName}(${paramName});
      } catch (e) {
        error = e;
      }
      
      // Assert
      // Either should return a valid result or throw a meaningful error
      if (error) {
        expect(error).toBeInstanceOf(Error);
        expect(error.message).toBeDefined();
      } else {
        expect(result).toBeDefined();
      }
    `;
  }

  /**
   * Generate combination code
   */
  private generateCombinationCode(
    functionName: string,
    combination: { name: string; value: any }[]
  ): string {
    const params = combination.map(c => 
      `const ${c.name} = ${this.formatValueForCode(c.value)};`
    ).join('\n      ');
    
    const args = combination.map(c => c.name).join(', ');
    
    return `
      // Arrange
      ${params}
      
      // Act & Assert
      expect(() => ${functionName}(${args})).toThrow();
    `;
  }

  /**
   * Format value for display
   */
  private formatValue(value: any): string {
    if (value === null) return 'null';
    if (value === undefined) return 'undefined';
    if (value === '') return '""';
    if (typeof value === 'string') {
      if (value.length > 20) {
        return `"${value.substring(0, 20)}..."`;
      }
      return `"${value}"`;
    }
    if (Array.isArray(value)) {
      if (value.length === 0) return '[]';
      if (value.length > 3) {
        return `[${value.slice(0, 3).map(v => this.formatValue(v)).join(', ')}, ...]`;
      }
      return `[${value.map(v => this.formatValue(v)).join(', ')}]`;
    }
    if (typeof value === 'object') {
      const keys = Object.keys(value);
      if (keys.length === 0) return '{}';
      if (keys.length > 3) {
        return '{...}';
      }
      return '{' + keys.map(k => `${k}: ${this.formatValue(value[k])}`).join(', ') + '}';
    }
    return String(value);
  }

  /**
   * Format value for code generation
   */
  private formatValueForCode(value: any): string {
    if (value === null) return 'null';
    if (value === undefined) return 'undefined';
    if (value === Number.POSITIVE_INFINITY) return 'Number.POSITIVE_INFINITY';
    if (value === Number.NEGATIVE_INFINITY) return 'Number.NEGATIVE_INFINITY';
    if (Number.isNaN(value)) return 'Number.NaN';
    if (typeof value === 'string') return JSON.stringify(value);
    if (typeof value === 'number') return String(value);
    if (typeof value === 'boolean') return String(value);
    if (value instanceof Date) return `new Date('${value.toISOString()}')`;
    if (value instanceof RegExp) return value.toString();
    if (typeof value === 'function') return value.toString();
    if (Buffer.isBuffer(value)) return `Buffer.from(${JSON.stringify(Array.from(value))})`;
    if (Array.isArray(value)) return JSON.stringify(value);
    if (typeof value === 'object') {
      try {
        return JSON.stringify(value);
      } catch (e) {
        // Handle circular references
        return '{}';
      }
    }
    return String(value);
  }

  /**
   * Get default value for a type
   */
  private getDefaultValue(type: string): any {
    const baseType = this.extractBaseType(type);
    
    switch (baseType) {
      case 'string':
        return 'test';
      case 'number':
        return 1;
      case 'boolean':
        return true;
      case 'array':
        return [];
      case 'object':
        return {};
      case 'date':
        return new Date();
      case 'function':
        return () => {};
      case 'promise':
        return Promise.resolve();
      default:
        return null;
    }
  }

  /**
   * Generate boundary value tests for numbers
   */
  public generateBoundaryTests(
    functionName: string,
    paramName: string,
    min?: number,
    max?: number
  ): TestCase[] {
    const testCases: TestCase[] = [];
    const boundaries = [];

    if (min !== undefined) {
      boundaries.push(
        min - 1,      // Below minimum
        min,          // At minimum
        min + 1       // Just above minimum
      );
    }

    if (max !== undefined) {
      boundaries.push(
        max - 1,      // Just below maximum
        max,          // At maximum
        max + 1       // Above maximum
      );
    }

    for (const value of boundaries) {
      testCases.push({
        id: `test-${functionName}-boundary-${paramName}-${value}`,
        name: `should handle boundary value: ${paramName} = ${value}`,
        description: `Boundary value test for ${paramName}`,
        type: TestType.UNIT,
        priority: TestPriority.HIGH,
        code: `
          // Arrange
          const ${paramName} = ${value};
          
          // Act & Assert
          const result = ${functionName}(${paramName});
          expect(result).toBeDefined();
        `,
        inputs: [{
          name: paramName,
          type: 'number',
          value: value
        }],
        expectedOutputs: [],
        assertions: [{
          type: 'toBeDefined',
          actual: 'result',
          expected: 'true'
        }],
        tags: ['boundary-test', 'edge-case']
      });
    }

    return testCases;
  }

  /**
   * Generate equivalence partition tests
   */
  public generateEquivalencePartitionTests(
    functionName: string,
    paramName: string,
    partitions: { name: string; values: any[] }[]
  ): TestCase[] {
    const testCases: TestCase[] = [];

    for (const partition of partitions) {
      // Select representative value from partition
      const value = partition.values[Math.floor(partition.values.length / 2)];
      
      testCases.push({
        id: `test-${functionName}-partition-${partition.name}`,
        name: `should handle ${partition.name} partition: ${paramName} = ${this.formatValue(value)}`,
        description: `Equivalence partition test for ${partition.name}`,
        type: TestType.UNIT,
        priority: TestPriority.MEDIUM,
        code: `
          // Arrange
          const ${paramName} = ${this.formatValueForCode(value)};
          
          // Act
          const result = ${functionName}(${paramName});
          
          // Assert
          expect(result).toBeDefined();
        `,
        inputs: [{
          name: paramName,
          type: typeof value,
          value: value
        }],
        expectedOutputs: [],
        assertions: [{
          type: 'toBeDefined',
          actual: 'result',
          expected: 'true'
        }],
        tags: ['equivalence-partition', partition.name]
      });
    }

    return testCases;
  }
}
