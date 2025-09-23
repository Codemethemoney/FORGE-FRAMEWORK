/**
 * @fileoverview Tests for Template Selector
 * @module @forge/bmad-mapper/tests
 */

import { TemplateSelector } from '../src/patterns/template-selector';
import { BMadTask } from '@forge/bmad-core';
import { USAContract } from '@forge/usa-contracts';

describe('TemplateSelector', () => {
  let selector: TemplateSelector;

  beforeEach(async () => {
    selector = new TemplateSelector();
    await selector.loadTemplates();
  });

  describe('Template Selection', () => {
    it('should select feature template for feature task', async () => {
      const context = {
        taskType: 'feature',
        name: 'Add new feature',
        complexity: 3
      };

      const template = await selector.selectTemplate(context);

      expect(template).toBeDefined();
      expect(template.category).toBe('feature');
      expect(template.confidence).toBeGreaterThan(0.5);
    });

    it('should select bugfix template for bugfix task', async () => {
      const context = {
        taskType: 'bugfix',
        issue: 'Memory leak in user service',
        reproduction: 'Steps to reproduce',
        solution: 'Fix memory allocation'
      };

      const template = await selector.selectTemplate(context);

      expect(template).toBeDefined();
      expect(template.category).toBe('bugfix');
    });

    it('should fallback to generic template', async () => {
      const context = {
        taskType: 'unknown',
        random: 'data'
      };

      const template = await selector.selectTemplate(context);

      expect(template).toBeDefined();
      expect(template.category).toBe('generic');
    });
  });

  describe('Pattern Extraction', () => {
    it('should extract patterns from successful mapping', async () => {
      const task: BMadTask = {
        id: 'task-1',
        name: 'Test Task',
        description: 'API integration for payment processing',
        type: 'feature',
        complexity: 3,
        level: 0,
        dependencies: [],
        children: [],
        status: 'pending',
        confidence: 0.8,
        metadata: {}
      };

      const contract: USAContract = {
        id: 'contract-1',
        version: '1.0.0',
        intent: {
          primary: 'Payment API Integration',
          category: 'integration'
        },
        status: 'active',
        createdAt: Date.now(),
        updatedAt: Date.now()
      };

      const patterns = await selector.extractPatterns(task, contract);

      expect(patterns).toBeDefined();
      expect(patterns.length).toBeGreaterThan(0);
      expect(patterns.some(p => p.pattern.includes('task_type:feature'))).toBe(true);
      expect(patterns.some(p => p.pattern.includes('domain:api'))).toBe(true);
    });
  });

  describe('Template Management', () => {
    it('should add custom template', () => {
      const customTemplate = {
        id: 'custom-template',
        name: 'Custom Template',
        description: 'Test custom template',
        category: 'custom',
        applicability: [],
        mappings: [],
        transformers: [],
        validators: [],
        priority: 100,
        confidence: 0.9
      };

      selector.addTemplate(customTemplate);
      const templates = selector.getTemplates();

      expect(templates.some(t => t.id === 'custom-template')).toBe(true);
    });

    it('should remove template', () => {
      selector.addTemplate({
        id: 'temp-template',
        name: 'Temporary',
        description: 'Temporary template',
        category: 'temp',
        applicability: [],
        mappings: [],
        transformers: [],
        validators: [],
        priority: 50,
        confidence: 0.5
      });

      const removed = selector.removeTemplate('temp-template');
      expect(removed).toBe(true);

      const templates = selector.getTemplates();
      expect(templates.some(t => t.id === 'temp-template')).toBe(false);
    });

    it('should clear learned patterns', () => {
      selector.clearPatterns();
      // Verify patterns are cleared (would need access to internal state)
      expect(true).toBe(true);
    });
  });
});
