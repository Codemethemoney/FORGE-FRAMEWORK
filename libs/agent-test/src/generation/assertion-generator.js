import { AssertionLibrary } from '../types';
import { AssertionGenerationError } from '../errors';
export class AssertionGenerator {
    async generate(functionName, inputs, outputs, assertionLibrary) {
        const assertions = [];
        try {
            for (const output of outputs) {
                const outputAssertions = this.generateOutputAssertions(output, assertionLibrary);
                assertions.push(...outputAssertions);
            }
            const typeAssertions = this.generateTypeAssertions(outputs, assertionLibrary);
            assertions.push(...typeAssertions);
            const propertyAssertions = this.generatePropertyAssertions(outputs, assertionLibrary);
            assertions.push(...propertyAssertions);
            const arrayAssertions = this.generateArrayAssertions(outputs, assertionLibrary);
            assertions.push(...arrayAssertions);
            const promiseAssertions = this.generatePromiseAssertions(outputs, assertionLibrary);
            assertions.push(...promiseAssertions);
            const errorAssertions = this.generateErrorAssertions(functionName, inputs, assertionLibrary);
            assertions.push(...errorAssertions);
            return assertions;
        }
        catch (error) {
            throw new AssertionGenerationError(`Failed to generate assertions: ${error.message}`, { functionName, error });
        }
    }
    generateOutputAssertions(output, assertionLibrary) {
        const assertions = [];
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
    generateExpectAssertion(output, comparison) {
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
    generateChaiAssertion(output, comparison) {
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
    generateAssertAssertion(output, comparison) {
        let assertionType = 'strictEqual';
        switch (comparison) {
            case 'equals':
                assertionType = output.type === 'object' ? 'deepStrictEqual' : 'strictEqual';
                break;
            case 'contains':
                assertionType = 'ok';
                break;
            case 'matches':
                assertionType = 'match';
                break;
            case 'greater':
                assertionType = 'ok';
                break;
            case 'less':
                assertionType = 'ok';
                break;
            case 'between':
                assertionType = 'ok';
                break;
        }
        return {
            type: assertionType,
            actual: 'result',
            expected: JSON.stringify(output.value),
            message: output.description
        };
    }
    generateShouldAssertion(output, comparison) {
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
    generateTypeAssertions(outputs, assertionLibrary) {
        const assertions = [];
        for (const output of outputs) {
            const typeAssertion = this.createTypeAssertion(output.type, assertionLibrary);
            if (typeAssertion) {
                assertions.push(typeAssertion);
            }
        }
        return assertions;
    }
    createTypeAssertion(type, assertionLibrary) {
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
    generatePropertyAssertions(outputs, assertionLibrary) {
        const assertions = [];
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
    createPropertyAssertion(property, value, assertionLibrary) {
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
    generateArrayAssertions(outputs, assertionLibrary) {
        const assertions = [];
        for (const output of outputs) {
            if (output.type === 'array' || Array.isArray(output.value)) {
                const arrayAssertions = this.createArrayAssertions(output.value, assertionLibrary);
                assertions.push(...arrayAssertions);
            }
        }
        return assertions;
    }
    createArrayAssertions(value, assertionLibrary) {
        const assertions = [];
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
    generatePromiseAssertions(outputs, assertionLibrary) {
        const assertions = [];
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
    createPromiseAssertion(output, assertionLibrary) {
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
    generateErrorAssertions(functionName, inputs, assertionLibrary) {
        const assertions = [];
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
    createErrorAssertion(functionName, input, assertionLibrary) {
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
    generateSnapshotAssertions(outputs, assertionLibrary) {
        const assertions = [];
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
    generatePerformanceAssertions(maxDuration, assertionLibrary) {
        const assertions = [];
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
    generateCustomAssertion(actual, expected, comparison, assertionLibrary) {
        return {
            type: comparison,
            actual,
            expected,
            message: `Custom assertion: ${actual} ${comparison} ${expected}`
        };
    }
    validateAssertion(assertion) {
        if (!assertion.type)
            return false;
        if (!assertion.actual)
            return false;
        if (assertion.expected === undefined)
            return false;
        return true;
    }
    formatAssertion(assertion, assertionLibrary) {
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
    formatExpectAssertion(assertion) {
        const negation = assertion.negated ? '.not' : '';
        if (assertion.type.includes('.')) {
            return `expect(${assertion.actual})${negation}.${assertion.type}(${assertion.expected})`;
        }
        return `expect(${assertion.actual})${negation}.${assertion.type}(${assertion.expected})`;
    }
    formatChaiAssertion(assertion) {
        const negation = assertion.negated ? '.not' : '';
        return `expect(${assertion.actual})${negation}.${assertion.type}(${assertion.expected})`;
    }
    formatAssertAssertion(assertion) {
        if (assertion.negated) {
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
    formatShouldAssertion(assertion) {
        const negation = assertion.negated ? '.not' : '';
        return `${assertion.actual}.should${negation}.${assertion.type}(${assertion.expected})`;
    }
}
