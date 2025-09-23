/**
 * @fileoverview Test template engine for generating test code
 * @module @forge/agent-test/templates/template-engine
 * @version 1.0.0
 */

import * as Handlebars from 'handlebars';
import { 
  TestTemplate, 
  TestFramework, 
  TestType, 
  TemplateVariable,
  TestCase,
  TestSuite,
  AssertionLibrary
} from '../types';
import { TemplateError } from '../errors';
import { defaultTemplates } from './default-templates';

/**
 * Test template engine for generating test code
 */
export class TestTemplateEngine {
  private readonly handlebars: typeof Handlebars;
  private readonly templates: Map<string, TestTemplate>;
  private readonly compiledTemplates: Map<string, HandlebarsTemplateDelegate>;

  constructor() {
    this.handlebars = Handlebars.create();
    this.templates = new Map();
    this.compiledTemplates = new Map();
    this.initializeHelpers();
    this.loadDefaultTemplates();
  }

  /**
   * Initialize Handlebars helpers
   */
  private initializeHelpers(): void {
    // Helper for conditional rendering
    this.handlebars.registerHelper('if-eq', function(a: any, b: any, options: any) {
      return a === b ? options.fn(this) : options.inverse(this);
    });

    // Helper for string manipulation
    this.handlebars.registerHelper('capitalize', (str: string) => {
      return str ? str.charAt(0).toUpperCase() + str.slice(1) : '';
    });

    // Helper for camelCase conversion
    this.handlebars.registerHelper('camelCase', (str: string) => {
      return str.replace(/[-_\s]+(.)?/g, (_, c) => c ? c.toUpperCase() : '');
    });

    // Helper for snake_case conversion
    this.handlebars.registerHelper('snakeCase', (str: string) => {
      return str.replace(/([A-Z])/g, '_$1').toLowerCase().replace(/^_/, '');
    });

    // Helper for JSON stringification
    this.handlebars.registerHelper('json', (obj: any) => {
      return JSON.stringify(obj, null, 2);
    });

    // Helper for joining arrays
    this.handlebars.registerHelper('join', (array: any[], separator: string) => {
      return array ? array.join(separator || ', ') : '';
    });

    // Helper for array length
    this.handlebars.registerHelper('length', (array: any[]) => {
      return array ? array.length : 0;
    });

    // Helper for assertion formatting
    this.handlebars.registerHelper('assertion', (type: string, actual: string, expected: string) => {
      return this.formatAssertion(type, actual, expected);
    });

    // Helper for mock formatting
    this.handlebars.registerHelper('mock', (target: string, type: string) => {
      return this.formatMock(target, type);
    });

    // Helper for test framework specific code
    this.handlebars.registerHelper('framework', (framework: TestFramework, options: any) => {
      const currentFramework = options.data.root.framework;
      return framework === currentFramework ? options.fn(this) : '';
    });
  }

  /**
   * Load default templates
   */
  private loadDefaultTemplates(): void {
    for (const template of defaultTemplates) {
      this.registerTemplate(template);
    }
  }

  /**
   * Register a template
   */
  public registerTemplate(template: TestTemplate): void {
    try {
      // Validate template
      this.validateTemplate(template);
      
      // Store template
      this.templates.set(template.id, template);
      
      // Compile template
      const compiled = this.handlebars.compile(template.template);
      this.compiledTemplates.set(template.id, compiled);
    } catch (error) {
      throw new TemplateError(
        `Failed to register template: ${error.message}`,
        { template: template.id, error }
      );
    }
  }

  /**
   * Validate template
   */
  private validateTemplate(template: TestTemplate): void {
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

  /**
   * Generate test code from template
   */
  public generateFromTemplate(
    templateId: string,
    context: Record<string, any>
  ): string {
    try {
      const compiled = this.compiledTemplates.get(templateId);
      if (!compiled) {
        throw new TemplateError(`Template not found: ${templateId}`);
      }

      // Add default context values
      const fullContext = {
        ...this.getDefaultContext(),
        ...context
      };

      // Generate code
      const code = compiled(fullContext);
      
      // Post-process code
      return this.postProcessCode(code);
    } catch (error) {
      throw new TemplateError(
        `Failed to generate from template: ${error.message}`,
        { templateId, error }
      );
    }
  }

  /**
   * Generate test suite from template
   */
  public generateSuite(
    suite: TestSuite,
    framework: TestFramework,
    assertionLib: AssertionLibrary
  ): string {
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

  /**
   * Get template ID for framework
   */
  private getTemplateIdForFramework(framework: TestFramework, testType: TestType): string {
    return `${framework}-${testType}-suite`;
  }

  /**
   * Generate imports for test file
   */
  private generateImports(framework: TestFramework, assertionLib: AssertionLibrary): string[] {
    const imports: string[] = [];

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
        } else if (assertionLib === AssertionLibrary.NODE_ASSERT) {
          imports.push("const assert = require('assert');");
        }
        break;
    }

    return imports;
  }

  /**
   * Format test case for template
   */
  private formatTestCase(
    testCase: TestCase,
    framework: TestFramework,
    assertionLib: AssertionLibrary
  ): Record<string, any> {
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

  /**
   * Format assertion for template
   */
  private formatAssertion(type: string, actual: string, expected: string): string {
    return `expect(${actual}).${type}(${expected})`;
  }

  /**
   * Format mock for template
   */
  private formatMock(target: string, type: string): string {
    return `mock('${target}', '${type}')`;
  }

  /**
   * Get default context values
   */
  private getDefaultContext(): Record<string, any> {
    return {
      timestamp: new Date().toISOString(),
      version: '1.0.0',
      generated: true
    };
  }

  /**
   * Post-process generated code
   */
  private postProcessCode(code: string): string {
    // Remove extra blank lines
    code = code.replace(/\n{3,}/g, '\n\n');
    
    // Ensure consistent indentation
    code = this.fixIndentation(code);
    
    // Add file header if missing
    if (!code.startsWith('/**')) {
      code = this.addFileHeader() + '\n\n' + code;
    }
    
    return code;
  }

  /**
   * Fix code indentation
   */
  private fixIndentation(code: string): string {
    const lines = code.split('\n');
    const processedLines: string[] = [];
    let indentLevel = 0;

    for (const line of lines) {
      const trimmed = line.trim();
      
      // Decrease indent for closing braces
      if (trimmed.startsWith('}') || trimmed.startsWith(']') || trimmed.startsWith(')')) {
        indentLevel = Math.max(0, indentLevel - 1);
      }
      
      // Add indented line
      if (trimmed.length > 0) {
        processedLines.push('  '.repeat(indentLevel) + trimmed);
      } else {
        processedLines.push('');
      }
      
      // Increase indent for opening braces
      if (trimmed.endsWith('{') || trimmed.endsWith('[') || trimmed.endsWith('(')) {
        indentLevel++;
      }
    }

    return processedLines.join('\n');
  }

  /**
   * Add file header
   */
  private addFileHeader(): string {
    return `/**
 * @fileoverview Auto-generated test file
 * @generated ${new Date().toISOString()}
 * @version 1.0.0
 */`;
  }

  /**
   * Get all registered templates
   */
  public getTemplates(): TestTemplate[] {
    return Array.from(this.templates.values());
  }

  /**
   * Get template by ID
   */
  public getTemplate(id: string): TestTemplate | undefined {
    return this.templates.get(id);
  }

  /**
   * Remove template
   */
  public removeTemplate(id: string): boolean {
    this.compiledTemplates.delete(id);
    return this.templates.delete(id);
  }

  /**
   * Clear all templates
   */
  public clearTemplates(): void {
    this.templates.clear();
    this.compiledTemplates.clear();
  }

  /**
   * Create template from test case
   */
  public createTemplateFromTestCase(testCase: TestCase): TestTemplate {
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

  /**
   * Extract variables from test case
   */
  private extractVariables(testCase: TestCase): TemplateVariable[] {
    const variables: TemplateVariable[] = [];

    // Extract from inputs
    for (const input of testCase.inputs) {
      variables.push({
        name: input.name,
        type: input.type,
        description: input.description || '',
        defaultValue: input.value,
        required: true
      });
    }

    // Extract from outputs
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

  /**
   * Generate template from test case
   */
  private generateTemplateFromTestCase(testCase: TestCase): string {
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

  /**
   * Validate template variables
   */
  public validateTemplateVariables(
    template: TestTemplate,
    context: Record<string, any>
  ): string[] {
    const errors: string[] = [];

    for (const variable of template.variables) {
      if (variable.required && !(variable.name in context)) {
        errors.push(`Required variable '${variable.name}' is missing`);
      }

      if (variable.name in context) {
        const value = context[variable.name];
        
        // Type validation
        if (variable.type && typeof value !== variable.type) {
          errors.push(`Variable '${variable.name}' should be of type '${variable.type}'`);
        }

        // Pattern validation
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

  /**
   * Merge template variables with defaults
   */
  public mergeWithDefaults(
    template: TestTemplate,
    context: Record<string, any>
  ): Record<string, any> {
    const merged = { ...context };

    for (const variable of template.variables) {
      if (!(variable.name in merged) && variable.defaultValue !== undefined) {
        merged[variable.name] = variable.defaultValue;
      }
    }

    return merged;
  }
}
