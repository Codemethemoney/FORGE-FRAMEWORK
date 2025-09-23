/**
 * Template Engine Tests
 * @module @forge/bmad-templates/tests
 */

import { describe, it, expect, beforeEach, afterEach, jest } from '@jest/globals';
import {
  TemplateEngine,
  TemplateRegistry,
  BMadTemplate,
  TemplateDomain,
  TemplatePattern,
  TemplateContext,
  createWebAppTemplate,
  createRESTAPITemplate
} from '../src';

describe('TemplateEngine', () => {
  let engine: TemplateEngine;
  let registry: TemplateRegistry;

  beforeEach(() => {
    engine = new TemplateEngine({
      maxCacheSize: 100,
      cacheTTL: 60000,
      enableLearning: false,
      confidenceThreshold: 0.5
    });
    registry = (engine as any).registry;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('Template Selection', () => {
    beforeEach(() => {
      // Register test templates
      registry.registerTemplate(createWebAppTemplate());
      registry.registerTemplate(createRESTAPITemplate());
    });

    it('should select appropriate template for web app prompt', async () => {
      const match = await engine.selectTemplate(
        'Build a React web application with authentication',
        TemplateDomain.WEB_APP
      );

      expect(match).toBeDefined();
      expect(match?.template.domain).toBe(TemplateDomain.WEB_APP);
      expect(match?.confidence).toBeGreaterThan(0.5);
    });

    it('should select API template for API-related prompt', async () => {
      const match = await engine.selectTemplate(
        'Create a REST API with CRUD operations',
        TemplateDomain.API_SERVICE
      );

      expect(match).toBeDefined();
      expect(match?.template.domain).toBe(TemplateDomain.API_SERVICE);
    });

    it('should return null for no matching template', async () => {
      const match = await engine.selectTemplate(
        'Something completely unrelated',
        TemplateDomain.DOCUMENTATION
      );

      expect(match).toBeNull();
    });

    it('should use cache for repeated selections', async () => {
      const prompt = 'Build a web app';
      const domain = TemplateDomain.WEB_APP;

      // First call
      const match1 = await engine.selectTemplate(prompt, domain);
      
      // Second call (should hit cache)
      const match2 = await engine.selectTemplate(prompt, domain);

      expect(match1?.template.id).toBe(match2?.template.id);
      expect(match1?.confidence).toBe(match2?.confidence);
    });
  });

  describe('Template Instantiation', () => {
    let template: BMadTemplate;
    let context: TemplateContext;

    beforeEach(() => {
      template = createWebAppTemplate();
      registry.registerTemplate(template);

      context = {
        prompt: 'Build a web application',
        domain: TemplateDomain.WEB_APP,
        answers: new Map([
          ['framework', 'React'],
          ['auth', true],
          ['database', true]
        ]),
        requirements: ['User authentication', 'Database integration'],
        constraints: [],
        metadata: { source: 'test' },
        confidence: 0.8
      };
    });

    it('should instantiate template with context', async () => {
      const result = await engine.instantiateTemplate(template, context);

      expect(result).toBeDefined();
      expect(result.task).toBeDefined();
      expect(result.contracts).toHaveLength(2);
      expect(result.executionPlan).toBeDefined();
      expect(result.confidence).toBeGreaterThan(0);
    });

    it('should generate task with correct properties', async () => {
      const result = await engine.instantiateTemplate(template, context);

      expect(result.task.id).toBeDefined();
      expect(result.task.name).toContain('Web Application');
      expect(result.task.type).toBeDefined();
      expect(result.task.complexity).toBeGreaterThanOrEqual(1);
      expect(result.task.complexity).toBeLessThanOrEqual(5);
    });

    it('should create execution plan with phases', async () => {
      const result = await engine.instantiateTemplate(template, context);

      expect(result.executionPlan.phases).toBeDefined();
      expect(result.executionPlan.phases.length).toBeGreaterThan(0);
      expect(result.executionPlan.dependencies).toBeDefined();
      expect(result.executionPlan.estimatedTime).toBeGreaterThan(0);
    });

    it('should handle missing optional answers', async () => {
      context.answers = new Map([['framework', 'React']]);

      const result = await engine.instantiateTemplate(template, context);

      expect(result).toBeDefined();
      expect(result.task).toBeDefined();
    });

    it('should generate warnings for potential issues', async () => {
      // Modify template to have many questions
      template.questions = Array(25).fill(null).map((_, i) => ({
        id: `q${i}`,
        category: 'test',
        question: `Question ${i}`,
        type: 'text',
        required: true
      }));

      const result = await engine.instantiateTemplate(template, context);

      expect(result.warnings).toBeDefined();
      expect(result.warnings?.length).toBeGreaterThan(0);
    });
  });

  describe('Apply Template', () => {
    beforeEach(() => {
      registry.registerTemplate(createWebAppTemplate());
      registry.registerTemplate(createRESTAPITemplate());
    });

    it('should apply template from prompt', async () => {
      const result = await engine.applyTemplate(
        'Build a React web application',
        TemplateDomain.WEB_APP
      );

      expect(result).toBeDefined();
      expect(result?.task).toBeDefined();
      expect(result?.contracts).toBeDefined();
    });

    it('should return null for unmatchable prompt', async () => {
      const result = await engine.applyTemplate(
        'This prompt matches nothing',
        TemplateDomain.DOCUMENTATION
      );

      expect(result).toBeNull();
    });

    it('should auto-detect domain when not specified', async () => {
      const result = await engine.applyTemplate(
        'Create a REST API with authentication'
      );

      expect(result).toBeDefined();
      expect(result?.task).toBeDefined();
    });
  });
});

describe('TemplateRegistry', () => {
  let registry: TemplateRegistry;

  beforeEach(() => {
    registry = new TemplateRegistry();
  });

  describe('Template Registration', () => {
    it('should register a template', () => {
      const template = createWebAppTemplate();
      
      registry.registerTemplate(template);
      
      expect(registry.getTemplate(template.id)).toBeDefined();
      expect(registry.getTemplateCount()).toBe(1);
    });

    it('should update existing template', () => {
      const template = createWebAppTemplate();
      
      registry.registerTemplate(template);
      
      // Modify and re-register
      template.name = 'Updated Web App';
      registry.registerTemplate(template);
      
      const retrieved = registry.getTemplate(template.id);
      expect(retrieved?.name).toBe('Updated Web App');
      expect(registry.getTemplateCount()).toBe(1);
    });

    it('should unregister a template', () => {
      const template = createWebAppTemplate();
      
      registry.registerTemplate(template);
      expect(registry.getTemplateCount()).toBe(1);
      
      const result = registry.unregisterTemplate(template.id);
      
      expect(result).toBe(true);
      expect(registry.getTemplateCount()).toBe(0);
      expect(registry.getTemplate(template.id)).toBeUndefined();
    });

    it('should return false when unregistering non-existent template', () => {
      const result = registry.unregisterTemplate('non-existent');
      
      expect(result).toBe(false);
    });
  });

  describe('Template Retrieval', () => {
    beforeEach(() => {
      registry.registerTemplate(createWebAppTemplate());
      registry.registerTemplate(createRESTAPITemplate());
    });

    it('should get templates by domain', () => {
      const webTemplates = registry.getTemplatesByDomain(TemplateDomain.WEB_APP);
      const apiTemplates = registry.getTemplatesByDomain(TemplateDomain.API_SERVICE);
      
      expect(webTemplates).toHaveLength(1);
      expect(apiTemplates).toHaveLength(1);
      expect(webTemplates[0].domain).toBe(TemplateDomain.WEB_APP);
      expect(apiTemplates[0].domain).toBe(TemplateDomain.API_SERVICE);
    });

    it('should get templates by pattern', () => {
      const mvcTemplates = registry.getTemplatesByPattern(TemplatePattern.MVC);
      const microservicesTemplates = registry.getTemplatesByPattern(TemplatePattern.MICROSERVICES);
      
      expect(mvcTemplates.length).toBeGreaterThan(0);
      expect(microservicesTemplates.length).toBeGreaterThan(0);
    });

    it('should get templates by tag', () => {
      const webTemplates = registry.getTemplatesByTag('web');
      const apiTemplates = registry.getTemplatesByTag('api');
      
      expect(webTemplates.length).toBeGreaterThan(0);
      expect(apiTemplates.length).toBeGreaterThan(0);
    });

    it('should search templates with criteria', () => {
      const results = registry.searchTemplates({
        domain: TemplateDomain.WEB_APP,
        pattern: TemplatePattern.MVC,
        excludeDeprecated: true
      });
      
      expect(results.length).toBeGreaterThan(0);
      expect(results[0].domain).toBe(TemplateDomain.WEB_APP);
      expect(results[0].pattern).toBe(TemplatePattern.MVC);
    });
  });

  describe('Template Statistics', () => {
    let template: BMadTemplate;

    beforeEach(() => {
      template = createWebAppTemplate();
      registry.registerTemplate(template);
    });

    it('should update template statistics', () => {
      registry.updateStatistics(template.id, {
        totalUsage: 10,
        successCount: 8,
        failureCount: 2,
        averageExecutionTime: 3500
      });
      
      const stats = registry.getStatistics(template.id);
      
      expect(stats).toBeDefined();
      expect(stats?.totalUsage).toBe(10);
      expect(stats?.successCount).toBe(8);
      expect(stats?.failureCount).toBe(2);
      expect(stats?.averageExecutionTime).toBe(3500);
    });

    it('should calculate trending score', () => {
      registry.updateStatistics(template.id, {
        totalUsage: 100,
        successCount: 90,
        lastModified: new Date()
      });
      
      const stats = registry.getStatistics(template.id);
      
      expect(stats?.trendingScore).toBeGreaterThan(0);
      expect(stats?.trendingScore).toBeLessThanOrEqual(1);
    });

    it('should get top templates by success rate', () => {
      // Register more templates
      const template2 = createRESTAPITemplate();
      registry.registerTemplate(template2);
      
      // Update statistics
      registry.updateStatistics(template.id, {
        averageConfidence: 0.9
      });
      registry.updateStatistics(template2.id, {
        averageConfidence: 0.7
      });
      
      const top = registry.getTopTemplates(2);
      
      expect(top).toHaveLength(2);
      expect(top[0].id).toBe(template.id);
    });

    it('should get trending templates', () => {
      const trending = registry.getTrendingTemplates(5);
      
      expect(trending).toBeDefined();
      expect(Array.isArray(trending)).toBe(true);
    });
  });

  describe('Import/Export', () => {
    beforeEach(() => {
      registry.registerTemplate(createWebAppTemplate());
      registry.registerTemplate(createRESTAPITemplate());
    });

    it('should export registry to JSON', () => {
      const json = registry.exportToJSON();
      const data = JSON.parse(json);
      
      expect(data.templates).toHaveLength(2);
      expect(data.version).toBe('1.0.0');
      expect(data.exportedAt).toBeDefined();
    });

    it('should import registry from JSON', () => {
      const exported = registry.exportToJSON();
      
      // Clear and re-import
      registry.clear();
      expect(registry.getTemplateCount()).toBe(0);
      
      registry.importFromJSON(exported);
      
      expect(registry.getTemplateCount()).toBe(2);
      expect(registry.getAllTemplates()).toHaveLength(2);
    });

    it('should handle invalid JSON import', () => {
      expect(() => {
        registry.importFromJSON('invalid json');
      }).toThrow();
    });
  });
});
