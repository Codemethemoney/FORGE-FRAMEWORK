/**
 * @fileoverview Java test generation implementation
 * @module @forge/agent-test/generation/java-generator
 * @version 1.0.0
 */

import { TestGenerationContext, TestSuite, TestCase, TestType, TestPriority } from '../types';
import { TestGenerationError } from '../errors';

/**
 * Java test frameworks
 */
export enum JavaTestFramework {
  JUNIT5 = 'junit5',
  JUNIT4 = 'junit4',
  TESTNG = 'testng',
  SPOCK = 'spock',
  MOCKITO = 'mockito'
}

/**
 * Java assertion libraries
 */
export enum JavaAssertionLibrary {
  JUNIT = 'junit',
  ASSERTJ = 'assertj',
  HAMCREST = 'hamcrest',
  TRUTH = 'truth'
}

/**
 * Java test generator
 */
export class JavaTestGenerator {
  /**
   * Generate Java tests
   */
  public async generateTests(
    context: TestGenerationContext,
    sourceCode: string
  ): Promise<TestSuite[]> {
    try {
      const ast = this.parseJavaCode(sourceCode);
      const suites: TestSuite[] = [];

      // Extract classes and interfaces
      const classes = this.extractClasses(ast);
      const interfaces = this.extractInterfaces(ast);

      // Generate test suites for classes
      for (const cls of classes) {
        const suite = await this.generateClassTestSuite(cls, context);
        if (suite) suites.push(suite);
      }

      // Generate test suites for interfaces (contract tests)
      for (const iface of interfaces) {
        const suite = await this.generateInterfaceTestSuite(iface, context);
        if (suite) suites.push(suite);
      }

      return suites;
    } catch (error) {
      throw new TestGenerationError(
        `Failed to generate Java tests: ${error.message}`,
        { context, error }
      );
    }
  }

  /**
   * Parse Java code
   */
  private parseJavaCode(sourceCode: string): any {
    // For production, use a proper Java AST parser like java-parser
    const lines = sourceCode.split('\n');
    const ast = {
      package: null,
      imports: [],
      classes: [],
      interfaces: [],
      enums: []
    };

    let currentClass = null;
    let currentInterface = null;
    let currentMethod = null;
    let braceCount = 0;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmed = line.trim();
      
      // Track package
      if (trimmed.startsWith('package ')) {
        ast.package = trimmed.replace('package ', '').replace(';', '');
      }
      
      // Track imports
      if (trimmed.startsWith('import ')) {
        ast.imports.push(trimmed.replace('import ', '').replace(';', ''));
      }
      
      // Track classes
      const classMatch = trimmed.match(/(?:public\s+)?(?:abstract\s+)?(?:final\s+)?class\s+(\w+)(?:\s+extends\s+(\w+))?(?:\s+implements\s+([\w,\s]+))?/);
      if (classMatch) {
        currentClass = {
          name: classMatch[1],
          extends: classMatch[2] || null,
          implements: classMatch[3] ? classMatch[3].split(',').map(s => s.trim()) : [],
          modifiers: this.extractModifiers(trimmed),
          fields: [],
          methods: [],
          constructors: [],
          annotations: this.extractAnnotations(lines, i),
          line: i + 1
        };
        ast.classes.push(currentClass);
      }
      
      // Track interfaces
      const interfaceMatch = trimmed.match(/(?:public\s+)?interface\s+(\w+)(?:\s+extends\s+([\w,\s]+))?/);
      if (interfaceMatch) {
        currentInterface = {
          name: interfaceMatch[1],
          extends: interfaceMatch[2] ? interfaceMatch[2].split(',').map(s => s.trim()) : [],
          methods: [],
          constants: [],
          annotations: this.extractAnnotations(lines, i),
          line: i + 1
        };
        ast.interfaces.push(currentInterface);
      }
      
      // Track fields
      if (currentClass && !currentMethod) {
        const fieldMatch = trimmed.match(/(?:private|public|protected)\s+(?:static\s+)?(?:final\s+)?(\w+(?:<[\w,\s]+>)?)\s+(\w+)(?:\s*=\s*(.+))?;/);
        if (fieldMatch) {
          currentClass.fields.push({
            name: fieldMatch[2],
            type: fieldMatch[1],
            initialValue: fieldMatch[3] || null,
            modifiers: this.extractModifiers(trimmed),
            annotations: this.extractAnnotations(lines, i)
          });
        }
      }
      
      // Track methods
      const methodMatch = trimmed.match(/(?:public|private|protected)\s+(?:static\s+)?(?:final\s+)?(?:synchronized\s+)?(?:abstract\s+)?(\w+(?:<[\w,\s]+>)?)\s+(\w+)\s*\((.*?)\)/);
      if (methodMatch && !trimmed.includes(' class ') && !trimmed.includes(' interface ')) {
        const method = {
          name: methodMatch[2],
          returnType: methodMatch[1],
          parameters: this.parseParameters(methodMatch[3]),
          modifiers: this.extractModifiers(trimmed),
          annotations: this.extractAnnotations(lines, i),
          throws: this.extractThrows(trimmed),
          body: [],
          line: i + 1
        };
        
        if (currentClass) {
          if (method.name === currentClass.name) {
            currentClass.constructors.push(method);
          } else {
            currentClass.methods.push(method);
          }
        } else if (currentInterface) {
          currentInterface.methods.push(method);
        }
        
        currentMethod = method;
      }
      
      // Track braces for method body
      braceCount += (line.match(/\{/g) || []).length;
      braceCount -= (line.match(/\}/g) || []).length;
      
      if (currentMethod && braceCount === 0) {
        currentMethod = null;
      }
    }

    return ast;
  }

  /**
   * Extract classes from AST
   */
  private extractClasses(ast: any): any[] {
    return ast.classes || [];
  }

  /**
   * Extract interfaces from AST
   */
  private extractInterfaces(ast: any): any[] {
    return ast.interfaces || [];
  }

  /**
   * Extract modifiers
   */
  private extractModifiers(line: string): string[] {
    const modifiers = [];
    const keywords = ['public', 'private', 'protected', 'static', 'final', 'abstract', 'synchronized', 'volatile', 'transient'];
    
    for (const keyword of keywords) {
      if (line.includes(keyword + ' ')) {
        modifiers.push(keyword);
      }
    }
    
    return modifiers;
  }

  /**
   * Extract annotations
   */
  private extractAnnotations(lines: string[], startLine: number): string[] {
    const annotations = [];
    
    for (let i = startLine - 1; i >= 0; i--) {
      const line = lines[i].trim();
      if (line.startsWith('@')) {
        annotations.unshift(line);
      } else if (line !== '' && !line.startsWith('//') && !line.startsWith('/*')) {
        break;
      }
    }
    
    return annotations;
  }

  /**
   * Extract throws clause
   */
  private extractThrows(line: string): string[] {
    const throwsMatch = line.match(/throws\s+([\w,\s]+)/);
    if (throwsMatch) {
      return throwsMatch[1].split(',').map(s => s.trim());
    }
    return [];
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
      const match = trimmed.match(/(?:final\s+)?(\w+(?:<[\w,\s]+>)?)\s+(\w+)/);
      if (match) {
        params.push({
          name: match[2],
          type: match[1],
          isFinal: trimmed.startsWith('final')
        });
      }
    }
    
    return params;
  }

  /**
   * Generate test suite for class
   */
  private async generateClassTestSuite(
    cls: any,
    context: TestGenerationContext
  ): Promise<TestSuite | null> {
    const testCases: TestCase[] = [];
    
    // Generate constructor tests
    for (const constructor of cls.constructors) {
      testCases.push(...this.generateConstructorTests(cls, constructor, context));
    }
    
    // Generate method tests
    for (const method of cls.methods) {
      if (method.modifiers.includes('private')) continue;
      testCases.push(...this.generateMethodTests(cls, method, context));
    }
    
    // Generate field tests (getters/setters)
    for (const field of cls.fields) {
      if (!field.modifiers.includes('private')) continue;
      testCases.push(...this.generateFieldTests(cls, field, context));
    }
    
    // Generate integration tests
    if (context.testType === TestType.INTEGRATION) {
      testCases.push(...this.generateIntegrationTests(cls, context));
    }
    
    // Generate exception tests
    if (context.config?.errorHandling) {
      testCases.push(...this.generateExceptionTests(cls, context));
    }

    const imports = this.generateImports(context);
    const className = `${cls.name}Test`;

    return {
      id: `test-suite-${cls.name}-${Date.now()}`,
      name: className,
      description: `Tests for class ${cls.name}`,
      filePath: context.filePath.replace('.java', 'Test.java'),
      testCases,
      beforeAll: this.generateBeforeAll(cls, context),
      afterAll: this.generateAfterAll(cls, context),
      beforeEach: this.generateBeforeEach(cls, context),
      afterEach: this.generateAfterEach(cls, context),
      config: {
        framework: 'junit5' as any,
        assertionLibrary: 'assertj' as any
      }
    };
  }

  /**
   * Generate test suite for interface
   */
  private async generateInterfaceTestSuite(
    iface: any,
    context: TestGenerationContext
  ): Promise<TestSuite | null> {
    const testCases: TestCase[] = [];
    
    // Generate contract tests for each method
    for (const method of iface.methods) {
      testCases.push(...this.generateContractTests(iface, method, context));
    }

    const className = `${iface.name}ContractTest`;

    return {
      id: `test-suite-${iface.name}-contract-${Date.now()}`,
      name: className,
      description: `Contract tests for interface ${iface.name}`,
      filePath: context.filePath.replace('.java', 'ContractTest.java'),
      testCases,
      beforeAll: `// Setup contract test environment`,
      afterAll: `// Cleanup contract test environment`,
      config: {
        framework: 'junit5' as any,
        assertionLibrary: 'assertj' as any
      }
    };
  }

  /**
   * Generate constructor tests
   */
  private generateConstructorTests(cls: any, constructor: any, context: TestGenerationContext): TestCase[] {
    const tests: TestCase[] = [];
    
    // Happy path test
    const params = constructor.parameters.map(p => this.generateTestValue(p.type));
    
    const code = `
@Test
@DisplayName("Should create ${cls.name} instance successfully")
void testConstructor_HappyPath() {
    // Arrange
${constructor.parameters.map((p, i) => `    ${p.type} ${p.name} = ${this.javaValue(params[i], p.type)};`).join('\n')}
    
    // Act
    ${cls.name} instance = new ${cls.name}(${constructor.parameters.map(p => p.name).join(', ')});
    
    // Assert
    assertThat(instance).isNotNull();
    assertThat(instance).isInstanceOf(${cls.name}.class);
${constructor.parameters.map(p => `    assertThat(instance.get${this.capitalize(p.name)}()).isEqualTo(${p.name});`).join('\n')}
}`;
    
    tests.push({
      id: `test-${cls.name}-constructor-happy-${Date.now()}`,
      name: 'testConstructor_HappyPath',
      description: `Happy path constructor test for ${cls.name}`,
      type: TestType.UNIT,
      priority: TestPriority.HIGH,
      code,
      inputs: constructor.parameters.map((p, i) => ({
        name: p.name,
        type: p.type,
        value: params[i]
      })),
      expectedOutputs: [],
      assertions: []
    });
    
    // Null parameter tests
    if (context.config?.errorHandling) {
      for (const param of constructor.parameters) {
        const nullCode = `
@Test
@DisplayName("Should throw exception when ${param.name} is null")
void testConstructor_Null${this.capitalize(param.name)}() {
    // Arrange & Act & Assert
    assertThatThrownBy(() -> new ${cls.name}(${
      constructor.parameters.map(p => 
        p.name === param.name ? 'null' : this.javaValue(this.generateTestValue(p.type), p.type)
      ).join(', ')
    }))
        .isInstanceOf(NullPointerException.class)
        .hasMessageContaining("${param.name}");
}`;
        
        tests.push({
          id: `test-${cls.name}-constructor-null-${param.name}-${Date.now()}`,
          name: `testConstructor_Null${this.capitalize(param.name)}`,
          description: `Null ${param.name} constructor test`,
          type: TestType.UNIT,
          priority: TestPriority.MEDIUM,
          code: nullCode,
          inputs: [],
          expectedOutputs: [],
          assertions: []
        });
      }
    }
    
    return tests;
  }

  /**
   * Generate method tests
   */
  private generateMethodTests(cls: any, method: any, context: TestGenerationContext): TestCase[] {
    const tests: TestCase[] = [];
    
    // Happy path test
    const params = method.parameters.map(p => this.generateTestValue(p.type));
    const isVoid = method.returnType === 'void';
    
    const code = `
@Test
@DisplayName("Should execute ${method.name} successfully")
void test${this.capitalize(method.name)}_HappyPath() {
    // Arrange
    ${cls.name} instance = new ${cls.name}();
${method.parameters.map((p, i) => `    ${p.type} ${p.name} = ${this.javaValue(params[i], p.type)};`).join('\n')}
    
    // Act
    ${isVoid ? '' : `${method.returnType} result = `}instance.${method.name}(${method.parameters.map(p => p.name).join(', ')});
    
    // Assert
    ${isVoid ? '// Verify state changes or interactions' : this.generateJavaAssertions(method.returnType)}
}`;
    
    tests.push({
      id: `test-${cls.name}-${method.name}-happy-${Date.now()}`,
      name: `test${this.capitalize(method.name)}_HappyPath`,
      description: `Happy path test for ${method.name}`,
      type: TestType.UNIT,
      priority: TestPriority.HIGH,
      code,
      inputs: method.parameters.map((p, i) => ({
        name: p.name,
        type: p.type,
        value: params[i]
      })),
      expectedOutputs: [],
      assertions: []
    });
    
    // Edge case tests
    if (context.config?.edgeCases) {
      tests.push(...this.generateJavaEdgeCaseTests(cls, method, context));
    }
    
    // Exception tests
    if (method.throws.length > 0 && context.config?.errorHandling) {
      tests.push(...this.generateJavaExceptionTests(cls, method, context));
    }
    
    // Parameterized tests
    if (context.config?.parameterized && method.parameters.length > 0) {
      tests.push(...this.generateParameterizedTests(cls, method, context));
    }
    
    return tests;
  }

  /**
   * Generate field tests (getters/setters)
   */
  private generateFieldTests(cls: any, field: any, context: TestGenerationContext): TestCase[] {
    const tests: TestCase[] = [];
    
    const getterName = `get${this.capitalize(field.name)}`;
    const setterName = `set${this.capitalize(field.name)}`;
    const testValue = this.generateTestValue(field.type);
    
    const code = `
@Test
@DisplayName("Should get and set ${field.name} correctly")
void test${this.capitalize(field.name)}_GetterSetter() {
    // Arrange
    ${cls.name} instance = new ${cls.name}();
    ${field.type} testValue = ${this.javaValue(testValue, field.type)};
    
    // Act
    instance.${setterName}(testValue);
    ${field.type} result = instance.${getterName}();
    
    // Assert
    assertThat(result).isEqualTo(testValue);
}`;
    
    tests.push({
      id: `test-${cls.name}-field-${field.name}-${Date.now()}`,
      name: `test${this.capitalize(field.name)}_GetterSetter`,
      description: `Getter/Setter test for ${field.name}`,
      type: TestType.UNIT,
      priority: TestPriority.LOW,
      code,
      inputs: [{
        name: 'testValue',
        type: field.type,
        value: testValue
      }],
      expectedOutputs: [],
      assertions: []
    });
    
    return tests;
  }

  /**
   * Generate integration tests
   */
  private generateIntegrationTests(cls: any, context: TestGenerationContext): TestCase[] {
    const tests: TestCase[] = [];
    
    const code = `
@Test
@IntegrationTest
@DisplayName("Should integrate ${cls.name} with dependencies")
void test${cls.name}_Integration() {
    // Arrange
    ${cls.name} instance = new ${cls.name}();
    // Setup dependencies
    
    // Act - test multiple method interactions
${cls.methods.filter(m => !m.modifiers.includes('private')).slice(0, 3).map(m => 
  `    instance.${m.name}(${m.parameters.map(p => this.javaValue(this.generateTestValue(p.type), p.type)).join(', ')});`
).join('\n')}
    
    // Assert - verify state consistency
    assertThat(instance).isNotNull();
    // Add integration-specific assertions
}`;
    
    tests.push({
      id: `test-${cls.name}-integration-${Date.now()}`,
      name: `test${cls.name}_Integration`,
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
   * Generate exception tests
   */
  private generateExceptionTests(cls: any, context: TestGenerationContext): TestCase[] {
    const tests: TestCase[] = [];
    
    for (const method of cls.methods) {
      if (method.throws.length > 0) {
        for (const exception of method.throws) {
          const code = `
@Test
@DisplayName("Should throw ${exception} when invalid input")
void test${this.capitalize(method.name)}_Throws${exception}() {
    // Arrange
    ${cls.name} instance = new ${cls.name}();
    // Setup invalid conditions
    
    // Act & Assert
    assertThatThrownBy(() -> instance.${method.name}(/* invalid params */))
        .isInstanceOf(${exception}.class)
        .hasMessageContaining("expected error message");
}`;
          
          tests.push({
            id: `test-${cls.name}-${method.name}-throws-${exception}-${Date.now()}`,
            name: `test${this.capitalize(method.name)}_Throws${exception}`,
            description: `Exception test for ${method.name} throwing ${exception}`,
            type: TestType.UNIT,
            priority: TestPriority.MEDIUM,
            code,
            inputs: [],
            expectedOutputs: [],
            assertions: []
          });
        }
      }
    }
    
    return tests;
  }

  /**
   * Generate contract tests for interface
   */
  private generateContractTests(iface: any, method: any, context: TestGenerationContext): TestCase[] {
    const tests: TestCase[] = [];
    
    const code = `
@Test
@DisplayName("Should fulfill contract for ${method.name}")
void testContract_${method.name}() {
    // This is an abstract test that implementations must pass
    // Arrange
    ${iface.name} implementation = getImplementation();
${method.parameters.map(p => `    ${p.type} ${p.name} = ${this.javaValue(this.generateTestValue(p.type), p.type)};`).join('\n')}
    
    // Act
    ${method.returnType === 'void' ? '' : `${method.returnType} result = `}implementation.${method.name}(${method.parameters.map(p => p.name).join(', ')});
    
    // Assert contract requirements
    ${this.generateContractAssertions(method)}
}

protected abstract ${iface.name} getImplementation();`;
    
    tests.push({
      id: `test-${iface.name}-contract-${method.name}-${Date.now()}`,
      name: `testContract_${method.name}`,
      description: `Contract test for ${method.name}`,
      type: TestType.CONTRACT,
      priority: TestPriority.HIGH,
      code,
      inputs: method.parameters.map(p => ({
        name: p.name,
        type: p.type,
        value: this.generateTestValue(p.type)
      })),
      expectedOutputs: [],
      assertions: []
    });
    
    return tests;
  }

  /**
   * Generate Java edge case tests
   */
  private generateJavaEdgeCaseTests(cls: any, method: any, context: TestGenerationContext): TestCase[] {
    const tests: TestCase[] = [];
    
    for (const param of method.parameters) {
      const edgeValues = this.getJavaEdgeValues(param.type);
      
      for (const value of edgeValues) {
        const code = `
@Test
@DisplayName("Should handle edge case: ${param.name} = ${value}")
void test${this.capitalize(method.name)}_EdgeCase_${this.sanitizeName(value)}() {
    // Arrange
    ${cls.name} instance = new ${cls.name}();
    ${param.type} ${param.name} = ${this.javaValue(value, param.type)};
    
    // Act & Assert
    assertThatCode(() -> instance.${method.name}(${param.name}))
        .doesNotThrowAnyException();
}`;
        
        tests.push({
          id: `test-${cls.name}-${method.name}-edge-${param.name}-${Date.now()}`,
          name: `test${this.capitalize(method.name)}_EdgeCase_${this.sanitizeName(value)}`,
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
   * Generate Java exception tests
   */
  private generateJavaExceptionTests(cls: any, method: any, context: TestGenerationContext): TestCase[] {
    const tests: TestCase[] = [];
    
    for (const exception of method.throws) {
      const code = `
@Test
@DisplayName("Should throw ${exception} under error conditions")
void test${this.capitalize(method.name)}_Throws${exception}() {
    // Arrange
    ${cls.name} instance = new ${cls.name}();
    // Setup error conditions
    
    // Act & Assert
    assertThatThrownBy(() -> instance.${method.name}(/* error params */))
        .isInstanceOf(${exception}.class);
}`;
      
      tests.push({
        id: `test-${cls.name}-${method.name}-exception-${exception}-${Date.now()}`,
        name: `test${this.capitalize(method.name)}_Throws${exception}`,
        description: `Exception test for ${exception}`,
        type: TestType.UNIT,
        priority: TestPriority.MEDIUM,
        code,
        inputs: [],
        expectedOutputs: [],
        assertions: []
      });
    }
    
    return tests;
  }

  /**
   * Generate parameterized tests
   */
  private generateParameterizedTests(cls: any, method: any, context: TestGenerationContext): TestCase[] {
    const tests: TestCase[] = [];
    
    const code = `
@ParameterizedTest
@MethodSource("provide${this.capitalize(method.name)}TestData")
@DisplayName("Should handle various inputs for ${method.name}")
void test${this.capitalize(method.name)}_Parameterized(${method.parameters.map(p => `${p.type} ${p.name}`).join(', ')}${method.returnType !== 'void' ? `, ${method.returnType} expected` : ''}) {
    // Arrange
    ${cls.name} instance = new ${cls.name}();
    
    // Act
    ${method.returnType === 'void' ? '' : `${method.returnType} result = `}instance.${method.name}(${method.parameters.map(p => p.name).join(', ')});
    
    // Assert
    ${method.returnType === 'void' ? '// Verify behavior' : 'assertThat(result).isEqualTo(expected);'}
}

private static Stream<Arguments> provide${this.capitalize(method.name)}TestData() {
    return Stream.of(
${this.generateTestDataArguments(method)}
    );
}`;
    
    tests.push({
      id: `test-${cls.name}-${method.name}-parameterized-${Date.now()}`,
      name: `test${this.capitalize(method.name)}_Parameterized`,
      description: `Parameterized test for ${method.name}`,
      type: TestType.UNIT,
      priority: TestPriority.MEDIUM,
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
      case 'long':
        return 123456789;
      case 'double':
        return 3.14159;
      case 'float':
        return 2.71828;
      case 'boolean':
        return true;
      case 'string':
        return 'testString';
      case 'char':
        return 'A';
      case 'byte':
        return 127;
      case 'short':
        return 32767;
      default:
        if (type.includes('List')) return [];
        if (type.includes('Map')) return {};
        if (type.includes('Set')) return new Set();
        return null;
    }
  }
  
  private javaValue(value: any, type: string): string {
    if (value === null) return 'null';
    if (typeof value === 'boolean') return String(value);
    if (typeof value === 'number') {
      if (type === 'long' || type === 'Long') return `${value}L`;
      if (type === 'float' || type === 'Float') return `${value}f`;
      if (type === 'double' || type === 'Double') return `${value}d`;
      return String(value);
    }
    if (typeof value === 'string') {
      if (type === 'char' || type === 'Character') return `'${value.charAt(0)}'`;
      return `"${value}"`;
    }
    if (Array.isArray(value)) {
      if (value.length === 0) return 'Collections.emptyList()';
      return `Arrays.asList(${value.map(v => this.javaValue(v, 'Object')).join(', ')})`;
    }
    if (typeof value === 'object') {
      if (Object.keys(value).length === 0) return 'Collections.emptyMap()';
      return 'new HashMap<>()';
    }
    return 'null';
  }
  
  private getJavaEdgeValues(type: string): any[] {
    switch (type.toLowerCase()) {
      case 'int':
      case 'integer':
        return [0, -1, 1, Integer.MIN_VALUE, Integer.MAX_VALUE];
      case 'long':
        return [0, -1, 1, Long.MIN_VALUE, Long.MAX_VALUE];
      case 'double':
        return [0.0, -0.0, Double.MIN_VALUE, Double.MAX_VALUE, Double.NaN];
      case 'float':
        return [0.0, -0.0, Float.MIN_VALUE, Float.MAX_VALUE, Float.NaN];
      case 'string':
        return ['', ' ', null, '\n', '\t', 'x'.repeat(1000)];
      case 'boolean':
        return [true, false];
      default:
        return [null];
    }
  }
  
  private generateJavaAssertions(returnType: string): string {
    switch (returnType.toLowerCase()) {
      case 'int':
      case 'integer':
      case 'long':
      case 'double':
      case 'float':
        return 'assertThat(result).isGreaterThanOrEqualTo(0);';
      case 'string':
        return 'assertThat(result).isNotEmpty();';
      case 'boolean':
        return 'assertThat(result).isNotNull();';
      default:
        if (returnType.includes('List')) return 'assertThat(result).isNotNull().isNotEmpty();';
        if (returnType.includes('Map')) return 'assertThat(result).isNotNull();';
        return 'assertThat(result).isNotNull();';
    }
  }
  
  private generateContractAssertions(method: any): string {
    const assertions = [];
    
    if (method.returnType !== 'void') {
      assertions.push('assertThat(result).isNotNull();');
      
      if (method.annotations.some(a => a.includes('@NotNull'))) {
        assertions.push('// Contract: return value must not be null');
      }
      if (method.annotations.some(a => a.includes('@Positive'))) {
        assertions.push('assertThat(result).isPositive();');
      }
    }
    
    assertions.push('// Contract: method should be idempotent');
    assertions.push('// Contract: method should not throw unexpected exceptions');
    
    return assertions.join('\n    ');
  }
  
  private generateTestDataArguments(method: any): string {
    const testData = [];
    
    // Generate 5 test cases
    for (let i = 0; i < 5; i++) {
      const args = method.parameters.map(p => 
        this.javaValue(this.generateTestValue(p.type), p.type)
      );
      
      if (method.returnType !== 'void') {
        args.push(this.javaValue(this.generateTestValue(method.returnType), method.returnType));
      }
      
      testData.push(`        Arguments.of(${args.join(', ')})`);
    }
    
    return testData.join(',\n');
  }
  
  private generateImports(context: TestGenerationContext): string {
    const framework = context.framework || 'junit5';
    const assertionLib = context.assertionLibrary || 'assertj';
    
    const imports = [];
    
    // Framework imports
    if (framework === 'junit5' as any) {
      imports.push(
        'import org.junit.jupiter.api.Test;',
        'import org.junit.jupiter.api.BeforeAll;',
        'import org.junit.jupiter.api.AfterAll;',
        'import org.junit.jupiter.api.BeforeEach;',
        'import org.junit.jupiter.api.AfterEach;',
        'import org.junit.jupiter.api.DisplayName;',
        'import org.junit.jupiter.params.ParameterizedTest;',
        'import org.junit.jupiter.params.provider.Arguments;',
        'import org.junit.jupiter.params.provider.MethodSource;'
      );
    }
    
    // Assertion library imports
    if (assertionLib === 'assertj' as any) {
      imports.push(
        'import static org.assertj.core.api.Assertions.*;'
      );
    }
    
    // Mockito imports if needed
    if (context.config?.mocks) {
      imports.push(
        'import org.mockito.Mock;',
        'import org.mockito.InjectMocks;',
        'import static org.mockito.Mockito.*;',
        'import org.mockito.junit.jupiter.MockitoExtension;',
        'import org.junit.jupiter.api.extension.ExtendWith;'
      );
    }
    
    imports.push(
      'import java.util.*;',
      'import java.util.stream.Stream;'
    );
    
    return imports.join('\n');
  }
  
  private generateBeforeAll(cls: any, context: TestGenerationContext): string {
    return `
@BeforeAll
static void setUpClass() {
    // Setup class-level resources
    System.out.println("Setting up tests for ${cls.name}");
}`;
  }
  
  private generateAfterAll(cls: any, context: TestGenerationContext): string {
    return `
@AfterAll
static void tearDownClass() {
    // Cleanup class-level resources
    System.out.println("Cleaning up tests for ${cls.name}");
}`;
  }
  
  private generateBeforeEach(cls: any, context: TestGenerationContext): string {
    return `
@BeforeEach
void setUp() {
    // Setup test instance
    // Initialize mocks if needed
}`;
  }
  
  private generateAfterEach(cls: any, context: TestGenerationContext): string {
    return `
@AfterEach
void tearDown() {
    // Cleanup test instance
    // Reset mocks if needed
}`;
  }
}

// Type definitions for Java constants (for edge values)
const Integer = {
  MIN_VALUE: -2147483648,
  MAX_VALUE: 2147483647
};

const Long = {
  MIN_VALUE: -9223372036854775808n,
  MAX_VALUE: 9223372036854775807n
};

const Float = {
  MIN_VALUE: 1.4e-45,
  MAX_VALUE: 3.4028235e38,
  NaN: NaN
};

const Double = {
  MIN_VALUE: 4.9e-324,
  MAX_VALUE: 1.7976931348623157e308,
  NaN: NaN
};
