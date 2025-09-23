/**
 * @fileoverview Sophisticated test oracle generation
 * @module @forge/agent-test/generation/oracle-generator
 * @version 1.0.0
 */

import * as parser from '@babel/parser';
import traverse from '@babel/traverse';
import * as t from '@babel/types';
import { TestCase, TestType } from '../types';
import { TestGenerationError } from '../errors';

/**
 * Oracle type
 */
export enum OracleType {
  EXACT_VALUE = 'exact_value',
  RANGE = 'range',
  PATTERN = 'pattern',
  TYPE = 'type',
  PROPERTY = 'property',
  INVARIANT = 'invariant',
  METAMORPHIC = 'metamorphic',
  STATISTICAL = 'statistical',
  BEHAVIORAL = 'behavioral',
  CONTRACT = 'contract'
}

/**
 * Test oracle
 */
export interface TestOracle {
  type: OracleType;
  description: string;
  assertion: string;
  confidence: number; // 0-1 confidence in oracle correctness
  rationale?: string;
}

/**
 * Sophisticated test oracle generator
 */
export class TestOracleGenerator {
  /**
   * Generate oracles for a test case
   */
  public generateOracles(
    testCase: TestCase,
    sourceCode: string,
    functionName: string
  ): TestOracle[] {
    const oracles: TestOracle[] = [];

    try {
      const ast = this.parseCode(sourceCode);
      const functionNode = this.findFunction(ast, functionName);

      if (!functionNode) {
        throw new TestGenerationError(`Function ${functionName} not found`);
      }

      // Generate different types of oracles
      oracles.push(...this.generateExactValueOracles(functionNode, testCase));
      oracles.push(...this.generateRangeOracles(functionNode, testCase));
      oracles.push(...this.generatePatternOracles(functionNode, testCase));
      oracles.push(...this.generateTypeOracles(functionNode, testCase));
      oracles.push(...this.generatePropertyOracles(functionNode, testCase));
      oracles.push(...this.generateInvariantOracles(functionNode, testCase));
      oracles.push(...this.generateMetamorphicOracles(functionNode, testCase));
      oracles.push(...this.generateStatisticalOracles(functionNode, testCase));
      oracles.push(...this.generateBehavioralOracles(functionNode, testCase));
      oracles.push(...this.generateContractOracles(functionNode, testCase));

      // Sort by confidence
      oracles.sort((a, b) => b.confidence - a.confidence);

      return oracles;
    } catch (error) {
      throw new TestGenerationError(
        `Failed to generate oracles: ${error.message}`,
        { testCase, error }
      );
    }
  }

  /**
   * Parse source code
   */
  private parseCode(sourceCode: string): any {
    return parser.parse(sourceCode, {
      sourceType: 'module',
      plugins: ['typescript', 'jsx', 'decorators-legacy']
    });
  }

  /**
   * Find function in AST
   */
  private findFunction(ast: any, functionName: string): any {
    let functionNode = null;

    traverse(ast, {
      FunctionDeclaration(path) {
        if (path.node.id && path.node.id.name === functionName) {
          functionNode = path.node;
          path.stop();
        }
      },
      FunctionExpression(path) {
        if (path.node.id && path.node.id.name === functionName) {
          functionNode = path.node;
          path.stop();
        }
      },
      ArrowFunctionExpression(path) {
        const parent = path.parent;
        if (t.isVariableDeclarator(parent) && 
            t.isIdentifier(parent.id) && 
            parent.id.name === functionName) {
          functionNode = path.node;
          path.stop();
        }
      },
      ClassMethod(path) {
        if (path.node.key && t.isIdentifier(path.node.key) && 
            path.node.key.name === functionName) {
          functionNode = path.node;
          path.stop();
        }
      }
    });

    return functionNode;
  }

  /**
   * Generate exact value oracles
   */
  private generateExactValueOracles(
    functionNode: any,
    testCase: TestCase
  ): TestOracle[] {
    const oracles: TestOracle[] = [];

    // Analyze return statements
    const returnValues = this.extractReturnValues(functionNode);

    for (const returnValue of returnValues) {
      if (returnValue.isLiteral) {
        oracles.push({
          type: OracleType.EXACT_VALUE,
          description: `Should return exact value ${returnValue.value}`,
          assertion: `expect(result).toBe(${returnValue.value})`,
          confidence: 0.95,
          rationale: 'Detected literal return value in function'
        });
      }
    }

    // Check for mathematical operations
    if (this.isMathematicalFunction(functionNode)) {
      const expectedValue = this.computeMathematicalResult(testCase.inputs);
      if (expectedValue !== null) {
        oracles.push({
          type: OracleType.EXACT_VALUE,
          description: `Should return computed value ${expectedValue}`,
          assertion: `expect(result).toBe(${expectedValue})`,
          confidence: 0.9,
          rationale: 'Computed from mathematical operation'
        });
      }
    }

    return oracles;
  }

  /**
   * Generate range oracles
   */
  private generateRangeOracles(
    functionNode: any,
    testCase: TestCase
  ): TestOracle[] {
    const oracles: TestOracle[] = [];

    // Check for bounded operations
    if (this.hasBoundedOperations(functionNode)) {
      const bounds = this.extractBounds(functionNode);
      
      if (bounds.min !== null && bounds.max !== null) {
        oracles.push({
          type: OracleType.RANGE,
          description: `Should return value between ${bounds.min} and ${bounds.max}`,
          assertion: `expect(result).toBeGreaterThanOrEqual(${bounds.min});\nexpect(result).toBeLessThanOrEqual(${bounds.max})`,
          confidence: 0.85,
          rationale: 'Detected bounded operations in function'
        });
      }
    }

    // Check for percentage/probability functions
    if (this.isProbabilityFunction(functionNode)) {
      oracles.push({
        type: OracleType.RANGE,
        description: 'Should return value between 0 and 1',
        assertion: 'expect(result).toBeGreaterThanOrEqual(0);\nexpect(result).toBeLessThanOrEqual(1)',
        confidence: 0.9,
        rationale: 'Function appears to return probability/percentage'
      });
    }

    return oracles;
  }

  /**
   * Generate pattern oracles
   */
  private generatePatternOracles(
    functionNode: any,
    testCase: TestCase
  ): TestOracle[] {
    const oracles: TestOracle[] = [];

    // Check for string patterns
    if (this.returnsString(functionNode)) {
      const patterns = this.extractStringPatterns(functionNode);
      
      for (const pattern of patterns) {
        oracles.push({
          type: OracleType.PATTERN,
          description: `Should match pattern ${pattern}`,
          assertion: `expect(result).toMatch(${pattern})`,
          confidence: 0.75,
          rationale: 'Detected string pattern in function'
        });
      }
    }

    // Check for format patterns
    if (this.hasFormatting(functionNode)) {
      const format = this.detectFormat(functionNode);
      oracles.push({
        type: OracleType.PATTERN,
        description: `Should match ${format} format`,
        assertion: this.generateFormatAssertion(format),
        confidence: 0.8,
        rationale: `Function appears to return ${format} formatted data`
      });
    }

    return oracles;
  }

  /**
   * Generate type oracles
   */
  private generateTypeOracles(
    functionNode: any,
    testCase: TestCase
  ): TestOracle[] {
    const oracles: TestOracle[] = [];

    // Extract return type
    const returnType = this.extractReturnType(functionNode);

    if (returnType) {
      oracles.push({
        type: OracleType.TYPE,
        description: `Should return type ${returnType}`,
        assertion: this.generateTypeAssertion(returnType),
        confidence: 0.95,
        rationale: 'Return type explicitly declared'
      });
    }

    // Infer type from operations
    const inferredType = this.inferReturnType(functionNode);
    if (inferredType && inferredType !== returnType) {
      oracles.push({
        type: OracleType.TYPE,
        description: `Should return ${inferredType}`,
        assertion: this.generateTypeAssertion(inferredType),
        confidence: 0.7,
        rationale: 'Inferred from function operations'
      });
    }

    return oracles;
  }

  /**
   * Generate property oracles
   */
  private generatePropertyOracles(
    functionNode: any,
    testCase: TestCase
  ): TestOracle[] {
    const oracles: TestOracle[] = [];

    // Check for idempotency
    if (this.isIdempotent(functionNode)) {
      oracles.push({
        type: OracleType.PROPERTY,
        description: 'Should be idempotent',
        assertion: `const result1 = fn(${this.formatInputs(testCase.inputs)});\nconst result2 = fn(${this.formatInputs(testCase.inputs)});\nexpect(result1).toEqual(result2)`,
        confidence: 0.85,
        rationale: 'Function appears to be idempotent'
      });
    }

    // Check for commutativity
    if (this.isCommutative(functionNode)) {
      oracles.push({
        type: OracleType.PROPERTY,
        description: 'Should be commutative',
        assertion: `expect(fn(a, b)).toEqual(fn(b, a))`,
        confidence: 0.8,
        rationale: 'Function appears to be commutative'
      });
    }

    // Check for associativity
    if (this.isAssociative(functionNode)) {
      oracles.push({
        type: OracleType.PROPERTY,
        description: 'Should be associative',
        assertion: `expect(fn(fn(a, b), c)).toEqual(fn(a, fn(b, c)))`,
        confidence: 0.75,
        rationale: 'Function appears to be associative'
      });
    }

    // Check for monotonicity
    if (this.isMonotonic(functionNode)) {
      oracles.push({
        type: OracleType.PROPERTY,
        description: 'Should be monotonic',
        assertion: `// If input1 < input2, then output1 <= output2`,
        confidence: 0.7,
        rationale: 'Function appears to be monotonic'
      });
    }

    return oracles;
  }

  /**
   * Generate invariant oracles
   */
  private generateInvariantOracles(
    functionNode: any,
    testCase: TestCase
  ): TestOracle[] {
    const oracles: TestOracle[] = [];

    // Check for loop invariants
    const loopInvariants = this.extractLoopInvariants(functionNode);
    for (const invariant of loopInvariants) {
      oracles.push({
        type: OracleType.INVARIANT,
        description: invariant.description,
        assertion: invariant.assertion,
        confidence: 0.7,
        rationale: 'Loop invariant detected'
      });
    }

    // Check for data structure invariants
    if (this.returnsDataStructure(functionNode)) {
      const invariants = this.extractDataStructureInvariants(functionNode);
      for (const invariant of invariants) {
        oracles.push({
          type: OracleType.INVARIANT,
          description: invariant.description,
          assertion: invariant.assertion,
          confidence: 0.75,
          rationale: 'Data structure invariant'
        });
      }
    }

    return oracles;
  }

  /**
   * Generate metamorphic oracles
   */
  private generateMetamorphicOracles(
    functionNode: any,
    testCase: TestCase
  ): TestOracle[] {
    const oracles: TestOracle[] = [];

    // Check for scaling properties
    if (this.hasScalingProperty(functionNode)) {
      oracles.push({
        type: OracleType.METAMORPHIC,
        description: 'Should scale linearly with input',
        assertion: `expect(fn(2 * input)).toBe(2 * fn(input))`,
        confidence: 0.65,
        rationale: 'Function appears to have scaling property'
      });
    }

    // Check for translation properties
    if (this.hasTranslationProperty(functionNode)) {
      oracles.push({
        type: OracleType.METAMORPHIC,
        description: 'Should translate with constant addition',
        assertion: `expect(fn(input + k)).toBe(fn(input) + k)`,
        confidence: 0.65,
        rationale: 'Function appears to have translation property'
      });
    }

    // Check for permutation properties
    if (this.hasPermutationProperty(functionNode)) {
      oracles.push({
        type: OracleType.METAMORPHIC,
        description: 'Should be invariant to input permutation',
        assertion: `expect(fn(shuffle(input))).toEqual(fn(input))`,
        confidence: 0.7,
        rationale: 'Function appears invariant to permutation'
      });
    }

    return oracles;
  }

  /**
   * Generate statistical oracles
   */
  private generateStatisticalOracles(
    functionNode: any,
    testCase: TestCase
  ): TestOracle[] {
    const oracles: TestOracle[] = [];

    // Check for statistical properties
    if (this.hasStatisticalProperties(functionNode)) {
      oracles.push({
        type: OracleType.STATISTICAL,
        description: 'Should have expected statistical distribution',
        assertion: `// Run multiple times and check distribution\nconst results = Array(1000).fill(0).map(() => fn());\nconst mean = results.reduce((a, b) => a + b) / results.length;\nexpect(mean).toBeCloseTo(expectedMean, 1)`,
        confidence: 0.6,
        rationale: 'Function has statistical properties'
      });
    }

    // Check for randomness
    if (this.usesRandomness(functionNode)) {
      oracles.push({
        type: OracleType.STATISTICAL,
        description: 'Should produce varied outputs',
        assertion: `const results = new Set(Array(100).fill(0).map(() => fn()));\nexpect(results.size).toBeGreaterThan(1)`,
        confidence: 0.7,
        rationale: 'Function uses randomness'
      });
    }

    return oracles;
  }

  /**
   * Generate behavioral oracles
   */
  private generateBehavioralOracles(
    functionNode: any,
    testCase: TestCase
  ): TestOracle[] {
    const oracles: TestOracle[] = [];

    // Check for side effects
    const sideEffects = this.detectSideEffects(functionNode);
    for (const sideEffect of sideEffects) {
      oracles.push({
        type: OracleType.BEHAVIORAL,
        description: `Should ${sideEffect.description}`,
        assertion: sideEffect.assertion,
        confidence: 0.7,
        rationale: 'Side effect detected'
      });
    }

    // Check for error handling
    if (this.hasErrorHandling(functionNode)) {
      oracles.push({
        type: OracleType.BEHAVIORAL,
        description: 'Should handle errors gracefully',
        assertion: `expect(() => fn(invalidInput)).not.toThrow()`,
        confidence: 0.75,
        rationale: 'Error handling detected'
      });
    }

    // Check for async behavior
    if (this.isAsync(functionNode)) {
      oracles.push({
        type: OracleType.BEHAVIORAL,
        description: 'Should return a Promise',
        assertion: `expect(result).toBeInstanceOf(Promise)`,
        confidence: 0.95,
        rationale: 'Async function detected'
      });
    }

    return oracles;
  }

  /**
   * Generate contract oracles
   */
  private generateContractOracles(
    functionNode: any,
    testCase: TestCase
  ): TestOracle[] {
    const oracles: TestOracle[] = [];

    // Check for preconditions
    const preconditions = this.extractPreconditions(functionNode);
    for (const precondition of preconditions) {
      oracles.push({
        type: OracleType.CONTRACT,
        description: `Precondition: ${precondition.description}`,
        assertion: precondition.assertion,
        confidence: 0.85,
        rationale: 'Precondition found in function'
      });
    }

    // Check for postconditions
    const postconditions = this.extractPostconditions(functionNode);
    for (const postcondition of postconditions) {
      oracles.push({
        type: OracleType.CONTRACT,
        description: `Postcondition: ${postcondition.description}`,
        assertion: postcondition.assertion,
        confidence: 0.85,
        rationale: 'Postcondition inferred from function'
      });
    }

    // Check for class invariants if method
    if (t.isClassMethod(functionNode)) {
      const classInvariants = this.extractClassInvariants(functionNode);
      for (const invariant of classInvariants) {
        oracles.push({
          type: OracleType.CONTRACT,
          description: `Class invariant: ${invariant.description}`,
          assertion: invariant.assertion,
          confidence: 0.8,
          rationale: 'Class invariant detected'
        });
      }
    }

    return oracles;
  }

  // Helper methods for analysis

  private extractReturnValues(node: any): any[] {
    const values = [];
    
    traverse(node, {
      ReturnStatement(path) {
        if (path.node.argument) {
          if (t.isLiteral(path.node.argument)) {
            values.push({
              isLiteral: true,
              value: path.node.argument.value
            });
          }
        }
      }
    }, null, null, null, true);
    
    return values;
  }

  private isMathematicalFunction(node: any): boolean {
    let hasMath = false;
    
    traverse(node, {
      BinaryExpression(path) {
        if (['+', '-', '*', '/', '%', '**'].includes(path.node.operator)) {
          hasMath = true;
          path.stop();
        }
      }
    }, null, null, null, true);
    
    return hasMath;
  }

  private computeMathematicalResult(inputs: any[]): number | null {
    // Simplified computation for basic operations
    if (inputs.length === 2 && 
        typeof inputs[0].value === 'number' && 
        typeof inputs[1].value === 'number') {
      // This would need the actual operation from the function
      return null;
    }
    return null;
  }

  private hasBoundedOperations(node: any): boolean {
    let bounded = false;
    
    traverse(node, {
      CallExpression(path) {
        if (t.isMemberExpression(path.node.callee)) {
          const object = path.node.callee.object;
          const property = path.node.callee.property;
          
          if (t.isIdentifier(object, { name: 'Math' }) && 
              t.isIdentifier(property) && 
              ['min', 'max', 'clamp'].includes(property.name)) {
            bounded = true;
            path.stop();
          }
        }
      }
    }, null, null, null, true);
    
    return bounded;
  }

  private extractBounds(node: any): { min: number | null, max: number | null } {
    const bounds = { min: null, max: null };
    
    traverse(node, {
      CallExpression(path) {
        if (t.isMemberExpression(path.node.callee)) {
          const property = path.node.callee.property;
          
          if (t.isIdentifier(property, { name: 'min' })) {
            const args = path.node.arguments;
            if (args.length > 0 && t.isLiteral(args[0])) {
              bounds.max = args[0].value as number;
            }
          }
          
          if (t.isIdentifier(property, { name: 'max' })) {
            const args = path.node.arguments;
            if (args.length > 0 && t.isLiteral(args[0])) {
              bounds.min = args[0].value as number;
            }
          }
        }
      }
    }, null, null, null, true);
    
    return bounds;
  }

  private isProbabilityFunction(node: any): boolean {
    // Check function name or comments
    const name = node.id?.name || '';
    return name.includes('probability') || 
           name.includes('chance') || 
           name.includes('likelihood') ||
           name.includes('percentage');
  }

  private returnsString(node: any): boolean {
    if (node.returnType) {
      return node.returnType.typeAnnotation?.type === 'TSStringKeyword';
    }
    
    let returnsStr = false;
    traverse(node, {
      ReturnStatement(path) {
        if (path.node.argument && t.isStringLiteral(path.node.argument)) {
          returnsStr = true;
          path.stop();
        }
      }
    }, null, null, null, true);
    
    return returnsStr;
  }

  private extractStringPatterns(node: any): string[] {
    const patterns = [];
    
    // Look for regex patterns
    traverse(node, {
      RegExpLiteral(path) {
        patterns.push(path.node.pattern);
      },
      NewExpression(path) {
        if (t.isIdentifier(path.node.callee, { name: 'RegExp' })) {
          const args = path.node.arguments;
          if (args.length > 0 && t.isStringLiteral(args[0])) {
            patterns.push(args[0].value);
          }
        }
      }
    }, null, null, null, true);
    
    return patterns;
  }

  private hasFormatting(node: any): boolean {
    let hasFormat = false;
    
    traverse(node, {
      CallExpression(path) {
        const callee = path.node.callee;
        if (t.isMemberExpression(callee) && t.isIdentifier(callee.property)) {
          const methodName = callee.property.name;
          if (['format', 'toISOString', 'toJSON', 'toString'].includes(methodName)) {
            hasFormat = true;
            path.stop();
          }
        }
      }
    }, null, null, null, true);
    
    return hasFormat;
  }

  private detectFormat(node: any): string {
    // Simplified format detection
    const name = node.id?.name || '';
    if (name.includes('email')) return 'email';
    if (name.includes('url')) return 'url';
    if (name.includes('date')) return 'date';
    if (name.includes('phone')) return 'phone';
    if (name.includes('uuid')) return 'uuid';
    return 'string';
  }

  private generateFormatAssertion(format: string): string {
    switch (format) {
      case 'email':
        return `expect(result).toMatch(/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/)`;
      case 'url':
        return `expect(result).toMatch(/^https?:\\/\\/.+/)`;
      case 'date':
        return `expect(new Date(result)).toBeInstanceOf(Date)`;
      case 'phone':
        return `expect(result).toMatch(/^\\+?[1-9]\\d{1,14}$/)`;
      case 'uuid':
        return `expect(result).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)`;
      default:
        return `expect(typeof result).toBe('string')`;
    }
  }

  private extractReturnType(node: any): string | null {
    if (node.returnType && node.returnType.typeAnnotation) {
      return this.typeAnnotationToString(node.returnType.typeAnnotation);
    }
    return null;
  }

  private typeAnnotationToString(typeAnnotation: any): string {
    switch (typeAnnotation.type) {
      case 'TSStringKeyword': return 'string';
      case 'TSNumberKeyword': return 'number';
      case 'TSBooleanKeyword': return 'boolean';
      case 'TSVoidKeyword': return 'void';
      case 'TSArrayType': return 'array';
      case 'TSObjectKeyword': return 'object';
      default: return 'any';
    }
  }

  private inferReturnType(node: any): string | null {
    let inferredType = null;
    
    traverse(node, {
      ReturnStatement(path) {
        const arg = path.node.argument;
        if (!arg) {
          inferredType = 'void';
        } else if (t.isStringLiteral(arg) || t.isTemplateLiteral(arg)) {
          inferredType = 'string';
        } else if (t.isNumericLiteral(arg)) {
          inferredType = 'number';
        } else if (t.isBooleanLiteral(arg)) {
          inferredType = 'boolean';
        } else if (t.isArrayExpression(arg)) {
          inferredType = 'array';
        } else if (t.isObjectExpression(arg)) {
          inferredType = 'object';
        }
        path.stop();
      }
    }, null, null, null, true);
    
    return inferredType;
  }

  private generateTypeAssertion(type: string): string {
    switch (type) {
      case 'string':
        return `expect(typeof result).toBe('string')`;
      case 'number':
        return `expect(typeof result).toBe('number')`;
      case 'boolean':
        return `expect(typeof result).toBe('boolean')`;
      case 'array':
        return `expect(Array.isArray(result)).toBe(true)`;
      case 'object':
        return `expect(typeof result).toBe('object')`;
      case 'void':
      case 'undefined':
        return `expect(result).toBeUndefined()`;
      default:
        return `expect(result).toBeDefined()`;
    }
  }

  private isIdempotent(node: any): boolean {
    // Check if function has no side effects and doesn't use external state
    return !this.hasSideEffects(node) && !this.usesExternalState(node);
  }

  private isCommutative(node: any): boolean {
    // Check if function has exactly 2 parameters of same type
    if (node.params && node.params.length === 2) {
      // Check for commutative operations
      let hasCommutativeOp = false;
      traverse(node, {
        BinaryExpression(path) {
          if (['+', '*', '==', '===', '&&', '||'].includes(path.node.operator)) {
            hasCommutativeOp = true;
            path.stop();
          }
        }
      }, null, null, null, true);
      return hasCommutativeOp;
    }
    return false;
  }

  private isAssociative(node: any): boolean {
    // Check for associative operations
    let hasAssociativeOp = false;
    traverse(node, {
      BinaryExpression(path) {
        if (['+', '*', '&&', '||'].includes(path.node.operator)) {
          hasAssociativeOp = true;
          path.stop();
        }
      }
    }, null, null, null, true);
    return hasAssociativeOp;
  }

  private isMonotonic(node: any): boolean {
    // Simplified check - would need more sophisticated analysis
    return this.isMathematicalFunction(node) && 
           !this.usesConditionals(node);
  }

  private hasSideEffects(node: any): boolean {
    let hasSideEffect = false;
    
    traverse(node, {
      AssignmentExpression(path) {
        // Check if assigning to external scope
        hasSideEffect = true;
        path.stop();
      },
      UpdateExpression(path) {
        hasSideEffect = true;
        path.stop();
      },
      CallExpression(path) {
        // Check for console, DOM manipulation, etc.
        const callee = path.node.callee;
        if (t.isMemberExpression(callee) && t.isIdentifier(callee.object)) {
          if (['console', 'document', 'window'].includes(callee.object.name)) {
            hasSideEffect = true;
            path.stop();
          }
        }
      }
    }, null, null, null, true);
    
    return hasSideEffect;
  }

  private usesExternalState(node: any): boolean {
    // Check if function accesses variables outside its scope
    // Simplified - would need proper scope analysis
    return false;
  }

  private usesConditionals(node: any): boolean {
    let hasConditional = false;
    
    traverse(node, {
      IfStatement() {
        hasConditional = true;
      },
      ConditionalExpression() {
        hasConditional = true;
      },
      SwitchStatement() {
        hasConditional = true;
      }
    }, null, null, null, true);
    
    return hasConditional;
  }

  private extractLoopInvariants(node: any): any[] {
    const invariants = [];
    
    traverse(node, {
      WhileStatement(path) {
        // Extract loop condition as invariant
        const test = path.node.test;
        if (test) {
          invariants.push({
            description: 'Loop condition holds',
            assertion: `// Loop invariant: condition remains valid`
          });
        }
      },
      ForStatement(path) {
        // Extract loop bounds
        const init = path.node.init;
        const test = path.node.test;
        const update = path.node.update;
        
        if (init && test && update) {
          invariants.push({
            description: 'Loop bounds are maintained',
            assertion: `// Loop invariant: iterator within bounds`
          });
        }
      }
    }, null, null, null, true);
    
    return invariants;
  }

  private returnsDataStructure(node: any): boolean {
    let returnsDS = false;
    
    traverse(node, {
      ReturnStatement(path) {
        const arg = path.node.argument;
        if (t.isArrayExpression(arg) || t.isObjectExpression(arg)) {
          returnsDS = true;
          path.stop();
        }
      }
    }, null, null, null, true);
    
    return returnsDS;
  }

  private extractDataStructureInvariants(node: any): any[] {
    const invariants = [];
    
    if (this.returnsArray(node)) {
      invariants.push({
        description: 'Array is not null',
        assertion: `expect(result).not.toBeNull()`
      });
      
      invariants.push({
        description: 'Array length is non-negative',
        assertion: `expect(result.length).toBeGreaterThanOrEqual(0)`
      });
    }
    
    if (this.returnsObject(node)) {
      invariants.push({
        description: 'Object is not null',
        assertion: `expect(result).not.toBeNull()`
      });
    }
    
    return invariants;
  }

  private returnsArray(node: any): boolean {
    if (node.returnType?.typeAnnotation?.type === 'TSArrayType') {
      return true;
    }
    
    let returnsArr = false;
    traverse(node, {
      ReturnStatement(path) {
        if (path.node.argument && t.isArrayExpression(path.node.argument)) {
          returnsArr = true;
          path.stop();
        }
      }
    }, null, null, null, true);
    
    return returnsArr;
  }

  private returnsObject(node: any): boolean {
    let returnsObj = false;
    
    traverse(node, {
      ReturnStatement(path) {
        if (path.node.argument && t.isObjectExpression(path.node.argument)) {
          returnsObj = true;
          path.stop();
        }
      }
    }, null, null, null, true);
    
    return returnsObj;
  }

  private hasScalingProperty(node: any): boolean {
    // Check if function involves multiplication/division
    let hasScaling = false;
    
    traverse(node, {
      BinaryExpression(path) {
        if (['*', '/'].includes(path.node.operator)) {
          hasScaling = true;
          path.stop();
        }
      }
    }, null, null, null, true);
    
    return hasScaling;
  }

  private hasTranslationProperty(node: any): boolean {
    // Check if function involves addition/subtraction
    let hasTranslation = false;
    
    traverse(node, {
      BinaryExpression(path) {
        if (['+', '-'].includes(path.node.operator)) {
          hasTranslation = true;
          path.stop();
        }
      }
    }, null, null, null, true);
    
    return hasTranslation;
  }

  private hasPermutationProperty(node: any): boolean {
    // Check if function processes arrays in order-independent way
    return this.returnsArray(node) && 
           (this.usesReduce(node) || this.usesSort(node));
  }

  private usesReduce(node: any): boolean {
    let usesRed = false;
    
    traverse(node, {
      CallExpression(path) {
        if (t.isMemberExpression(path.node.callee) && 
            t.isIdentifier(path.node.callee.property, { name: 'reduce' })) {
          usesRed = true;
          path.stop();
        }
      }
    }, null, null, null, true);
    
    return usesRed;
  }

  private usesSort(node: any): boolean {
    let usesSrt = false;
    
    traverse(node, {
      CallExpression(path) {
        if (t.isMemberExpression(path.node.callee) && 
            t.isIdentifier(path.node.callee.property, { name: 'sort' })) {
          usesSrt = true;
          path.stop();
        }
      }
    }, null, null, null, true);
    
    return usesSrt;
  }

  private hasStatisticalProperties(node: any): boolean {
    // Check if function involves statistical operations
    const name = node.id?.name || '';
    return name.includes('mean') || 
           name.includes('average') || 
           name.includes('median') ||
           name.includes('variance') ||
           name.includes('deviation');
  }

  private usesRandomness(node: any): boolean {
    let usesRandom = false;
    
    traverse(node, {
      CallExpression(path) {
        if (t.isMemberExpression(path.node.callee)) {
          const object = path.node.callee.object;
          const property = path.node.callee.property;
          
          if (t.isIdentifier(object, { name: 'Math' }) && 
              t.isIdentifier(property, { name: 'random' })) {
            usesRandom = true;
            path.stop();
          }
        }
      }
    }, null, null, null, true);
    
    return usesRandom;
  }

  private detectSideEffects(node: any): any[] {
    const sideEffects = [];
    
    traverse(node, {
      CallExpression(path) {
        const callee = path.node.callee;
        
        if (t.isMemberExpression(callee) && t.isIdentifier(callee.property)) {
          const methodName = callee.property.name;
          
          if (['push', 'pop', 'shift', 'unshift', 'splice'].includes(methodName)) {
            sideEffects.push({
              description: `modify array via ${methodName}`,
              assertion: `// Verify array modification`
            });
          }
          
          if (['log', 'error', 'warn'].includes(methodName)) {
            sideEffects.push({
              description: `log to console`,
              assertion: `// Verify console output`
            });
          }
        }
      }
    }, null, null, null, true);
    
    return sideEffects;
  }

  private hasErrorHandling(node: any): boolean {
    let hasErrHandling = false;
    
    traverse(node, {
      TryStatement() {
        hasErrHandling = true;
      },
      CatchClause() {
        hasErrHandling = true;
      }
    }, null, null, null, true);
    
    return hasErrHandling;
  }

  private isAsync(node: any): boolean {
    return node.async === true;
  }

  private extractPreconditions(node: any): any[] {
    const preconditions = [];
    
    // Look for parameter validation
    traverse(node, {
      IfStatement(path) {
        const test = path.node.test;
        const consequent = path.node.consequent;
        
        // Check if it's a guard clause (early return/throw)
        let isGuard = false;
        traverse(consequent, {
          ThrowStatement() {
            isGuard = true;
          },
          ReturnStatement() {
            isGuard = true;
          }
        }, null, null, null, true);
        
        if (isGuard) {
          preconditions.push({
            description: 'Input validation',
            assertion: `// Precondition: inputs must be valid`
          });
        }
      }
    }, null, null, null, true);
    
    return preconditions;
  }

  private extractPostconditions(node: any): any[] {
    const postconditions = [];
    
    // Analyze return statements
    traverse(node, {
      ReturnStatement(path) {
        const arg = path.node.argument;
        
        if (arg) {
          postconditions.push({
            description: 'Returns defined value',
            assertion: `expect(result).toBeDefined()`
          });
        }
      }
    }, null, null, null, true);
    
    return postconditions;
  }

  private extractClassInvariants(node: any): any[] {
    const invariants = [];
    
    // For class methods, check if they maintain class state
    invariants.push({
      description: 'Maintains class state consistency',
      assertion: `// Class invariant: state remains valid`
    });
    
    return invariants;
  }

  private formatInputs(inputs: any[]): string {
    return inputs.map(i => JSON.stringify(i.value)).join(', ');
  }
}
