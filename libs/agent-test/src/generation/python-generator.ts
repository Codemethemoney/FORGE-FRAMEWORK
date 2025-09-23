/**
 * @fileoverview Python test generation implementation
 * @module @forge/agent-test/generation/python-generator
 * @version 1.0.0
 */

import { TestGenerationContext, TestSuite, TestCase, TestType, TestPriority } from '../types';
import { TestGenerationError } from '../errors';
import * as pythonParser from '@typescript-eslint/typescript-estree';

/**
 * Python test frameworks
 */
export enum PythonTestFramework {
  PYTEST = 'pytest',
  UNITTEST = 'unittest',
  NOSE2 = 'nose2',
  DOCTEST = 'doctest'
}

/**
 * Python assertion libraries  
 */
export enum PythonAssertionLibrary {
  PYTEST = 'pytest',
  UNITTEST = 'unittest',
  ASSERT = 'assert',
  HAMCREST = 'hamcrest'
}

/**
 * Python test generator
 */
export class PythonTestGenerator {
  /**
   * Generate Python tests
   */
  public async generateTests(
    context: TestGenerationContext,
    sourceCode: string
  ): Promise<TestSuite[]> {
    try {
      const ast = this.parsePythonCode(sourceCode);
      const suites: TestSuite[] = [];

      // Extract functions and classes
      const functions = this.extractFunctions(ast);
      const classes = this.extractClasses(ast);

      // Generate test suites for functions
      for (const func of functions) {
        const suite = await this.generateFunctionTestSuite(func, context);
        if (suite) suites.push(suite);
      }

      // Generate test suites for classes
      for (const cls of classes) {
        const suite = await this.generateClassTestSuite(cls, context);
        if (suite) suites.push(suite);
      }

      return suites;
    } catch (error) {
      throw new TestGenerationError(
        `Failed to generate Python tests: ${error.message}`,
        { context, error }
      );
    }
  }

  /**
   * Parse Python code
   */
  private parsePythonCode(sourceCode: string): any {
    // Use Python AST parser or simple regex-based extraction
    // For production, use a proper Python AST parser like tree-sitter
    const lines = sourceCode.split('\n');
    const ast = {
      functions: [],
      classes: [],
      imports: []
    };

    let currentClass = null;
    let currentFunction = null;
    let indentLevel = 0;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmed = line.trim();
      
      // Track imports
      if (trimmed.startsWith('import ') || trimmed.startsWith('from ')) {
        ast.imports.push(trimmed);
      }
      
      // Track classes
      if (trimmed.startsWith('class ')) {
        const match = trimmed.match(/class\s+(\w+)(?:\((.*?)\))?:/);
        if (match) {
          currentClass = {
            name: match[1],
            base: match[2] || null,
            methods: [],
            line: i + 1,
            docstring: this.extractDocstring(lines, i + 1)
          };
          ast.classes.push(currentClass);
        }
      }
      
      // Track functions/methods
      if (trimmed.startsWith('def ')) {
        const match = trimmed.match(/def\s+(\w+)\s*\((.*?)\)(?:\s*->\s*(.+?))?:/);
        if (match) {
          const func = {
            name: match[1],
            params: this.parseParameters(match[2]),
            returnType: match[3] || 'Any',
            line: i + 1,
            docstring: this.extractDocstring(lines, i + 1),
            decorators: this.extractDecorators(lines, i),
            isAsync: trimmed.includes('async def'),
            body: []
          };
          
          if (currentClass) {
            currentClass.methods.push(func);
          } else {
            ast.functions.push(func);
          }
          currentFunction = func;
        }
      }
    }

    return ast;
  }

  /**
   * Extract functions from AST
   */
  private extractFunctions(ast: any): any[] {
    return ast.functions || [];
  }

  /**
   * Extract classes from AST
   */
  private extractClasses(ast: any): any[] {
    return ast.classes || [];
  }

  /**
   * Parse parameters
   */
  private parseParameters(paramStr: string): any[] {
    if (!paramStr || paramStr.trim() === '') return [];
    
    const params = [];
    const parts = paramStr.split(',');
    
    for (const part of parts) {
      const trimmed = part.trim();
      if (trimmed === 'self' || trimmed === 'cls') continue;
      
      const match = trimmed.match(/(\w+)(?:\s*:\s*(.+?))?(?:\s*=\s*(.+))?$/);
      if (match) {
        params.push({
          name: match[1],
          type: match[2] || 'Any',
          default: match[3] || null
        });
      }
    }
    
    return params;
  }

  /**
   * Extract docstring
   */
  private extractDocstring(lines: string[], startLine: number): string | null {
    if (startLine >= lines.length) return null;
    
    const line = lines[startLine].trim();
    if (line.startsWith('"""') || line.startsWith("'''")) {
      const quote = line.substring(0, 3);
      let docstring = line.substring(3);
      
      if (docstring.endsWith(quote)) {
        return docstring.substring(0, docstring.length - 3);
      }
      
      for (let i = startLine + 1; i < lines.length; i++) {
        docstring += '\n' + lines[i];
        if (lines[i].includes(quote)) {
          return docstring.substring(0, docstring.indexOf(quote));
        }
      }
    }
    
    return null;
  }

  /**
   * Extract decorators
   */
  private extractDecorators(lines: string[], funcLine: number): string[] {
    const decorators = [];
    
    for (let i = funcLine - 1; i >= 0; i--) {
      const line = lines[i].trim();
      if (line.startsWith('@')) {
        decorators.unshift(line);
      } else if (line !== '') {
        break;
      }
    }
    
    return decorators;
  }

  /**
   * Generate test suite for function
   */
  private async generateFunctionTestSuite(
    func: any,
    context: TestGenerationContext
  ): Promise<TestSuite | null> {
    const testCases: TestCase[] = [];
    
    // Generate happy path test
    testCases.push(this.generateHappyPathTest(func, context));
    
    // Generate edge case tests
    if (context.config?.edgeCases) {
      testCases.push(...this.generateEdgeCaseTests(func, context));
    }
    
    // Generate error tests
    if (context.config?.errorHandling) {
      testCases.push(...this.generateErrorTests(func, context));
    }
    
    // Generate property-based tests if using pytest
    if (context.framework === 'pytest' as any && context.config?.parameterized) {
      testCases.push(...this.generatePropertyTests(func, context));
    }

    return {
      id: `test-suite-${func.name}-${Date.now()}`,
      name: `Test${this.capitalize(func.name)}`,
      description: `Tests for function ${func.name}`,
      filePath: context.filePath.replace('.py', '_test.py'),
      testCases,
      beforeAll: this.generateSetup(context),
      afterAll: this.generateTeardown(context),
      config: {
        framework: 'pytest' as any,
        assertionLibrary: 'pytest' as any
      }
    };
  }

  /**
   * Generate test suite for class
   */
  private async generateClassTestSuite(
    cls: any,
    context: TestGenerationContext
  ): Promise<TestSuite | null> {
    const testCases: TestCase[] = [];
    
    // Generate tests for __init__
    const initMethod = cls.methods.find(m => m.name === '__init__');
    if (initMethod) {
      testCases.push(...this.generateInitTests(cls, initMethod, context));
    }
    
    // Generate tests for each method
    for (const method of cls.methods) {
      if (method.name.startsWith('_') && method.name !== '__init__') continue;
      testCases.push(...this.generateMethodTests(cls, method, context));
    }
    
    // Generate integration tests for class
    if (context.testType === TestType.INTEGRATION) {
      testCases.push(...this.generateClassIntegrationTests(cls, context));
    }

    return {
      id: `test-suite-${cls.name}-${Date.now()}`,
      name: `Test${cls.name}`,
      description: `Tests for class ${cls.name}`,
      filePath: context.filePath.replace('.py', '_test.py'),
      testCases,
      beforeAll: this.generateClassSetup(cls, context),
      afterAll: this.generateClassTeardown(cls, context),
      beforeEach: this.generateClassBeforeEach(cls, context),
      afterEach: this.generateClassAfterEach(cls, context),
      config: {
        framework: 'pytest' as any,
        assertionLibrary: 'pytest' as any
      }
    };
  }

  /**
   * Generate happy path test
   */
  private generateHappyPathTest(func: any, context: TestGenerationContext): TestCase {
    const params = func.params.map(p => this.generateTestValue(p.type));
    const paramStr = params.map((v, i) => `${func.params[i].name}=${this.pythonValue(v)}`).join(', ');
    
    const code = `
def test_${func.name}_happy_path():
    """Test ${func.name} with valid inputs"""
    # Arrange
${func.params.map((p, i) => `    ${p.name} = ${this.pythonValue(params[i])}`).join('\n')}
    
    # Act
    result = ${func.name}(${func.params.map(p => p.name).join(', ')})
    
    # Assert
    assert result is not None
    ${this.generateAssertions(func.returnType)}
`;

    return {
      id: `test-${func.name}-happy-${Date.now()}`,
      name: `test_${func.name}_happy_path`,
      description: `Happy path test for ${func.name}`,
      type: TestType.UNIT,
      priority: TestPriority.HIGH,
      code,
      inputs: func.params.map((p, i) => ({
        name: p.name,
        type: p.type,
        value: params[i]
      })),
      expectedOutputs: [],
      assertions: []
    };
  }

  /**
   * Generate edge case tests
   */
  private generateEdgeCaseTests(func: any, context: TestGenerationContext): TestCase[] {
    const tests: TestCase[] = [];
    
    for (const param of func.params) {
      const edgeValues = this.getEdgeValues(param.type);
      
      for (const value of edgeValues) {
        const code = `
def test_${func.name}_edge_${param.name}_${this.sanitizeName(value)}():
    """Test ${func.name} with edge case: ${param.name}=${value}"""
    # Arrange
    ${param.name} = ${this.pythonValue(value)}
    
    # Act & Assert
    ${this.generateEdgeCaseAssertion(func, param, value)}
`;
        
        tests.push({
          id: `test-${func.name}-edge-${param.name}-${Date.now()}`,
          name: `test_${func.name}_edge_${param.name}`,
          description: `Edge case test for ${param.name}`,
          type: TestType.UNIT,
          priority: TestPriority.MEDIUM,
          code,
          inputs: [{
            name: param.name,
            type: param.type,
            value
          }],
          expectedOutputs: [],
          assertions: [],
          tags: ['edge-case']
        });
      }
    }
    
    return tests;
  }

  /**
   * Generate error tests
   */
  private generateErrorTests(func: any, context: TestGenerationContext): TestCase[] {
    const tests: TestCase[] = [];
    
    // Test with None/null values
    for (const param of func.params) {
      if (!param.default) {
        const code = `
def test_${func.name}_none_${param.name}():
    """Test ${func.name} with None ${param.name}"""
    # Arrange & Act & Assert
    with pytest.raises((TypeError, AttributeError, ValueError)):
        ${func.name}(${param.name}=None)
`;
        
        tests.push({
          id: `test-${func.name}-none-${param.name}-${Date.now()}`,
          name: `test_${func.name}_none_${param.name}`,
          description: `Test with None ${param.name}`,
          type: TestType.UNIT,
          priority: TestPriority.MEDIUM,
          code,
          inputs: [{
            name: param.name,
            type: 'None',
            value: null
          }],
          expectedOutputs: [],
          assertions: []
        });
      }
    }
    
    return tests;
  }

  /**
   * Generate property-based tests
   */
  private generatePropertyTests(func: any, context: TestGenerationContext): TestCase[] {
    const tests: TestCase[] = [];
    
    const code = `
@given(${func.params.map(p => `${p.name}=${this.getHypothesisStrategy(p.type)}`).join(', ')})
def test_${func.name}_property(${func.params.map(p => p.name).join(', ')}):
    """Property-based test for ${func.name}"""
    # Act
    result = ${func.name}(${func.params.map(p => p.name).join(', ')})
    
    # Assert properties
    ${this.generatePropertyAssertions(func)}
`;
    
    tests.push({
      id: `test-${func.name}-property-${Date.now()}`,
      name: `test_${func.name}_property`,
      description: `Property-based test for ${func.name}`,
      type: TestType.PROPERTY,
      priority: TestPriority.MEDIUM,
      code,
      inputs: func.params.map(p => ({
        name: p.name,
        type: p.type,
        value: 'hypothesis.strategy'
      })),
      expectedOutputs: [],
      assertions: []
    });
    
    return tests;
  }

  /**
   * Generate init tests
   */
  private generateInitTests(cls: any, init: any, context: TestGenerationContext): TestCase[] {
    const tests: TestCase[] = [];
    
    const params = init.params.map(p => this.generateTestValue(p.type));
    
    const code = `
def test_${cls.name}_initialization():
    """Test ${cls.name} initialization"""
    # Arrange
${init.params.map((p, i) => `    ${p.name} = ${this.pythonValue(params[i])}`).join('\n')}
    
    # Act
    instance = ${cls.name}(${init.params.map(p => p.name).join(', ')})
    
    # Assert
    assert instance is not None
    assert isinstance(instance, ${cls.name})
${init.params.map(p => `    assert hasattr(instance, '${p.name}')`).join('\n')}
`;
    
    tests.push({
      id: `test-${cls.name}-init-${Date.now()}`,
      name: `test_${cls.name}_initialization`,
      description: `Test ${cls.name} initialization`,
      type: TestType.UNIT,
      priority: TestPriority.HIGH,
      code,
      inputs: init.params.map((p, i) => ({
        name: p.name,
        type: p.type,
        value: params[i]
      })),
      expectedOutputs: [],
      assertions: []
    });
    
    return tests;
  }

  /**
   * Generate method tests
   */
  private generateMethodTests(cls: any, method: any, context: TestGenerationContext): TestCase[] {
    const tests: TestCase[] = [];
    
    const params = method.params.map(p => this.generateTestValue(p.type));
    
    const code = `
def test_${cls.name}_${method.name}():
    """Test ${cls.name}.${method.name}"""
    # Arrange
    instance = ${cls.name}()
${method.params.map((p, i) => `    ${p.name} = ${this.pythonValue(params[i])}`).join('\n')}
    
    # Act
    result = instance.${method.name}(${method.params.map(p => p.name).join(', ')})
    
    # Assert
    ${this.generateAssertions(method.returnType)}
`;
    
    tests.push({
      id: `test-${cls.name}-${method.name}-${Date.now()}`,
      name: `test_${cls.name}_${method.name}`,
      description: `Test ${cls.name}.${method.name}`,
      type: TestType.UNIT,
      priority: TestPriority.MEDIUM,
      code,
      inputs: method.params.map((p, i) => ({
        name: p.name,
        type: p.type,
        value: params[i]
      })),
      expectedOutputs: [],
      assertions: []
    });
    
    return tests;
  }

  /**
   * Generate class integration tests
   */
  private generateClassIntegrationTests(cls: any, context: TestGenerationContext): TestCase[] {
    const tests: TestCase[] = [];
    
    const code = `
def test_${cls.name}_integration():
    """Integration test for ${cls.name}"""
    # Arrange
    instance = ${cls.name}()
    
    # Act - test multiple method interactions
    ${cls.methods.filter(m => !m.name.startsWith('_')).map(m => 
      `result_${m.name} = instance.${m.name}()`
    ).join('\n    ')}
    
    # Assert - verify state consistency
    assert instance is not None
    # Add integration-specific assertions
`;
    
    tests.push({
      id: `test-${cls.name}-integration-${Date.now()}`,
      name: `test_${cls.name}_integration`,
      description: `Integration test for ${cls.name}`,
      type: TestType.INTEGRATION,
      priority: TestPriority.HIGH,
      code,
      inputs: [],
      expectedOutputs: [],
      assertions: []
    });
    
    return tests;
  }

  /**
   * Helper methods
   */
  
  private capitalize(str: string): string {
    return str.charAt(0).toUpperCase() + str.slice(1);
  }
  
  private sanitizeName(value: any): string {
    return String(value).replace(/[^a-zA-Z0-9]/g, '_');
  }
  
  private generateTestValue(type: string): any {
    switch (type.toLowerCase()) {
      case 'int':
      case 'integer':
        return 42;
      case 'float':
      case 'double':
        return 3.14;
      case 'str':
      case 'string':
        return 'test_string';
      case 'bool':
      case 'boolean':
        return true;
      case 'list':
      case 'array':
        return [1, 2, 3];
      case 'dict':
      case 'map':
        return { key: 'value' };
      case 'none':
      case 'null':
        return null;
      default:
        return 'test_value';
    }
  }
  
  private pythonValue(value: any): string {
    if (value === null) return 'None';
    if (value === true) return 'True';
    if (value === false) return 'False';
    if (typeof value === 'string') return `"${value}"`;
    if (Array.isArray(value)) return `[${value.map(v => this.pythonValue(v)).join(', ')}]`;
    if (typeof value === 'object') {
      const items = Object.entries(value).map(([k, v]) => 
        `"${k}": ${this.pythonValue(v)}`
      );
      return `{${items.join(', ')}}`;
    }
    return String(value);
  }
  
  private getEdgeValues(type: string): any[] {
    switch (type.toLowerCase()) {
      case 'int':
      case 'integer':
        return [0, -1, 1, -2147483648, 2147483647];
      case 'float':
      case 'double':
        return [0.0, -0.0, 0.1, -0.1, float.MAX_VALUE, float.MIN_VALUE];
      case 'str':
      case 'string':
        return ['', ' ', '\n', '\t', 'a' * 1000, '特殊字符'];
      case 'list':
      case 'array':
        return [[], [None], [[]], Array(1000).fill(0)];
      default:
        return [null];
    }
  }
  
  private getHypothesisStrategy(type: string): string {
    switch (type.toLowerCase()) {
      case 'int':
      case 'integer':
        return 'st.integers()';
      case 'float':
      case 'double':
        return 'st.floats(allow_nan=False, allow_infinity=False)';
      case 'str':
      case 'string':
        return 'st.text()';
      case 'bool':
      case 'boolean':
        return 'st.booleans()';
      case 'list':
        return 'st.lists(st.integers())';
      case 'dict':
        return 'st.dictionaries(st.text(), st.integers())';
      default:
        return 'st.nothing()';
    }
  }
  
  private generateAssertions(returnType: string): string {
    switch (returnType.toLowerCase()) {
      case 'int':
      case 'integer':
        return 'assert isinstance(result, int)';
      case 'float':
      case 'double':
        return 'assert isinstance(result, (int, float))';
      case 'str':
      case 'string':
        return 'assert isinstance(result, str)';
      case 'bool':
      case 'boolean':
        return 'assert isinstance(result, bool)';
      case 'list':
        return 'assert isinstance(result, list)';
      case 'dict':
        return 'assert isinstance(result, dict)';
      case 'none':
        return 'assert result is None';
      default:
        return 'assert result is not None';
    }
  }
  
  private generatePropertyAssertions(func: any): string {
    const assertions = [
      '# Property: function is deterministic',
      '# Property: output type is consistent',
      `assert isinstance(result, ${this.pythonType(func.returnType)})`,
      '# Property: no side effects',
      '# Property: invariants hold'
    ];
    return assertions.join('\n    ');
  }
  
  private generateEdgeCaseAssertion(func: any, param: any, value: any): string {
    if (value === null || value === undefined) {
      return `with pytest.raises((TypeError, AttributeError, ValueError)):
        ${func.name}(${param.name}=${this.pythonValue(value)})`;
    }
    return `result = ${func.name}(${param.name}=${this.pythonValue(value)})
    assert result is not None`;
  }
  
  private pythonType(type: string): string {
    switch (type.toLowerCase()) {
      case 'int':
      case 'integer':
        return 'int';
      case 'float':
      case 'double':
        return 'float';
      case 'str':
      case 'string':
        return 'str';
      case 'bool':
      case 'boolean':
        return 'bool';
      case 'list':
      case 'array':
        return 'list';
      case 'dict':
      case 'map':
        return 'dict';
      default:
        return 'object';
    }
  }
  
  private generateSetup(context: TestGenerationContext): string {
    return `
# Setup test environment
import pytest
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))
`;
  }
  
  private generateTeardown(context: TestGenerationContext): string {
    return '# Cleanup test environment';
  }
  
  private generateClassSetup(cls: any, context: TestGenerationContext): string {
    return `
# Setup for ${cls.name} tests
@pytest.fixture
def ${cls.name.toLowerCase()}_instance():
    return ${cls.name}()
`;
  }
  
  private generateClassTeardown(cls: any, context: TestGenerationContext): string {
    return '# Cleanup class test resources';
  }
  
  private generateClassBeforeEach(cls: any, context: TestGenerationContext): string {
    return '# Reset instance state';
  }
  
  private generateClassAfterEach(cls: any, context: TestGenerationContext): string {
    return '# Verify instance state';
  }
}
