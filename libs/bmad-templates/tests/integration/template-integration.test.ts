/**
 * @fileoverview Integration tests for B-Mad Templates
 * @module @forge/bmad-templates/tests/integration
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { TemplateFactory } from '../../src/core/template-factory';
import { TemplateEngine } from '../../src/engine/template-engine';
import { TemplateRegistry } from '../../src/engine/template-registry';
import { 
  OAuth2AuthTemplate, 
  DataEncryptionTemplate,
  SecurityAuditTemplate 
} from '../../src/templates/security';
import {
  UnitTestTemplate,
  IntegrationTestTemplate,
  E2ETestTemplate
} from '../../src/templates/testing';

describe('B-Mad Templates Integration Tests', () => {
  let factory: TemplateFactory;
  let engine: TemplateEngine;
  let registry: TemplateRegistry;

  beforeAll(async () => {
    // Initialize components
    factory = new TemplateFactory({
      maxInstances: 100,
      cacheEnabled: true,
      validationStrict: true
    });

    engine = new TemplateEngine();
    registry = new TemplateRegistry();

    // Register templates
    await factory.registerTemplate(OAuth2AuthTemplate);
    await factory.registerTemplate(DataEncryptionTemplate);
    await factory.registerTemplate(SecurityAuditTemplate);
    await factory.registerTemplate(UnitTestTemplate);
    await factory.registerTemplate(IntegrationTestTemplate);
    await factory.registerTemplate(E2ETestTemplate);
  });

  afterAll(async () => {
    await factory.shutdown();
  });

  describe('Template Registration and Retrieval', () => {
    it('should register templates successfully', async () => {
      const templates = factory.listTemplates();
      expect(templates).toHaveLength(6);
    });

    it('should retrieve template by ID', async () => {
      const template = await factory.getTemplate('oauth2-auth-template');
      expect(template).toBeDefined();
      expect(template?.name).toBe('OAuth2 Authentication Template');
    });

    it('should filter templates by category', () => {
      const securityTemplates = factory.listTemplates({ category: 'security' });
      expect(securityTemplates).toHaveLength(3);

      const testingTemplates = factory.listTemplates({ category: 'testing' });
      expect(testingTemplates).toHaveLength(3);
    });

    it('should filter templates by tags', () => {
      const authTemplates = factory.listTemplates({ tags: ['auth'] });
      expect(authTemplates.length).toBeGreaterThan(0);
    });
  });

  describe('Template Instantiation', () => {
    it('should create instance with valid parameters', async () => {
      const instance = await factory.createInstance('unit-test-template', {
        framework: 'vitest',
        language: 'typescript',
        targetCode: {
          path: './src/example',
          className: 'ExampleClass',
          methods: ['method1', 'method2']
        },
        coverage: {
          statements: 90,
          branches: 85,
          functions: 90,
          lines: 90
        }
      });

      expect(instance).toBeDefined();
      expect(instance.state).toBe('created');
      expect(instance.result).toBeDefined();
    });

    it('should validate parameters during instantiation', async () => {
      await expect(
        factory.createInstance('oauth2-auth-template', {
          // Missing required parameters
          provider: 'google'
          // clientId, clientSecret, redirectUri, scopes are missing
        })
      ).rejects.toThrow();
    });

    it('should handle multiple concurrent instantiations', async () => {
      const promises = Array(10).fill(null).map((_, i) => 
        factory.createInstance('data-encryption-template', {
          encryptionType: 'symmetric',
          algorithm: 'AES-256-GCM',
          dataClassification: ['confidential']
        })
      );

      const instances = await Promise.all(promises);
      expect(instances).toHaveLength(10);
      instances.forEach(instance => {
        expect(instance.state).toBe('created');
      });
    });
  });

  describe('Template Composition', () => {
    it('should compose security templates together', async () => {
      // Create OAuth instance
      const authInstance = await factory.createInstance('oauth2-auth-template', {
        provider: 'google',
        clientId: 'test-client-id',
        clientSecret: 'test-client-secret',
        redirectUri: 'http://localhost:3000/callback',
        scopes: ['profile', 'email']
      });

      // Create Encryption instance
      const encryptionInstance = await factory.createInstance('data-encryption-template', {
        encryptionType: 'symmetric',
        algorithm: 'AES-256-GCM',
        dataClassification: ['confidential', 'restricted']
      });

      // Create Audit instance
      const auditInstance = await factory.createInstance('security-audit-template', {
        auditLevel: 'comprehensive',
        events: ['authentication', 'authorization', 'data-access'],
        retention: { days: 365 }
      });

      // Verify all instances are created
      expect(authInstance.result.authConfig).toBeDefined();
      expect(encryptionInstance.result.encryptionConfig).toBeDefined();
      expect(auditInstance.result.auditConfig).toBeDefined();
    });

    it('should compose testing templates together', async () => {
      // Create unit test instance
      const unitTestInstance = await factory.createInstance('unit-test-template', {
        framework: 'jest',
        language: 'typescript',
        targetCode: {
          path: './src/auth',
          className: 'AuthService',
          methods: ['login', 'logout', 'refresh']
        }
      });

      // Create integration test instance
      const integrationTestInstance = await factory.createInstance('integration-test-template', {
        framework: 'jest',
        testTargets: ['api', 'database'],
        environment: {
          setup: 'docker'
        }
      });

      // Create E2E test instance
      const e2eTestInstance = await factory.createInstance('e2e-test-template', {
        framework: 'playwright',
        browser: ['chrome', 'firefox'],
        scenarios: [
          {
            name: 'User Login Flow',
            steps: ['Navigate to login', 'Enter credentials', 'Submit'],
            assertions: ['Dashboard visible']
          }
        ]
      });

      // Verify all test templates are created
      expect(unitTestInstance.result.testSuite).toBeDefined();
      expect(integrationTestInstance.result.integrationTests).toBeDefined();
      expect(e2eTestInstance.result.e2eTests).toBeDefined();
    });
  });

  describe('Template Updates', () => {
    it('should update template definition', async () => {
      // Clone a template first
      const cloned = await factory.cloneTemplate(
        'unit-test-template',
        'Custom Unit Test Template'
      );

      // Update the cloned template
      await factory.updateTemplate(cloned.id, {
        description: 'Updated description',
        tags: ['testing', 'custom', 'updated']
      });

      const updated = await factory.getTemplate(cloned.id);
      expect(updated?.description).toBe('Updated description');
      expect(updated?.tags).toContain('updated');
    });
  });

  describe('Template Import/Export', () => {
    it('should export templates', async () => {
      const exported = await factory.exportTemplates([
        'oauth2-auth-template',
        'unit-test-template'
      ]);

      const parsed = JSON.parse(exported);
      expect(parsed.templates).toHaveLength(2);
      expect(parsed.version).toBe('1.0.0');
    });

    it('should import templates', async () => {
      const templateData = {
        version: '1.0.0',
        exportedAt: new Date().toISOString(),
        templates: [
          {
            id: 'imported-template',
            name: 'Imported Template',
            category: 'custom',
            version: '1.0.0',
            parameters: {},
            transform: async (context: any) => ({ result: 'imported' })
          }
        ]
      };

      const imported = await factory.importTemplates(JSON.stringify(templateData));
      expect(imported).toBe(1);

      const importedTemplate = await factory.getTemplate('imported-template');
      expect(importedTemplate).toBeDefined();
    });
  });

  describe('Template Performance', () => {
    it('should handle rapid template instantiation', async () => {
      const startTime = Date.now();
      const instances = [];

      for (let i = 0; i < 50; i++) {
        const instance = await factory.createInstance('unit-test-template', {
          framework: 'vitest',
          language: 'typescript',
          targetCode: {
            path: `./src/component${i}`,
            className: `Component${i}`,
            methods: ['method1']
          }
        });
        instances.push(instance);
      }

      const endTime = Date.now();
      const duration = endTime - startTime;

      expect(instances).toHaveLength(50);
      expect(duration).toBeLessThan(5000); // Should complete within 5 seconds
    });
  });

  describe('Template Caching', () => {
    it('should cache frequently used templates', async () => {
      // Access template multiple times
      const accessTimes = [];
      
      for (let i = 0; i < 10; i++) {
        const start = performance.now();
        await factory.getTemplate('oauth2-auth-template');
        const end = performance.now();
        accessTimes.push(end - start);
      }

      // Later accesses should be faster due to caching
      const firstAccess = accessTimes[0];
      const lastAccess = accessTimes[accessTimes.length - 1];
      
      expect(lastAccess).toBeLessThanOrEqual(firstAccess);
    });
  });

  describe('Template Error Handling', () => {
    it('should handle template execution errors gracefully', async () => {
      // Register a faulty template
      const faultyTemplate = {
        id: 'faulty-template',
        name: 'Faulty Template',
        category: 'test',
        version: '1.0.0',
        parameters: {},
        transform: async () => {
          throw new Error('Template execution failed');
        }
      };

      await factory.registerTemplate(faultyTemplate);

      await expect(
        factory.createInstance('faulty-template', {})
      ).rejects.toThrow('Template execution failed');
    });

    it('should handle concurrent errors', async () => {
      const results = await Promise.allSettled([
        factory.createInstance('non-existent-1', {}),
        factory.createInstance('non-existent-2', {}),
        factory.createInstance('non-existent-3', {})
      ]);

      results.forEach(result => {
        expect(result.status).toBe('rejected');
      });
    });
  });

  describe('Template Lifecycle', () => {
    it('should track template instance lifecycle', async () => {
      const events: string[] = [];

      factory.on('instance:created', ({ instanceId }) => {
        events.push(`created:${instanceId}`);
      });

      factory.on('instance:error', ({ action }) => {
        events.push(`error:${action}`);
      });

      const instance = await factory.createInstance('unit-test-template', {
        framework: 'jest',
        language: 'javascript',
        targetCode: {
          path: './src/test',
          className: 'TestClass',
          methods: ['test']
        }
      });

      expect(events).toHaveLength(1);
      expect(events[0]).toContain('created:');
      expect(instance.state).toBe('created');
    });
  });

  describe('Template Statistics', () => {
    it('should provide template usage statistics', () => {
      const stats = factory.getStats();

      expect(stats.totalTemplates).toBeGreaterThan(0);
      expect(stats.totalInstances).toBeGreaterThan(0);
      expect(stats.categories).toBeDefined();
      expect(stats.memoryUsage).toBeDefined();
    });
  });
});
