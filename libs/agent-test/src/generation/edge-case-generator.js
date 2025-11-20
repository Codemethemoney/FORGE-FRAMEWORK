import { TestType, TestPriority } from '../types';
export class EdgeCaseGenerator {
    edgeCaseValues;
    constructor() {
        this.edgeCaseValues = this.initializeEdgeCaseValues();
    }
    initializeEdgeCaseValues() {
        const values = new Map();
        values.set('string', [
            '',
            ' ',
            '  ',
            '\t',
            '\n',
            '\r\n',
            'a',
            'A',
            '0',
            '!',
            'null',
            'undefined',
            'true',
            'false',
            '0',
            '-1',
            '1.5',
            'NaN',
            'Infinity',
            '🔥',
            '你好',
            'a'.repeat(1000),
            '<script>alert(1)</script>',
            '../../../etc/passwd',
            'DROP TABLE users;',
            '${code}',
            '\\',
            '"',
            "'",
            '`',
        ]);
        values.set('number', [
            0,
            -0,
            1,
            -1,
            0.1,
            -0.1,
            0.0000001,
            1000000000,
            Number.MAX_SAFE_INTEGER,
            Number.MIN_SAFE_INTEGER,
            Number.MAX_VALUE,
            Number.MIN_VALUE,
            Number.POSITIVE_INFINITY,
            Number.NEGATIVE_INFINITY,
            Number.NaN,
            Math.PI,
            Math.E,
            1e308,
            -1e308,
            0.1 + 0.2,
            0.3 - 0.2 - 0.1,
        ]);
        values.set('boolean', [
            true,
            false,
        ]);
        values.set('array', [
            [],
            [undefined],
            [null],
            [0],
            [1],
            [1, 2, 3],
            [[1]],
            [[[1]]],
            new Array(1000),
            new Array(1000).fill(0),
            [1, '2', true, null, {}],
            [...Array(100).keys()],
            [1, , 3],
            Object.freeze([1, 2, 3]),
        ]);
        values.set('object', [
            {},
            { a: 1 },
            { a: undefined },
            { a: null },
            { '': 1 },
            { ' ': 1 },
            { 'null': 1 },
            { '0': 1 },
            { [Symbol()]: 1 },
            { __proto__: null },
            Object.create(null),
            Object.freeze({}),
            Object.seal({}),
            new Proxy({}, {}),
            { get a() { throw new Error(); } },
            { a: { b: { c: 1 } } },
            this.createCircularObject(),
            this.createLargeObject(),
        ]);
        values.set('date', [
            new Date(0),
            new Date('1970-01-01'),
            new Date(-1),
            new Date('2038-01-19'),
            new Date('2000-01-01'),
            new Date('2100-12-31'),
            new Date('1900-01-01'),
            new Date('Invalid'),
            new Date(NaN),
            new Date(8640000000000000),
            new Date(-8640000000000000),
            new Date('2024-02-29'),
            new Date('2023-02-29'),
        ]);
        values.set('function', [
            () => { },
            function () { },
            async () => { },
            function* () { },
            () => { throw new Error(); },
            () => undefined,
            () => null,
            () => arguments,
            new Function(),
            Math.max,
        ]);
        values.set('promise', [
            Promise.resolve(),
            Promise.resolve(null),
            Promise.resolve(undefined),
            Promise.resolve(0),
            Promise.resolve(''),
            Promise.reject(new Error()),
            Promise.race([]),
            Promise.all([]),
            new Promise(() => { }),
            Promise.resolve(Promise.resolve(1)),
        ]);
        values.set('regex', [
            /./,
            /^$/,
            /(?:)/,
            /.*/,
            /[]/,
            /\b/,
            /\B/,
            /(?!)/,
            new RegExp(''),
            new RegExp('.*', 'g'),
        ]);
        values.set('buffer', [
            Buffer.alloc(0),
            Buffer.alloc(1),
            Buffer.alloc(1024),
            Buffer.from(''),
            Buffer.from([]),
            Buffer.from([0]),
            Buffer.from([255]),
            Buffer.from('🔥', 'utf8'),
        ]);
        return values;
    }
    createCircularObject() {
        const obj = { a: 1 };
        obj.self = obj;
        return obj;
    }
    createLargeObject() {
        const obj = {};
        for (let i = 0; i < 1000; i++) {
            obj[`prop${i}`] = i;
        }
        return obj;
    }
    async generateForFunction(func) {
        const testCases = [];
        const functionName = func.getName();
        if (!functionName)
            return testCases;
        const parameters = func.getParameters();
        for (const param of parameters) {
            const paramName = param.getName();
            const paramType = param.getType();
            const edgeCases = await this.generateParameterEdgeCases(functionName, paramName, paramType);
            testCases.push(...edgeCases);
        }
        if (parameters.length > 1) {
            const combinationCases = await this.generateCombinationEdgeCases(func);
            testCases.push(...combinationCases);
        }
        return testCases;
    }
    async generateForMethod(method) {
        const testCases = [];
        const methodName = method.getName();
        if (!methodName)
            return testCases;
        const parameters = method.getParameters();
        for (const param of parameters) {
            const paramName = param.getName();
            const paramType = param.getType();
            const edgeCases = await this.generateParameterEdgeCases(methodName, paramName, paramType);
            testCases.push(...edgeCases);
        }
        return testCases;
    }
    async generateParameterEdgeCases(functionName, paramName, paramType) {
        const testCases = [];
        const typeText = paramType.getText();
        const baseType = this.extractBaseType(typeText);
        const edgeValues = this.getEdgeValuesForType(baseType);
        for (const value of edgeValues) {
            const testCase = this.createEdgeCaseTest(functionName, paramName, value, baseType);
            if (testCase) {
                testCases.push(testCase);
            }
        }
        if (!paramType.isNullable()) {
            testCases.push(this.createNullTest(functionName, paramName));
        }
        if (!paramType.isUndefined()) {
            testCases.push(this.createUndefinedTest(functionName, paramName));
        }
        return testCases;
    }
    extractBaseType(typeText) {
        let baseType = typeText.replace(/<.*>/g, '');
        baseType = baseType.replace(/\[\]/g, '');
        if (baseType.includes('|')) {
            baseType = baseType.split('|')[0].trim();
        }
        if (baseType.includes('&')) {
            baseType = baseType.split('&')[0].trim();
        }
        if (baseType.startsWith('Promise')) {
            baseType = 'promise';
        }
        return baseType.toLowerCase();
    }
    getEdgeValuesForType(type) {
        const values = this.edgeCaseValues.get(type);
        if (values) {
            return values;
        }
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
    createEdgeCaseTest(functionName, paramName, value, type) {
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
    createNullTest(functionName, paramName) {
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
    createUndefinedTest(functionName, paramName) {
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
    async generateCombinationEdgeCases(func) {
        const testCases = [];
        const functionName = func.getName();
        if (!functionName)
            return testCases;
        const parameters = func.getParameters();
        if (parameters.length < 2)
            return testCases;
        const combinations = [
            parameters.map(p => ({ name: p.getName(), value: null })),
            parameters.map(p => ({ name: p.getName(), value: undefined })),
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
    createCombinationTest(functionName, combination) {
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
    generateEdgeCaseCode(functionName, paramName, value) {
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
    generateCombinationCode(functionName, combination) {
        const params = combination.map(c => `const ${c.name} = ${this.formatValueForCode(c.value)};`).join('\n      ');
        const args = combination.map(c => c.name).join(', ');
        return `
      // Arrange
      ${params}
      
      // Act & Assert
      expect(() => ${functionName}(${args})).toThrow();
    `;
    }
    formatValue(value) {
        if (value === null)
            return 'null';
        if (value === undefined)
            return 'undefined';
        if (value === '')
            return '""';
        if (typeof value === 'string') {
            if (value.length > 20) {
                return `"${value.substring(0, 20)}..."`;
            }
            return `"${value}"`;
        }
        if (Array.isArray(value)) {
            if (value.length === 0)
                return '[]';
            if (value.length > 3) {
                return `[${value.slice(0, 3).map(v => this.formatValue(v)).join(', ')}, ...]`;
            }
            return `[${value.map(v => this.formatValue(v)).join(', ')}]`;
        }
        if (typeof value === 'object') {
            const keys = Object.keys(value);
            if (keys.length === 0)
                return '{}';
            if (keys.length > 3) {
                return '{...}';
            }
            return '{' + keys.map(k => `${k}: ${this.formatValue(value[k])}`).join(', ') + '}';
        }
        return String(value);
    }
    formatValueForCode(value) {
        if (value === null)
            return 'null';
        if (value === undefined)
            return 'undefined';
        if (value === Number.POSITIVE_INFINITY)
            return 'Number.POSITIVE_INFINITY';
        if (value === Number.NEGATIVE_INFINITY)
            return 'Number.NEGATIVE_INFINITY';
        if (Number.isNaN(value))
            return 'Number.NaN';
        if (typeof value === 'string')
            return JSON.stringify(value);
        if (typeof value === 'number')
            return String(value);
        if (typeof value === 'boolean')
            return String(value);
        if (value instanceof Date)
            return `new Date('${value.toISOString()}')`;
        if (value instanceof RegExp)
            return value.toString();
        if (typeof value === 'function')
            return value.toString();
        if (Buffer.isBuffer(value))
            return `Buffer.from(${JSON.stringify(Array.from(value))})`;
        if (Array.isArray(value))
            return JSON.stringify(value);
        if (typeof value === 'object') {
            try {
                return JSON.stringify(value);
            }
            catch (e) {
                return '{}';
            }
        }
        return String(value);
    }
    getDefaultValue(type) {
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
                return () => { };
            case 'promise':
                return Promise.resolve();
            default:
                return null;
        }
    }
    generateBoundaryTests(functionName, paramName, min, max) {
        const testCases = [];
        const boundaries = [];
        if (min !== undefined) {
            boundaries.push(min - 1, min, min + 1);
        }
        if (max !== undefined) {
            boundaries.push(max - 1, max, max + 1);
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
    generateEquivalencePartitionTests(functionName, paramName, partitions) {
        const testCases = [];
        for (const partition of partitions) {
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
