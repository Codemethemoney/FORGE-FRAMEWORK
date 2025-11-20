import * as Handlebars from 'handlebars';
import { TestFramework, TestType, AssertionLibrary } from '../types';
import { TemplateError } from '../errors';
import { defaultTemplates } from './default-templates';
export class TestTemplateEngine {
    handlebars;
    templates;
    compiledTemplates;
    constructor() {
        this.handlebars = Handlebars.create();
        this.templates = new Map();
        this.compiledTemplates = new Map();
        this.initializeHelpers();
        this.loadDefaultTemplates();
    }
    initializeHelpers() {
        this.handlebars.registerHelper('if-eq', function (a, b, options) {
            return a === b ? options.fn(this) : options.inverse(this);
        });
        this.handlebars.registerHelper('capitalize', (str) => {
            return str ? str.charAt(0).toUpperCase() + str.slice(1) : '';
        });
        this.handlebars.registerHelper('camelCase', (str) => {
            return str.replace(/[-_\s]+(.)?/g, (_, c) => c ? c.toUpperCase() : '');
        });
        this.handlebars.registerHelper('snakeCase', (str) => {
            return str.replace(/([A-Z])/g, '_$1').toLowerCase().replace(/^_/, '');
        });
        this.handlebars.registerHelper('json', (obj) => {
            return JSON.stringify(obj, null, 2);
        });
        this.handlebars.registerHelper('join', (array, separator) => {
            return array ? array.join(separator || ', ') : '';
        });
        this.handlebars.registerHelper('length', (array) => {
            return array ? array.length : 0;
        });
        this.handlebars.registerHelper('assertion', (type, actual, expected) => {
            return this.formatAssertion(type, actual, expected);
        });
        this.handlebars.registerHelper('mock', (target, type) => {
            return this.formatMock(target, type);
        });
        this.handlebars.registerHelper('framework', (framework, options) => {
            const currentFramework = options.data.root.framework;
            return framework === currentFramework ? options.fn(this) : '';
        });
    }
    loadDefaultTemplates() {
        for (const template of defaultTemplates) {
            this.registerTemplate(template);
        }
    }
    registerTemplate(template) {
        try {
            this.validateTemplate(template);
            this.templates.set(template.id, template);
            const compiled = this.handlebars.compile(template.template);
            this.compiledTemplates.set(template.id, compiled);
        }
        catch (error) {
            throw new TemplateError(`Failed to register template: ${error.message}`, { template: template.id, error });
        }
    }
    validateTemplate(template) {
        if (!template.id) {
            throw new TemplateError('Template ID is required');
        }
        if (!template.name) {
            throw new TemplateError('Template name is required');
        }
        if (!template.template) {
            throw new TemplateError('Template content is required');
        }
        if (!template.testType) {
            throw new TemplateError('Test type is required');
        }
    }
    generateFromTemplate(templateId, context) {
        try {
            const compiled = this.compiledTemplates.get(templateId);
            if (!compiled) {
                throw new TemplateError(`Template not found: ${templateId}`);
            }
            const fullContext = {
                ...this.getDefaultContext(),
                ...context
            };
            const code = compiled(fullContext);
            return this.postProcessCode(code);
        }
        catch (error) {
            throw new TemplateError(`Failed to generate from template: ${error.message}`, { templateId, error });
        }
    }
    generateSuite(suite, framework, assertionLib) {
        const templateId = this.getTemplateIdForFramework(framework, TestType.UNIT);
        const template = this.templates.get(templateId);
        if (!template) {
            throw new TemplateError(`No template found for framework: ${framework}`);
        }
        const context = {
            suite,
            framework,
            assertionLib,
            imports: this.generateImports(framework, assertionLib),
            setup: suite.beforeAll,
            teardown: suite.afterAll,
            beforeEach: suite.beforeEach,
            afterEach: suite.afterEach,
            tests: suite.testCases.map(test => this.formatTestCase(test, framework, assertionLib))
        };
        return this.generateFromTemplate(templateId, context);
    }
    getTemplateIdForFramework(framework, testType) {
        return `${framework}-${testType}-suite`;
    }
    generateImports(framework, assertionLib) {
        const imports = [];
        switch (framework) {
            case TestFramework.VITEST:
                imports.push("import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach, vi } from 'vitest';");
                break;
            case TestFramework.JEST:
                imports.push("import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach, jest } from '@jest/globals';");
                break;
            case TestFramework.MOCHA:
                imports.push("const { describe, it, before, after, beforeEach, afterEach } = require('mocha');");
                if (assertionLib === AssertionLibrary.CHAI) {
                    imports.push("const { expect } = require('chai');");
                }
                else if (assertionLib === AssertionLibrary.NODE_ASSERT) {
                    imports.push("const assert = require('assert');");
                }
                break;
        }
        return imports;
    }
    formatTestCase(testCase, framework, assertionLib) {
        return {
            id: testCase.id,
            name: testCase.name,
            description: testCase.description,
            code: testCase.code,
            skip: testCase.skipCondition,
            timeout: testCase.timeout,
            tags: testCase.tags,
            setup: testCase.setup,
            teardown: testCase.teardown,
            assertions: testCase.assertions?.map(a => this.formatAssertion(a.type, a.actual, a.expected)),
            mocks: testCase.mocks?.map(m => this.formatMock(m.target, m.type))
        };
    }
    formatAssertion(type, actual, expected) {
        return `expect(${actual}).${type}(${expected})`;
    }
    formatMock(target, type) {
        return `mock('${target}', '${type}')`;
    }
    getDefaultContext() {
        return {
            timestamp: new Date().toISOString(),
            version: '1.0.0',
            generated: true
        };
    }
    postProcessCode(code) {
        code = code.replace(/\n{3,}/g, '\n\n');
        code = this.fixIndentation(code);
        if (!code.startsWith('/**')) {
            code = this.addFileHeader() + '\n\n' + code;
        }
        return code;
    }
    fixIndentation(code) {
        const lines = code.split('\n');
        const processedLines = [];
        let indentLevel = 0;
        for (const line of lines) {
            const trimmed = line.trim();
            if (trimmed.startsWith('}') || trimmed.startsWith(']') || trimmed.startsWith(')')) {
                indentLevel = Math.max(0, indentLevel - 1);
            }
            if (trimmed.length > 0) {
                processedLines.push('  '.repeat(indentLevel) + trimmed);
            }
            else {
                processedLines.push('');
            }
            if (trimmed.endsWith('{') || trimmed.endsWith('[') || trimmed.endsWith('(')) {
                indentLevel++;
            }
        }
        return processedLines.join('\n');
    }
    addFileHeader() {
        return `/**
 * @fileoverview Auto-generated test file
 * @generated ${new Date().toISOString()}
 * @version 1.0.0
 */`;
    }
    getTemplates() {
        return Array.from(this.templates.values());
    }
    getTemplate(id) {
        return this.templates.get(id);
    }
    removeTemplate(id) {
        this.compiledTemplates.delete(id);
        return this.templates.delete(id);
    }
    clearTemplates() {
        this.templates.clear();
        this.compiledTemplates.clear();
    }
    createTemplateFromTestCase(testCase) {
        const variables = this.extractVariables(testCase);
        return {
            id: `template-${testCase.id}`,
            name: `Template for ${testCase.name}`,
            description: `Auto-generated template from test case`,
            testType: testCase.type,
            template: this.generateTemplateFromTestCase(testCase),
            variables
        };
    }
    extractVariables(testCase) {
        const variables = [];
        for (const input of testCase.inputs) {
            variables.push({
                name: input.name,
                type: input.type,
                description: input.description || '',
                defaultValue: input.value,
                required: true
            });
        }
        for (const output of testCase.expectedOutputs) {
            variables.push({
                name: `expected_${output.name}`,
                type: output.type,
                description: output.description || '',
                defaultValue: output.value,
                required: false
            });
        }
        return variables;
    }
    generateTemplateFromTestCase(testCase) {
        const template = `
describe('{{suiteName}}', () => {
  {{#if setup}}
  beforeAll(async () => {
    {{{setup}}}
  });
  {{/if}}

  {{#if teardown}}
  afterAll(async () => {
    {{{teardown}}}
  });
  {{/if}}

  it('{{testName}}', async () => {
    {{#if timeout}}
    jest.setTimeout({{timeout}});
    {{/if}}

    {{#each mocks}}
    {{mock this.target this.type}}
    {{/each}}

    // Arrange
    {{#each inputs}}
    const {{this.name}} = {{{json this.value}}};
    {{/each}}

    // Act
    const result = await {{functionName}}({{join inputNames ', '}});

    // Assert
    {{#each assertions}}
    {{assertion this.type this.actual this.expected}}
    {{/each}}
  });
});
    `;
        return template;
    }
    validateTemplateVariables(template, context) {
        const errors = [];
        for (const variable of template.variables) {
            if (variable.required && !(variable.name in context)) {
                errors.push(`Required variable '${variable.name}' is missing`);
            }
            if (variable.name in context) {
                const value = context[variable.name];
                if (variable.type && typeof value !== variable.type) {
                    errors.push(`Variable '${variable.name}' should be of type '${variable.type}'`);
                }
                if (variable.pattern && typeof value === 'string') {
                    const regex = new RegExp(variable.pattern);
                    if (!regex.test(value)) {
                        errors.push(`Variable '${variable.name}' does not match pattern '${variable.pattern}'`);
                    }
                }
            }
        }
        return errors;
    }
    mergeWithDefaults(template, context) {
        const merged = { ...context };
        for (const variable of template.variables) {
            if (!(variable.name in merged) && variable.defaultValue !== undefined) {
                merged[variable.name] = variable.defaultValue;
            }
        }
        return merged;
    }
}
