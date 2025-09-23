/**
 * @fileoverview Mock generation for tests
 * @module @forge/agent-test/generation/mock-generator
 * @version 1.0.0
 */

import { FunctionDeclaration, MethodDeclaration, ClassDeclaration, Type } from 'ts-morph';
import { MockDefinition, MockConfig } from '../types';
import { MockGenerationError } from '../errors';

/**
 * Mock generator for creating test mocks
 */
export class MockGenerator {
  /**
   * Generate mocks for a function
   */
  public async generateForFunction(
    func: FunctionDeclaration,
    config?: MockConfig
  ): Promise<MockDefinition[]> {
    const mocks: MockDefinition[] = [];

    try {
      // Analyze function dependencies
      const dependencies = this.analyzeDependencies(func);

      // Generate mocks for external dependencies
      if (config?.mockExternals) {
        for (const dep of dependencies.external) {
          const mock = this.createExternalMock(dep, config);
          if (mock) mocks.push(mock);
        }
      }

      // Generate mocks for specified modules
      if (config?.mockModules) {
        for (const moduleName of config.mockModules) {
          const mock = this.createModuleMock(moduleName, config);
          if (mock) mocks.push(mock);
        }
      }

      // Generate mocks for database connections
      const dbMocks = this.generateDatabaseMocks(func);
      mocks.push(...dbMocks);

      // Generate mocks for API calls
      const apiMocks = this.generateAPIMocks(func);
      mocks.push(...apiMocks);

      // Generate mocks for file system operations
      const fsMocks = this.generateFileSystemMocks(func);
      mocks.push(...fsMocks);

      return mocks;
    } catch (error) {
      throw new MockGenerationError(
        `Failed to generate mocks: ${error.message}`,
        { function: func.getName(), error }
      );
    }
  }

  /**
   * Generate mocks for a method
   */
  public async generateForMethod(
    method: MethodDeclaration,
    className: string,
    config?: MockConfig
  ): Promise<MockDefinition[]> {
    const mocks: MockDefinition[] = [];

    try {
      // Analyze method dependencies
      const dependencies = this.analyzeMethodDependencies(method);

      // Generate mocks for class properties accessed
      const propertyMocks = this.generatePropertyMocks(method, className);
      mocks.push(...propertyMocks);

      // Generate mocks for other methods called
      const methodMocks = this.generateMethodMocks(method, className, config);
      mocks.push(...methodMocks);

      // Generate mocks for external dependencies
      if (config?.mockExternals) {
        for (const dep of dependencies.external) {
          const mock = this.createExternalMock(dep, config);
          if (mock) mocks.push(mock);
        }
      }

      return mocks;
    } catch (error) {
      throw new MockGenerationError(
        `Failed to generate method mocks: ${error.message}`,
        { method: method.getName(), className, error }
      );
    }
  }

  /**
   * Generate mocks for a class
   */
  public async generateForClass(
    cls: ClassDeclaration,
    config?: MockConfig
  ): Promise<MockDefinition[]> {
    const mocks: MockDefinition[] = [];

    try {
      const className = cls.getName();
      if (!className) return mocks;

      // Generate constructor mocks
      const constructorMocks = this.generateConstructorMocks(cls);
      mocks.push(...constructorMocks);

      // Generate static method mocks
      const staticMocks = this.generateStaticMocks(cls);
      mocks.push(...staticMocks);

      // Generate instance mocks
      const instanceMock = this.createClassInstanceMock(cls, config);
      if (instanceMock) mocks.push(instanceMock);

      return mocks;
    } catch (error) {
      throw new MockGenerationError(
        `Failed to generate class mocks: ${error.message}`,
        { class: cls.getName(), error }
      );
    }
  }

  /**
   * Create a mock for an external dependency
   */
  private createExternalMock(
    dependency: string,
    config?: MockConfig
  ): MockDefinition | null {
    // Check if custom implementation exists
    const customImpl = config?.mockImplementations?.get(dependency);
    if (customImpl) {
      return {
        target: dependency,
        type: 'module',
        implementation: customImpl
      };
    }

    // Generate automatic mock
    return {
      target: dependency,
      type: 'module',
      implementation: this.generateAutoMock(dependency),
      callThrough: false
    };
  }

  /**
   * Create a mock for a module
   */
  private createModuleMock(
    moduleName: string,
    config?: MockConfig
  ): MockDefinition | null {
    // Check if module should be stubbed
    const stub = config?.stubs?.get(moduleName);
    if (stub) {
      return {
        target: moduleName,
        type: 'module',
        returnValue: stub
      };
    }

    // Check if module should be spied on
    if (config?.spyOn?.includes(moduleName)) {
      return {
        target: moduleName,
        type: 'module',
        callThrough: true
      };
    }

    // Default mock
    return {
      target: moduleName,
      type: 'module',
      implementation: this.generateModuleMockImplementation(moduleName)
    };
  }

  /**
   * Generate database mocks
   */
  private generateDatabaseMocks(func: FunctionDeclaration): MockDefinition[] {
    const mocks: MockDefinition[] = [];
    const body = func.getBody()?.getText() || '';

    // Check for database operations
    if (body.includes('query') || body.includes('execute') || body.includes('transaction')) {
      mocks.push({
        target: 'database',
        type: 'object',
        implementation: {
          query: 'jest.fn().mockResolvedValue([])',
          execute: 'jest.fn().mockResolvedValue({ affectedRows: 1 })',
          transaction: 'jest.fn().mockImplementation(callback => callback())',
          connect: 'jest.fn().mockResolvedValue(true)',
          disconnect: 'jest.fn().mockResolvedValue(true)'
        }
      });
    }

    // Check for ORM operations
    if (body.includes('findOne') || body.includes('findMany') || body.includes('create')) {
      mocks.push({
        target: 'model',
        type: 'object',
        implementation: {
          findOne: 'jest.fn().mockResolvedValue(null)',
          findMany: 'jest.fn().mockResolvedValue([])',
          create: 'jest.fn().mockResolvedValue({ id: 1 })',
          update: 'jest.fn().mockResolvedValue({ id: 1 })',
          delete: 'jest.fn().mockResolvedValue({ id: 1 })'
        }
      });
    }

    return mocks;
  }

  /**
   * Generate API mocks
   */
  private generateAPIMocks(func: FunctionDeclaration): MockDefinition[] {
    const mocks: MockDefinition[] = [];
    const body = func.getBody()?.getText() || '';

    // Check for fetch calls
    if (body.includes('fetch')) {
      mocks.push({
        target: 'global.fetch',
        type: 'function',
        implementation: `jest.fn().mockResolvedValue({
          ok: true,
          status: 200,
          json: jest.fn().mockResolvedValue({}),
          text: jest.fn().mockResolvedValue('')
        })`
      });
    }

    // Check for axios calls
    if (body.includes('axios')) {
      mocks.push({
        target: 'axios',
        type: 'module',
        implementation: {
          get: 'jest.fn().mockResolvedValue({ data: {} })',
          post: 'jest.fn().mockResolvedValue({ data: {} })',
          put: 'jest.fn().mockResolvedValue({ data: {} })',
          delete: 'jest.fn().mockResolvedValue({ data: {} })',
          patch: 'jest.fn().mockResolvedValue({ data: {} })'
        }
      });
    }

    // Check for HTTP module calls
    if (body.includes('http.') || body.includes('https.')) {
      mocks.push({
        target: 'http',
        type: 'module',
        implementation: {
          request: 'jest.fn().mockImplementation((options, callback) => callback({ on: jest.fn() }))',
          get: 'jest.fn().mockImplementation((url, callback) => callback({ on: jest.fn() }))'
        }
      });
    }

    return mocks;
  }

  /**
   * Generate file system mocks
   */
  private generateFileSystemMocks(func: FunctionDeclaration): MockDefinition[] {
    const mocks: MockDefinition[] = [];
    const body = func.getBody()?.getText() || '';

    // Check for fs operations
    if (body.includes('fs.') || body.includes('readFile') || body.includes('writeFile')) {
      mocks.push({
        target: 'fs',
        type: 'module',
        implementation: {
          readFile: 'jest.fn().mockImplementation((path, callback) => callback(null, "file content"))',
          writeFile: 'jest.fn().mockImplementation((path, data, callback) => callback(null))',
          readFileSync: 'jest.fn().mockReturnValue("file content")',
          writeFileSync: 'jest.fn()',
          existsSync: 'jest.fn().mockReturnValue(true)',
          mkdirSync: 'jest.fn()',
          readdirSync: 'jest.fn().mockReturnValue([])'
        }
      });
    }

    // Check for path operations
    if (body.includes('path.')) {
      mocks.push({
        target: 'path',
        type: 'module',
        implementation: {
          join: 'jest.fn().mockImplementation((...args) => args.join("/"))',
          resolve: 'jest.fn().mockImplementation((...args) => "/" + args.join("/"))',
          dirname: 'jest.fn().mockReturnValue("/dir")',
          basename: 'jest.fn().mockReturnValue("file.txt")',
          extname: 'jest.fn().mockReturnValue(".txt")'
        }
      });
    }

    return mocks;
  }

  /**
   * Analyze function dependencies
   */
  private analyzeDependencies(func: FunctionDeclaration): { external: string[], internal: string[] } {
    const external: string[] = [];
    const internal: string[] = [];

    // Get import statements
    const sourceFile = func.getSourceFile();
    const imports = sourceFile.getImportDeclarations();

    for (const imp of imports) {
      const moduleSpecifier = imp.getModuleSpecifierValue();
      if (moduleSpecifier.startsWith('.')) {
        internal.push(moduleSpecifier);
      } else {
        external.push(moduleSpecifier);
      }
    }

    return { external, internal };
  }

  /**
   * Analyze method dependencies
   */
  private analyzeMethodDependencies(method: MethodDeclaration): { external: string[], internal: string[] } {
    // Similar to analyzeDependencies but for methods
    return { external: [], internal: [] };
  }

  /**
   * Generate property mocks
   */
  private generatePropertyMocks(method: MethodDeclaration, className: string): MockDefinition[] {
    const mocks: MockDefinition[] = [];
    const body = method.getBody()?.getText() || '';

    // Look for this.property accesses
    const thisPropertyRegex = /this\.(\w+)/g;
    const matches = body.matchAll(thisPropertyRegex);

    for (const match of matches) {
      const propertyName = match[1];
      mocks.push({
        target: `${className}.${propertyName}`,
        type: 'object',
        implementation: 'jest.fn()'
      });
    }

    return mocks;
  }

  /**
   * Generate method mocks
   */
  private generateMethodMocks(
    method: MethodDeclaration,
    className: string,
    config?: MockConfig
  ): MockDefinition[] {
    const mocks: MockDefinition[] = [];
    const body = method.getBody()?.getText() || '';

    // Look for this.method() calls
    const thisMethodRegex = /this\.(\w+)\(/g;
    const matches = body.matchAll(thisMethodRegex);

    for (const match of matches) {
      const methodName = match[1];
      if (methodName !== method.getName()) { // Don't mock the method itself
        mocks.push({
          target: `${className}.${methodName}`,
          type: 'function',
          implementation: 'jest.fn()'
        });
      }
    }

    return mocks;
  }

  /**
   * Generate constructor mocks
   */
  private generateConstructorMocks(cls: ClassDeclaration): MockDefinition[] {
    const mocks: MockDefinition[] = [];
    const constructors = cls.getConstructors();

    for (const constructor of constructors) {
      const params = constructor.getParameters();
      for (const param of params) {
        const paramType = param.getType().getText();
        mocks.push({
          target: `constructor.${param.getName()}`,
          type: 'object',
          implementation: this.generateMockForType(paramType)
        });
      }
    }

    return mocks;
  }

  /**
   * Generate static mocks
   */
  private generateStaticMocks(cls: ClassDeclaration): MockDefinition[] {
    const mocks: MockDefinition[] = [];
    const className = cls.getName();
    if (!className) return mocks;

    const staticMethods = cls.getStaticMethods();
    for (const method of staticMethods) {
      mocks.push({
        target: `${className}.${method.getName()}`,
        type: 'function',
        implementation: 'jest.fn()'
      });
    }

    const staticProperties = cls.getStaticProperties();
    for (const property of staticProperties) {
      mocks.push({
        target: `${className}.${property.getName()}`,
        type: 'object',
        implementation: this.generateMockForType(property.getType().getText())
      });
    }

    return mocks;
  }

  /**
   * Create class instance mock
   */
  private createClassInstanceMock(
    cls: ClassDeclaration,
    config?: MockConfig
  ): MockDefinition | null {
    const className = cls.getName();
    if (!className) return null;

    const methods: Record<string, string> = {};
    const instanceMethods = cls.getInstanceMethods();

    for (const method of instanceMethods) {
      methods[method.getName()] = 'jest.fn()';
    }

    return {
      target: className,
      type: 'class',
      implementation: `jest.fn().mockImplementation(() => (${JSON.stringify(methods)}))`
    };
  }

  /**
   * Generate auto mock for a dependency
   */
  private generateAutoMock(dependency: string): string {
    // Generate a generic mock based on common patterns
    if (dependency.includes('logger') || dependency.includes('log')) {
      return `{
        debug: jest.fn(),
        info: jest.fn(),
        warn: jest.fn(),
        error: jest.fn()
      }`;
    }

    if (dependency.includes('config')) {
      return `{
        get: jest.fn().mockReturnValue('test-value'),
        set: jest.fn(),
        has: jest.fn().mockReturnValue(true)
      }`;
    }

    if (dependency.includes('cache')) {
      return `{
        get: jest.fn().mockResolvedValue(null),
        set: jest.fn().mockResolvedValue(true),
        delete: jest.fn().mockResolvedValue(true),
        clear: jest.fn().mockResolvedValue(true)
      }`;
    }

    // Default mock
    return 'jest.fn()';
  }

  /**
   * Generate module mock implementation
   */
  private generateModuleMockImplementation(moduleName: string): string {
    // Generate mock based on module name patterns
    if (moduleName.includes('express')) {
      return `{
        Router: jest.fn().mockReturnValue({
          get: jest.fn(),
          post: jest.fn(),
          put: jest.fn(),
          delete: jest.fn()
        })
      }`;
    }

    if (moduleName.includes('redis')) {
      return `{
        createClient: jest.fn().mockReturnValue({
          connect: jest.fn(),
          disconnect: jest.fn(),
          get: jest.fn(),
          set: jest.fn()
        })
      }`;
    }

    // Default module mock
    return `{
      default: jest.fn(),
      __esModule: true
    }`;
  }

  /**
   * Generate mock for a specific type
   */
  private generateMockForType(type: string): string {
    const baseType = type.replace(/<.*>/, '');

    switch (baseType.toLowerCase()) {
      case 'string':
        return '"mock-string"';
      case 'number':
        return '0';
      case 'boolean':
        return 'false';
      case 'date':
        return 'new Date("2024-01-01")';
      case 'array':
        return '[]';
      case 'object':
      case 'record':
        return '{}';
      case 'promise':
        return 'Promise.resolve()';
      case 'function':
        return 'jest.fn()';
      default:
        return 'jest.fn()';
    }
  }

  /**
   * Validate mock definition
   */
  public validateMock(mock: MockDefinition): boolean {
    if (!mock.target) return false;
    if (!mock.type) return false;
    
    // Must have either implementation, returnValue, or throwError
    if (!mock.implementation && mock.returnValue === undefined && !mock.throwError && !mock.callThrough) {
      return false;
    }

    return true;
  }

  /**
   * Merge mock configurations
   */
  public mergeMockConfigs(base: MockConfig, override: MockConfig): MockConfig {
    return {
      autoMock: override.autoMock ?? base.autoMock,
      mockExternals: override.mockExternals ?? base.mockExternals,
      mockModules: [...(base.mockModules || []), ...(override.mockModules || [])],
      mockImplementations: new Map([
        ...(base.mockImplementations || new Map()),
        ...(override.mockImplementations || new Map())
      ]),
      spyOn: [...(base.spyOn || []), ...(override.spyOn || [])],
      stubs: new Map([
        ...(base.stubs || new Map()),
        ...(override.stubs || new Map())
      ])
    };
  }
}
