import { MockGenerationError } from '../errors';
export class MockGenerator {
    async generateForFunction(func, config) {
        const mocks = [];
        try {
            const dependencies = this.analyzeDependencies(func);
            if (config?.mockExternals) {
                for (const dep of dependencies.external) {
                    const mock = this.createExternalMock(dep, config);
                    if (mock)
                        mocks.push(mock);
                }
            }
            if (config?.mockModules) {
                for (const moduleName of config.mockModules) {
                    const mock = this.createModuleMock(moduleName, config);
                    if (mock)
                        mocks.push(mock);
                }
            }
            const dbMocks = this.generateDatabaseMocks(func);
            mocks.push(...dbMocks);
            const apiMocks = this.generateAPIMocks(func);
            mocks.push(...apiMocks);
            const fsMocks = this.generateFileSystemMocks(func);
            mocks.push(...fsMocks);
            return mocks;
        }
        catch (error) {
            throw new MockGenerationError(`Failed to generate mocks: ${error.message}`, { function: func.getName(), error });
        }
    }
    async generateForMethod(method, className, config) {
        const mocks = [];
        try {
            const dependencies = this.analyzeMethodDependencies(method);
            const propertyMocks = this.generatePropertyMocks(method, className);
            mocks.push(...propertyMocks);
            const methodMocks = this.generateMethodMocks(method, className, config);
            mocks.push(...methodMocks);
            if (config?.mockExternals) {
                for (const dep of dependencies.external) {
                    const mock = this.createExternalMock(dep, config);
                    if (mock)
                        mocks.push(mock);
                }
            }
            return mocks;
        }
        catch (error) {
            throw new MockGenerationError(`Failed to generate method mocks: ${error.message}`, { method: method.getName(), className, error });
        }
    }
    async generateForClass(cls, config) {
        const mocks = [];
        try {
            const className = cls.getName();
            if (!className)
                return mocks;
            const constructorMocks = this.generateConstructorMocks(cls);
            mocks.push(...constructorMocks);
            const staticMocks = this.generateStaticMocks(cls);
            mocks.push(...staticMocks);
            const instanceMock = this.createClassInstanceMock(cls, config);
            if (instanceMock)
                mocks.push(instanceMock);
            return mocks;
        }
        catch (error) {
            throw new MockGenerationError(`Failed to generate class mocks: ${error.message}`, { class: cls.getName(), error });
        }
    }
    createExternalMock(dependency, config) {
        const customImpl = config?.mockImplementations?.get(dependency);
        if (customImpl) {
            return {
                target: dependency,
                type: 'module',
                implementation: customImpl
            };
        }
        return {
            target: dependency,
            type: 'module',
            implementation: this.generateAutoMock(dependency),
            callThrough: false
        };
    }
    createModuleMock(moduleName, config) {
        const stub = config?.stubs?.get(moduleName);
        if (stub) {
            return {
                target: moduleName,
                type: 'module',
                returnValue: stub
            };
        }
        if (config?.spyOn?.includes(moduleName)) {
            return {
                target: moduleName,
                type: 'module',
                callThrough: true
            };
        }
        return {
            target: moduleName,
            type: 'module',
            implementation: this.generateModuleMockImplementation(moduleName)
        };
    }
    generateDatabaseMocks(func) {
        const mocks = [];
        const body = func.getBody()?.getText() || '';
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
    generateAPIMocks(func) {
        const mocks = [];
        const body = func.getBody()?.getText() || '';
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
    generateFileSystemMocks(func) {
        const mocks = [];
        const body = func.getBody()?.getText() || '';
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
    analyzeDependencies(func) {
        const external = [];
        const internal = [];
        const sourceFile = func.getSourceFile();
        const imports = sourceFile.getImportDeclarations();
        for (const imp of imports) {
            const moduleSpecifier = imp.getModuleSpecifierValue();
            if (moduleSpecifier.startsWith('.')) {
                internal.push(moduleSpecifier);
            }
            else {
                external.push(moduleSpecifier);
            }
        }
        return { external, internal };
    }
    analyzeMethodDependencies(method) {
        return { external: [], internal: [] };
    }
    generatePropertyMocks(method, className) {
        const mocks = [];
        const body = method.getBody()?.getText() || '';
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
    generateMethodMocks(method, className, config) {
        const mocks = [];
        const body = method.getBody()?.getText() || '';
        const thisMethodRegex = /this\.(\w+)\(/g;
        const matches = body.matchAll(thisMethodRegex);
        for (const match of matches) {
            const methodName = match[1];
            if (methodName !== method.getName()) {
                mocks.push({
                    target: `${className}.${methodName}`,
                    type: 'function',
                    implementation: 'jest.fn()'
                });
            }
        }
        return mocks;
    }
    generateConstructorMocks(cls) {
        const mocks = [];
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
    generateStaticMocks(cls) {
        const mocks = [];
        const className = cls.getName();
        if (!className)
            return mocks;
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
    createClassInstanceMock(cls, config) {
        const className = cls.getName();
        if (!className)
            return null;
        const methods = {};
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
    generateAutoMock(dependency) {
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
        return 'jest.fn()';
    }
    generateModuleMockImplementation(moduleName) {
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
        return `{
      default: jest.fn(),
      __esModule: true
    }`;
    }
    generateMockForType(type) {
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
    validateMock(mock) {
        if (!mock.target)
            return false;
        if (!mock.type)
            return false;
        if (!mock.implementation && mock.returnValue === undefined && !mock.throwError && !mock.callThrough) {
            return false;
        }
        return true;
    }
    mergeMockConfigs(base, override) {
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
