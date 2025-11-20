import { TestType } from '../types';
export const defaultTemplates = [
    {
        id: 'vitest-unit-suite',
        name: 'Vitest Unit Test Suite',
        description: 'Template for Vitest unit test suite',
        testType: TestType.UNIT,
        template: `/**
 * @fileoverview {{description}}
 * @generated {{timestamp}}
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach, vi } from 'vitest';
{{#each imports}}
{{{this}}}
{{/each}}

describe('{{suite.name}}', () => {
  {{#if suite.beforeAll}}
  beforeAll(async () => {
    {{{suite.beforeAll}}}
  });
  {{/if}}

  {{#if suite.afterAll}}
  afterAll(async () => {
    {{{suite.afterAll}}}
  });
  {{/if}}

  {{#if suite.beforeEach}}
  beforeEach(async () => {
    {{{suite.beforeEach}}}
  });
  {{/if}}

  {{#if suite.afterEach}}
  afterEach(async () => {
    {{{suite.afterEach}}}
  });
  {{/if}}

  {{#each suite.testCases}}
  {{#if this.skip}}
  it.skip('{{this.name}}', async () => {
  {{else}}
  it('{{this.name}}', async () => {
  {{/if}}
    {{#if this.timeout}}
    // Set custom timeout
    vi.setConfig({ testTimeout: {{this.timeout}} });
    {{/if}}
    
    {{{this.code}}}
  });

  {{/each}}
});`,
        variables: [
            {
                name: 'suite',
                type: 'object',
                description: 'Test suite object',
                required: true
            },
            {
                name: 'imports',
                type: 'array',
                description: 'Import statements',
                required: false,
                defaultValue: []
            },
            {
                name: 'description',
                type: 'string',
                description: 'File description',
                required: false,
                defaultValue: 'Test suite'
            },
            {
                name: 'timestamp',
                type: 'string',
                description: 'Generation timestamp',
                required: false,
                defaultValue: new Date().toISOString()
            }
        ]
    },
    {
        id: 'jest-unit-suite',
        name: 'Jest Unit Test Suite',
        description: 'Template for Jest unit test suite',
        testType: TestType.UNIT,
        template: `/**
 * @fileoverview {{description}}
 * @generated {{timestamp}}
 */

{{#each imports}}
{{{this}}}
{{/each}}

describe('{{suite.name}}', () => {
  {{#if suite.beforeAll}}
  beforeAll(async () => {
    {{{suite.beforeAll}}}
  });
  {{/if}}

  {{#if suite.afterAll}}
  afterAll(async () => {
    {{{suite.afterAll}}}
  });
  {{/if}}

  {{#if suite.beforeEach}}
  beforeEach(async () => {
    {{{suite.beforeEach}}}
  });
  {{/if}}

  {{#if suite.afterEach}}
  afterEach(async () => {
    {{{suite.afterEach}}}
  });
  {{/if}}

  {{#each suite.testCases}}
  {{#if this.skip}}
  it.skip('{{this.name}}', async () => {
  {{else}}
  it('{{this.name}}', async () => {
  {{/if}}
    {{#if this.timeout}}
    jest.setTimeout({{this.timeout}});
    {{/if}}
    
    {{{this.code}}}
  });

  {{/each}}
});`,
        variables: [
            {
                name: 'suite',
                type: 'object',
                description: 'Test suite object',
                required: true
            },
            {
                name: 'imports',
                type: 'array',
                description: 'Import statements',
                required: false,
                defaultValue: []
            },
            {
                name: 'description',
                type: 'string',
                description: 'File description',
                required: false,
                defaultValue: 'Test suite'
            },
            {
                name: 'timestamp',
                type: 'string',
                description: 'Generation timestamp',
                required: false,
                defaultValue: new Date().toISOString()
            }
        ]
    },
    {
        id: 'mocha-unit-suite',
        name: 'Mocha Unit Test Suite',
        description: 'Template for Mocha unit test suite',
        testType: TestType.UNIT,
        template: `/**
 * @fileoverview {{description}}
 * @generated {{timestamp}}
 */

const { describe, it, before, after, beforeEach, afterEach } = require('mocha');
{{#if-eq assertionLib 'chai'}}
const { expect } = require('chai');
{{/if-eq}}
{{#if-eq assertionLib 'assert'}}
const assert = require('assert');
{{/if-eq}}
const sinon = require('sinon');
{{#each imports}}
{{{this}}}
{{/each}}

describe('{{suite.name}}', function() {
  {{#if suite.config.timeout}}
  this.timeout({{suite.config.timeout}});
  {{/if}}

  {{#if suite.beforeAll}}
  before(async function() {
    {{{suite.beforeAll}}}
  });
  {{/if}}

  {{#if suite.afterAll}}
  after(async function() {
    {{{suite.afterAll}}}
  });
  {{/if}}

  {{#if suite.beforeEach}}
  beforeEach(async function() {
    {{{suite.beforeEach}}}
  });
  {{/if}}

  {{#if suite.afterEach}}
  afterEach(async function() {
    {{{suite.afterEach}}}
  });
  {{/if}}

  {{#each suite.testCases}}
  {{#if this.skip}}
  it.skip('{{this.name}}', async function() {
  {{else}}
  it('{{this.name}}', async function() {
  {{/if}}
    {{#if this.timeout}}
    this.timeout({{this.timeout}});
    {{/if}}
    
    {{{this.code}}}
  });

  {{/each}}
});`,
        variables: [
            {
                name: 'suite',
                type: 'object',
                description: 'Test suite object',
                required: true
            },
            {
                name: 'assertionLib',
                type: 'string',
                description: 'Assertion library',
                required: true
            },
            {
                name: 'imports',
                type: 'array',
                description: 'Import statements',
                required: false,
                defaultValue: []
            },
            {
                name: 'description',
                type: 'string',
                description: 'File description',
                required: false,
                defaultValue: 'Test suite'
            },
            {
                name: 'timestamp',
                type: 'string',
                description: 'Generation timestamp',
                required: false,
                defaultValue: new Date().toISOString()
            }
        ]
    },
    {
        id: 'vitest-integration-suite',
        name: 'Vitest Integration Test Suite',
        description: 'Template for Vitest integration test suite',
        testType: TestType.INTEGRATION,
        template: `/**
 * @fileoverview Integration tests for {{moduleName}}
 * @generated {{timestamp}}
 */

import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { createTestEnvironment, cleanupTestEnvironment } from '../test-utils';
{{#each imports}}
{{{this}}}
{{/each}}

describe('{{suite.name}} - Integration Tests', () => {
  let testEnv;

  beforeAll(async () => {
    testEnv = await createTestEnvironment();
    {{{suite.beforeAll}}}
  });

  afterAll(async () => {
    await cleanupTestEnvironment(testEnv);
    {{{suite.afterAll}}}
  });

  {{#each suite.testCases}}
  it('{{this.name}}', async () => {
    // Integration test setup
    {{#each this.setup}}
    {{{this}}}
    {{/each}}

    // Execute integration scenario
    {{{this.code}}}

    // Cleanup
    {{#each this.teardown}}
    {{{this}}}
    {{/each}}
  });

  {{/each}}
});`,
        variables: [
            {
                name: 'suite',
                type: 'object',
                description: 'Test suite object',
                required: true
            },
            {
                name: 'moduleName',
                type: 'string',
                description: 'Module being tested',
                required: true
            },
            {
                name: 'imports',
                type: 'array',
                description: 'Import statements',
                required: false,
                defaultValue: []
            },
            {
                name: 'timestamp',
                type: 'string',
                description: 'Generation timestamp',
                required: false,
                defaultValue: new Date().toISOString()
            }
        ]
    },
    {
        id: 'playwright-e2e-suite',
        name: 'Playwright E2E Test Suite',
        description: 'Template for Playwright end-to-end test suite',
        testType: TestType.E2E,
        template: `/**
 * @fileoverview E2E tests for {{featureName}}
 * @generated {{timestamp}}
 */

import { test, expect } from '@playwright/test';
{{#each imports}}
{{{this}}}
{{/each}}

test.describe('{{suite.name}} - E2E Tests', () => {
  {{#if suite.beforeAll}}
  test.beforeAll(async ({ browser }) => {
    {{{suite.beforeAll}}}
  });
  {{/if}}

  {{#if suite.afterAll}}
  test.afterAll(async ({ browser }) => {
    {{{suite.afterAll}}}
  });
  {{/if}}

  {{#if suite.beforeEach}}
  test.beforeEach(async ({ page }) => {
    {{{suite.beforeEach}}}
  });
  {{/if}}

  {{#if suite.afterEach}}
  test.afterEach(async ({ page }) => {
    {{{suite.afterEach}}}
  });
  {{/if}}

  {{#each suite.testCases}}
  test{{#if this.skip}}.skip{{/if}}('{{this.name}}', async ({ page }) => {
    {{#if this.timeout}}
    test.setTimeout({{this.timeout}});
    {{/if}}

    // Navigate to page
    await page.goto('{{this.url}}');

    // Execute E2E scenario
    {{{this.code}}}

    // Take screenshot if needed
    {{#if this.screenshot}}
    await page.screenshot({ path: '{{this.name}}.png' });
    {{/if}}
  });

  {{/each}}
});`,
        variables: [
            {
                name: 'suite',
                type: 'object',
                description: 'Test suite object',
                required: true
            },
            {
                name: 'featureName',
                type: 'string',
                description: 'Feature being tested',
                required: true
            },
            {
                name: 'imports',
                type: 'array',
                description: 'Import statements',
                required: false,
                defaultValue: []
            },
            {
                name: 'timestamp',
                type: 'string',
                description: 'Generation timestamp',
                required: false,
                defaultValue: new Date().toISOString()
            }
        ]
    },
    {
        id: 'vitest-performance-suite',
        name: 'Vitest Performance Test Suite',
        description: 'Template for performance test suite',
        testType: TestType.PERFORMANCE,
        template: `/**
 * @fileoverview Performance tests for {{moduleName}}
 * @generated {{timestamp}}
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { performance } from 'perf_hooks';
{{#each imports}}
{{{this}}}
{{/each}}

describe('{{suite.name}} - Performance Tests', () => {
  const iterations = {{iterations}};
  const maxDuration = {{maxDuration}};

  {{#each suite.testCases}}
  it('{{this.name}} - should complete within {{this.maxDuration}}ms', async () => {
    const measurements = [];
    
    // Warmup
    for (let i = 0; i < 10; i++) {
      await {{this.functionName}}({{join this.inputs ', '}});
    }

    // Measure
    for (let i = 0; i < iterations; i++) {
      const start = performance.now();
      await {{this.functionName}}({{join this.inputs ', '}});
      const end = performance.now();
      measurements.push(end - start);
    }

    // Calculate statistics
    const avg = measurements.reduce((a, b) => a + b, 0) / measurements.length;
    const min = Math.min(...measurements);
    const max = Math.max(...measurements);
    const p95 = measurements.sort((a, b) => a - b)[Math.floor(measurements.length * 0.95)];

    console.log(\`Performance metrics for {{this.name}}:
      Average: \${avg.toFixed(2)}ms
      Min: \${min.toFixed(2)}ms
      Max: \${max.toFixed(2)}ms
      P95: \${p95.toFixed(2)}ms
    \`);

    // Assert performance requirements
    expect(avg).toBeLessThan({{this.maxDuration}});
    expect(p95).toBeLessThan({{this.maxDuration}} * 1.5);
  });

  {{/each}}
});`,
        variables: [
            {
                name: 'suite',
                type: 'object',
                description: 'Test suite object',
                required: true
            },
            {
                name: 'moduleName',
                type: 'string',
                description: 'Module being tested',
                required: true
            },
            {
                name: 'iterations',
                type: 'number',
                description: 'Number of iterations',
                required: false,
                defaultValue: 100
            },
            {
                name: 'maxDuration',
                type: 'number',
                description: 'Maximum duration in ms',
                required: false,
                defaultValue: 100
            },
            {
                name: 'imports',
                type: 'array',
                description: 'Import statements',
                required: false,
                defaultValue: []
            },
            {
                name: 'timestamp',
                type: 'string',
                description: 'Generation timestamp',
                required: false,
                defaultValue: new Date().toISOString()
            }
        ]
    },
    {
        id: 'vitest-property-suite',
        name: 'Vitest Property-based Test Suite',
        description: 'Template for property-based test suite using fast-check',
        testType: TestType.PROPERTY,
        template: `/**
 * @fileoverview Property-based tests for {{moduleName}}
 * @generated {{timestamp}}
 */

import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
{{#each imports}}
{{{this}}}
{{/each}}

describe('{{suite.name}} - Property-based Tests', () => {
  {{#each suite.testCases}}
  it('{{this.name}}', () => {
    fc.assert(
      fc.property(
        {{#each this.arbitraries}}
        fc.{{this.type}}({{#if this.options}}{{{json this.options}}}{{/if}}){{#unless @last}},{{/unless}}
        {{/each}},
        ({{join this.params ', '}}) => {
          {{{this.code}}}
        }
      ),
      { numRuns: {{this.numRuns}} }
    );
  });

  {{/each}}
});`,
        variables: [
            {
                name: 'suite',
                type: 'object',
                description: 'Test suite object',
                required: true
            },
            {
                name: 'moduleName',
                type: 'string',
                description: 'Module being tested',
                required: true
            },
            {
                name: 'imports',
                type: 'array',
                description: 'Import statements',
                required: false,
                defaultValue: []
            },
            {
                name: 'timestamp',
                type: 'string',
                description: 'Generation timestamp',
                required: false,
                defaultValue: new Date().toISOString()
            }
        ]
    },
    {
        id: 'vitest-snapshot-suite',
        name: 'Vitest Snapshot Test Suite',
        description: 'Template for snapshot test suite',
        testType: TestType.SNAPSHOT,
        template: `/**
 * @fileoverview Snapshot tests for {{componentName}}
 * @generated {{timestamp}}
 */

import { describe, it, expect } from 'vitest';
{{#each imports}}
{{{this}}}
{{/each}}

describe('{{suite.name}} - Snapshot Tests', () => {
  {{#each suite.testCases}}
  it('{{this.name}} - should match snapshot', () => {
    const result = {{this.functionName}}({{join this.inputs ', '}});
    
    // Create snapshot
    expect(result).toMatchSnapshot();
    
    {{#if this.inlineSnapshot}}
    // Inline snapshot for quick reference
    expect(result).toMatchInlineSnapshot(\`
      {{{this.inlineSnapshot}}}
    \`);
    {{/if}}
  });

  {{/each}}
});`,
        variables: [
            {
                name: 'suite',
                type: 'object',
                description: 'Test suite object',
                required: true
            },
            {
                name: 'componentName',
                type: 'string',
                description: 'Component being tested',
                required: true
            },
            {
                name: 'imports',
                type: 'array',
                description: 'Import statements',
                required: false,
                defaultValue: []
            },
            {
                name: 'timestamp',
                type: 'string',
                description: 'Generation timestamp',
                required: false,
                defaultValue: new Date().toISOString()
            }
        ]
    },
    {
        id: 'vitest-contract-suite',
        name: 'Vitest Contract Test Suite',
        description: 'Template for contract test suite',
        testType: TestType.CONTRACT,
        template: `/**
 * @fileoverview Contract tests for {{serviceName}}
 * @generated {{timestamp}}
 */

import { describe, it, expect, beforeAll } from 'vitest';
import { validateContract } from '@forge/usa-contracts';
{{#each imports}}
{{{this}}}
{{/each}}

describe('{{suite.name}} - Contract Tests', () => {
  let contract;

  beforeAll(async () => {
    // Load contract
    contract = await validateContract('{{contractPath}}');
  });

  {{#each suite.testCases}}
  it('{{this.name}} - should satisfy contract', async () => {
    // Prepare request
    const request = {{{json this.request}}};
    
    // Execute
    const response = await {{this.functionName}}(request);
    
    // Validate against contract
    const validation = await contract.validate(response);
    expect(validation.valid).toBe(true);
    
    {{#if this.additionalChecks}}
    // Additional contract checks
    {{#each this.additionalChecks}}
    expect(response.{{this.path}}).{{this.assertion}}({{this.expected}});
    {{/each}}
    {{/if}}
  });

  {{/each}}
});`,
        variables: [
            {
                name: 'suite',
                type: 'object',
                description: 'Test suite object',
                required: true
            },
            {
                name: 'serviceName',
                type: 'string',
                description: 'Service being tested',
                required: true
            },
            {
                name: 'contractPath',
                type: 'string',
                description: 'Path to contract file',
                required: true
            },
            {
                name: 'imports',
                type: 'array',
                description: 'Import statements',
                required: false,
                defaultValue: []
            },
            {
                name: 'timestamp',
                type: 'string',
                description: 'Generation timestamp',
                required: false,
                defaultValue: new Date().toISOString()
            }
        ]
    },
    {
        id: 'vitest-security-suite',
        name: 'Vitest Security Test Suite',
        description: 'Template for security test suite',
        testType: TestType.SECURITY,
        template: `/**
 * @fileoverview Security tests for {{moduleName}}
 * @generated {{timestamp}}
 */

import { describe, it, expect } from 'vitest';
{{#each imports}}
{{{this}}}
{{/each}}

describe('{{suite.name}} - Security Tests', () => {
  {{#each suite.testCases}}
  it('{{this.name}}', async () => {
    // Test for {{this.vulnerability}}
    const maliciousInput = {{{json this.maliciousInput}}};
    
    {{#if this.shouldThrow}}
    // Should reject malicious input
    await expect({{this.functionName}}(maliciousInput)).rejects.toThrow();
    {{else}}
    // Should sanitize input safely
    const result = await {{this.functionName}}(maliciousInput);
    
    // Verify no injection occurred
    expect(result).not.toContain({{this.dangerousPattern}});
    expect(result).toBe({{this.expectedSanitized}});
    {{/if}}
  });

  {{/each}}

  // SQL Injection Tests
  it('should prevent SQL injection', async () => {
    const sqlInjection = "'; DROP TABLE users; --";
    await expect(executeQuery(sqlInjection)).rejects.toThrow(/Invalid input/);
  });

  // XSS Prevention Tests
  it('should prevent XSS attacks', async () => {
    const xssAttempt = '<script>alert("XSS")</script>';
    const result = sanitizeInput(xssAttempt);
    expect(result).not.toContain('<script>');
    expect(result).toBe('&lt;script&gt;alert("XSS")&lt;/script&gt;');
  });

  // Path Traversal Tests
  it('should prevent path traversal', async () => {
    const pathTraversal = '../../../etc/passwd';
    await expect(readFile(pathTraversal)).rejects.toThrow(/Access denied/);
  });
});`,
        variables: [
            {
                name: 'suite',
                type: 'object',
                description: 'Test suite object',
                required: true
            },
            {
                name: 'moduleName',
                type: 'string',
                description: 'Module being tested',
                required: true
            },
            {
                name: 'imports',
                type: 'array',
                description: 'Import statements',
                required: false,
                defaultValue: []
            },
            {
                name: 'timestamp',
                type: 'string',
                description: 'Generation timestamp',
                required: false,
                defaultValue: new Date().toISOString()
            }
        ]
    },
    {
        id: 'playwright-accessibility-suite',
        name: 'Playwright Accessibility Test Suite',
        description: 'Template for accessibility test suite',
        testType: TestType.ACCESSIBILITY,
        template: `/**
 * @fileoverview Accessibility tests for {{pageName}}
 * @generated {{timestamp}}
 */

import { test, expect } from '@playwright/test';
import { injectAxe, checkA11y } from 'axe-playwright';
{{#each imports}}
{{{this}}}
{{/each}}

test.describe('{{suite.name}} - Accessibility Tests', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('{{pageUrl}}');
    await injectAxe(page);
  });

  {{#each suite.testCases}}
  test('{{this.name}}', async ({ page }) => {
    {{#if this.selector}}
    // Check specific element
    await checkA11y(page, '{{this.selector}}', {
      detailedReport: true,
      detailedReportOptions: {
        html: true
      }
    });
    {{else}}
    // Check entire page
    await checkA11y(page, null, {
      detailedReport: true,
      detailedReportOptions: {
        html: true
      }
    });
    {{/if}}

    {{#if this.additionalChecks}}
    // Additional accessibility checks
    {{#each this.additionalChecks}}
    {{{this}}}
    {{/each}}
    {{/if}}
  });

  {{/each}}

  // WCAG 2.1 Level AA Compliance
  test('should meet WCAG 2.1 Level AA', async ({ page }) => {
    await checkA11y(page, null, {
      runOnly: {
        type: 'tag',
        values: ['wcag2a', 'wcag2aa']
      }
    });
  });

  // Keyboard Navigation
  test('should be keyboard navigable', async ({ page }) => {
    // Tab through interactive elements
    await page.keyboard.press('Tab');
    const focusedElement = await page.evaluate(() => document.activeElement?.tagName);
    expect(focusedElement).toBeDefined();
  });

  // Screen Reader Support
  test('should have proper ARIA labels', async ({ page }) => {
    const buttons = await page.$$('button');
    for (const button of buttons) {
      const ariaLabel = await button.getAttribute('aria-label');
      const textContent = await button.textContent();
      expect(ariaLabel || textContent).toBeTruthy();
    }
  });
});`,
        variables: [
            {
                name: 'suite',
                type: 'object',
                description: 'Test suite object',
                required: true
            },
            {
                name: 'pageName',
                type: 'string',
                description: 'Page being tested',
                required: true
            },
            {
                name: 'pageUrl',
                type: 'string',
                description: 'URL of the page',
                required: true
            },
            {
                name: 'imports',
                type: 'array',
                description: 'Import statements',
                required: false,
                defaultValue: []
            },
            {
                name: 'timestamp',
                type: 'string',
                description: 'Generation timestamp',
                required: false,
                defaultValue: new Date().toISOString()
            }
        ]
    }
];
