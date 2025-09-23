/**
 * @fileoverview Unit tests for Template Engine
 * @module @forge/bmad-templates/tests/unit
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TemplateEngine } from '../../src/engine/template-engine';
import { TemplateRegistry } from '../../src/engine/template-registry';
import { TemplateValidator } from '../../src/validation/template-validator';
import { TemplateDefinition } from '../../src/types';

describe('TemplateEngine', () => {
  let engine: TemplateEngine;
  let mockRegistry: any;
  let mockValidator: any;

  beforeEach(() => {
    mockRegistry = {
      register: vi.fn(),
      get: vi.fn(),
      list: vi.fn(),
      remove: vi.fn(),
      exists: vi.fn()
    };

    mockValidator = {
      validateDefinition: vi.fn(),
      validateParameters: vi.fn(),
      validateResult: vi.fn()
    };

    engine = new TemplateEngine({
      registry: mockRegistry,
      validator: mockValidator,
      cacheEnabled: true,
      maxCacheSize: 100
    });
  });

  describe('Template Processing', () => {
    it('should process a simple template', async () => {
      const template: TemplateDefinition = {
        id: 'test-template',
        name: 'Test Template',
        category: 'test',
        version: '1.0.0',
        parameters: {
          input: { type: 'string', required: true }
        },
        transform: async (context) => ({
          output: `Processed: ${context.parameters.input}`
        })
      };

      mockRegistry.get.mockResolvedValue(template);
      mockValidator.validateParameters.mockResolvedValue(true);

      const result = await engine.process('test-template', {
        input: 'test value'
      });

      expect(result.output).toBe('Processed: test value');
      expect(mockValidator.validateParameters).toHaveBeenCalled();
    });

    it('should handle template with pre-processors', async () => {
      const preProcessorCalled = vi.fn();
      
      const template: TemplateDefinition = {
        id: 'pre-process-template',
        name: 'Pre-Process Template',
        category: 'test',
        version: '1.0.0',
        parameters: {},
        preProcessors: [
          async (context) => {
            preProcessorCalled(context);
            context.preprocessed = true;
          }
        ],
        transform: async (context) => ({
          preprocessed: context.preprocessed
        })
      };

      mockRegistry.get.mockResolvedValue(template);

      const result = await engine.process('pre-process-template', {});

      expect(preProcessorCalled).toHaveBeenCalled();
      expect(result.preprocessed).toBe(true);
    });

    it('should handle template with post-processors', async () => {
      const postProcessorCalled = vi.fn();
      
      const template: TemplateDefinition = {
        id: 'post-process-template',
        name: 'Post-Process Template',
        category: 'test',
        version: '1.0.0',
        parameters: {},
        transform: async () => ({ value: 10 }),
        postProcessors: [
          async (result) => {
            postProcessorCalled(result);
            result.value *= 2;
            return result;
          }
        ]
      };

      mockRegistry.get.mockResolvedValue(template);

      const result = await engine.process('post-process-template', {});

      expect(postProcessorCalled).toHaveBeenCalled();
      expect(result.value).toBe(20);
    });

    it('should cache processed templates', async () => {
      const template: TemplateDefinition = {
        id: 'cached-template',
        name: 'Cached Template',
        category: 'test',
        version: '1.0.0',
        parameters: {},
        transform: vi.fn(async () => ({ cached: true }))
      };

      mockRegistry.get.mockResolvedValue(template);

      // Process twice with same parameters
      await engine.process('cached-template', { key: 'value' });
      await engine.process('cached-template', { key: 'value' });

      // Transform should only be called once due to caching
      expect(template.transform).toHaveBeenCalledTimes(1);
    });

    it('should handle template processing errors', async () => {
      const template: TemplateDefinition = {
        id: 'error-template',
        name: 'Error Template',
        category: 'test',
        version: '1.0.0',
        parameters: {},
        transform: async () => {
          throw new Error('Processing failed');
        }
      };

      mockRegistry.get.mockResolvedValue(template);

      await expect(
        engine.process('error-template', {})
      ).rejects.toThrow('Processing failed');
    });

    it('should validate parameters before processing', async () => {
      const template: TemplateDefinition = {
        id: 'validated-template',
        name: 'Validated Template',
        category: 'test',
        version: '1.0.0',
        parameters: {
          required: { type: 'string', required: true }
        },
        transform: async () => ({ success: true })
      };

      mockRegistry.get.mockResolvedValue(template);
      mockValidator.validateParameters.mockRejectedValue(
        new Error('Validation failed')
      );

      await expect(
        engine.process('validated-template', {})
      ).rejects.toThrow('Validation failed');
    });
  });

  describe('Template Composition', () => {
    it('should compose multiple templates', async () => {
      const template1: TemplateDefinition = {
        id: 'template-1',
        name: 'Template 1',
        category: 'test',
        version: '1.0.0',
        parameters: {},
        transform: async () => ({ step1: 'completed' })
      };

      const template2: TemplateDefinition = {
        id: 'template-2',
        name: 'Template 2',
        category: 'test',
        version: '1.0.0',
        parameters: {},
        transform: async (context) => ({
          step1: context.previousResult?.step1,
          step2: 'completed'
        })
      };

      mockRegistry.get
        .mockResolvedValueOnce(template1)
        .mockResolvedValueOnce(template2);

      const result = await engine.compose([
        { templateId: 'template-1', parameters: {} },
        { templateId: 'template-2', parameters: {} }
      ]);

      expect(result.step1).toBe('completed');
      expect(result.step2).toBe('completed');
    });

    it('should handle composition errors', async () => {
      const template1: TemplateDefinition = {
        id: 'template-1',
        name: 'Template 1',
        category: 'test',
        version: '1.0.0',
        parameters: {},
        transform: async () => {
          throw new Error('Template 1 failed');
        }
      };

      mockRegistry.get.mockResolvedValue(template1);

      await expect(
        engine.compose([
          { templateId: 'template-1', parameters: {} }
        ])
      ).rejects.toThrow('Template 1 failed');
    });
  });

  describe('Template Pipeline', () => {
    it('should execute template pipeline', async () => {
      const pipeline = engine.createPipeline()
        .add('step1', async (data) => ({ ...data, step1: true }))
        .add('step2', async (data) => ({ ...data, step2: true }))
        .add('step3', async (data) => ({ ...data, step3: true }));

      const result = await pipeline.execute({ initial: true });

      expect(result).toEqual({
        initial: true,
        step1: true,
        step2: true,
        step3: true
      });
    });

    it('should handle pipeline errors with error handler', async () => {
      const errorHandler = vi.fn((error, data) => ({
        ...data,
        error: error.message
      }));

      const pipeline = engine.createPipeline()
        .add('step1', async () => {
          throw new Error('Pipeline error');
        })
        .onError(errorHandler);

      const result = await pipeline.execute({ initial: true });

      expect(errorHandler).toHaveBeenCalled();
      expect(result.error).toBe('Pipeline error');
    });
  });

  describe('Template Validation', () => {
    it('should validate template definition', async () => {
      const invalidTemplate = {
        // Missing required fields
        name: 'Invalid Template'
      };

      mockValidator.validateDefinition.mockRejectedValue(
        new Error('Invalid template definition')
      );

      await expect(
        engine.register(invalidTemplate as any)
      ).rejects.toThrow('Invalid template definition');
    });

    it('should validate template parameters', async () => {
      const template: TemplateDefinition = {
        id: 'param-template',
        name: 'Parameter Template',
        category: 'test',
        version: '1.0.0',
        parameters: {
          email: { 
            type: 'string', 
            required: true,
            pattern: '^[\\w-\\.]+@([\\w-]+\\.)+[\\w-]{2,4}$'
          }
        },
        transform: async () => ({ success: true })
      };

      mockRegistry.get.mockResolvedValue(template);
      mockValidator.validateParameters.mockImplementation(async (template, params) => {
        if (!params.email || !params.email.match(/^[\w-\.]+@([\w-]+\.)+[\w-]{2,4}$/)) {
          throw new Error('Invalid email');
        }
      });

      await expect(
        engine.process('param-template', { email: 'invalid' })
      ).rejects.toThrow('Invalid email');

      await expect(
        engine.process('param-template', { email: 'valid@example.com' })
      ).resolves.toEqual({ success: true });
    });
  });

  describe('Template Registry Operations', () => {
    it('should register a template', async () => {
      const template: TemplateDefinition = {
        id: 'new-template',
        name: 'New Template',
        category: 'test',
        version: '1.0.0',
        parameters: {},
        transform: async () => ({ registered: true })
      };

      await engine.register(template);

      expect(mockRegistry.register).toHaveBeenCalledWith(template);
    });

    it('should list templates with filter', () => {
      const templates = [
        { id: '1', category: 'test' },
        { id: '2', category: 'production' }
      ];

      mockRegistry.list.mockReturnValue(templates);

      const filtered = engine.listTemplates({ category: 'test' });

      expect(mockRegistry.list).toHaveBeenCalledWith({ category: 'test' });
      expect(filtered).toEqual(templates);
    });

    it('should remove a template', async () => {
      await engine.unregister('template-id');

      expect(mockRegistry.remove).toHaveBeenCalledWith('template-id');
    });

    it('should check template existence', () => {
      mockRegistry.exists.mockReturnValue(true);

      const exists = engine.exists('template-id');

      expect(exists).toBe(true);
      expect(mockRegistry.exists).toHaveBeenCalledWith('template-id');
    });
  });

  describe('Template Caching', () => {
    it('should respect cache settings', async () => {
      const engineWithoutCache = new TemplateEngine({
        registry: mockRegistry,
        validator: mockValidator,
        cacheEnabled: false
      });

      const template: TemplateDefinition = {
        id: 'no-cache-template',
        name: 'No Cache Template',
        category: 'test',
        version: '1.0.0',
        parameters: {},
        transform: vi.fn(async () => ({ value: Math.random() }))
      };

      mockRegistry.get.mockResolvedValue(template);

      // Process twice with same parameters
      await engineWithoutCache.process('no-cache-template', { key: 'value' });
      await engineWithoutCache.process('no-cache-template', { key: 'value' });

      // Without cache, transform should be called twice
      expect(template.transform).toHaveBeenCalledTimes(2);
    });

    it('should clear cache', async () => {
      const template: TemplateDefinition = {
        id: 'clear-cache-template',
        name: 'Clear Cache Template',
        category: 'test',
        version: '1.0.0',
        parameters: {},
        transform: vi.fn(async () => ({ value: 1 }))
      };

      mockRegistry.get.mockResolvedValue(template);

      // Process once to cache
      await engine.process('clear-cache-template', {});
      
      // Clear cache
      engine.clearCache();
      
      // Process again
      await engine.process('clear-cache-template', {});

      // Should be called twice since cache was cleared
      expect(template.transform).toHaveBeenCalledTimes(2);
    });
  });

  describe('Template Metadata', () => {
    it('should handle template metadata', async () => {
      const template: TemplateDefinition = {
        id: 'metadata-template',
        name: 'Metadata Template',
        category: 'test',
        version: '1.0.0',
        parameters: {},
        transform: async () => ({ success: true }),
        metadata: {
          author: 'Test Author',
          createdAt: '2024-01-01',
          tags: ['test', 'metadata'],
          documentation: 'https://example.com/docs'
        }
      };

      mockRegistry.get.mockResolvedValue(template);

      const metadata = await engine.getTemplateMetadata('metadata-template');

      expect(metadata).toEqual(template.metadata);
    });
  });

  describe('Error Recovery', () => {
    it('should recover from pre-processor errors', async () => {
      const template: TemplateDefinition = {
        id: 'recovery-template',
        name: 'Recovery Template',
        category: 'test',
        version: '1.0.0',
        parameters: {},
        preProcessors: [
          async () => {
            throw new Error('Pre-processor error');
          }
        ],
        transform: async () => ({ fallback: true })
      };

      mockRegistry.get.mockResolvedValue(template);

      const engineWithRecovery = new TemplateEngine({
        registry: mockRegistry,
        validator: mockValidator,
        errorRecovery: true
      });

      const result = await engineWithRecovery.process('recovery-template', {});

      expect(result.fallback).toBe(true);
    });

    it('should apply fallback on transform error', async () => {
      const template: TemplateDefinition = {
        id: 'fallback-template',
        name: 'Fallback Template',
        category: 'test',
        version: '1.0.0',
        parameters: {},
        transform: async () => {
          throw new Error('Transform error');
        },
        fallback: async () => ({ fallback: 'applied' })
      };

      mockRegistry.get.mockResolvedValue(template);

      const engineWithFallback = new TemplateEngine({
        registry: mockRegistry,
        validator: mockValidator,
        useFallback: true
      });

      const result = await engineWithFallback.process('fallback-template', {});

      expect(result.fallback).toBe('applied');
    });
  });
});

describe('TemplateRegistry', () => {
  let registry: TemplateRegistry;

  beforeEach(() => {
    registry = new TemplateRegistry();
  });

  describe('Registration', () => {
    it('should register a template', () => {
      const template: TemplateDefinition = {
        id: 'test-1',
        name: 'Test 1',
        category: 'test',
        version: '1.0.0',
        parameters: {},
        transform: async () => ({})
      };

      registry.register(template);
      expect(registry.exists('test-1')).toBe(true);
    });

    it('should prevent duplicate registration', () => {
      const template: TemplateDefinition = {
        id: 'duplicate',
        name: 'Duplicate',
        category: 'test',
        version: '1.0.0',
        parameters: {},
        transform: async () => ({})
      };

      registry.register(template);
      
      expect(() => {
        registry.register(template);
      }).toThrow('Template with ID duplicate already exists');
    });
  });

  describe('Retrieval', () => {
    it('should retrieve a registered template', () => {
      const template: TemplateDefinition = {
        id: 'retrieve-1',
        name: 'Retrieve 1',
        category: 'test',
        version: '1.0.0',
        parameters: {},
        transform: async () => ({})
      };

      registry.register(template);
      const retrieved = registry.get('retrieve-1');

      expect(retrieved).toEqual(template);
    });

    it('should return undefined for non-existent template', () => {
      const retrieved = registry.get('non-existent');
      expect(retrieved).toBeUndefined();
    });
  });

  describe('Listing', () => {
    beforeEach(() => {
      registry.register({
        id: 'test-1',
        name: 'Test 1',
        category: 'test',
        version: '1.0.0',
        tags: ['unit', 'test'],
        parameters: {},
        transform: async () => ({})
      });

      registry.register({
        id: 'prod-1',
        name: 'Prod 1',
        category: 'production',
        version: '1.0.0',
        tags: ['production', 'live'],
        parameters: {},
        transform: async () => ({})
      });

      registry.register({
        id: 'test-2',
        name: 'Test 2',
        category: 'test',
        version: '2.0.0',
        tags: ['integration', 'test'],
        parameters: {},
        transform: async () => ({})
      });
    });

    it('should list all templates', () => {
      const templates = registry.list();
      expect(templates).toHaveLength(3);
    });

    it('should filter by category', () => {
      const templates = registry.list({ category: 'test' });
      expect(templates).toHaveLength(2);
      expect(templates.every(t => t.category === 'test')).toBe(true);
    });

    it('should filter by tags', () => {
      const templates = registry.list({ tags: ['test'] });
      expect(templates).toHaveLength(2);
    });

    it('should filter by version', () => {
      const templates = registry.list({ version: '1.0.0' });
      expect(templates).toHaveLength(2);
    });

    it('should filter by multiple criteria', () => {
      const templates = registry.list({ 
        category: 'test',
        tags: ['unit']
      });
      expect(templates).toHaveLength(1);
      expect(templates[0].id).toBe('test-1');
    });
  });

  describe('Removal', () => {
    it('should remove a template', () => {
      const template: TemplateDefinition = {
        id: 'remove-1',
        name: 'Remove 1',
        category: 'test',
        version: '1.0.0',
        parameters: {},
        transform: async () => ({})
      };

      registry.register(template);
      expect(registry.exists('remove-1')).toBe(true);

      registry.remove('remove-1');
      expect(registry.exists('remove-1')).toBe(false);
    });

    it('should handle removal of non-existent template', () => {
      expect(() => {
        registry.remove('non-existent');
      }).not.toThrow();
    });
  });

  describe('Bulk Operations', () => {
    it('should register multiple templates', () => {
      const templates: TemplateDefinition[] = [
        {
          id: 'bulk-1',
          name: 'Bulk 1',
          category: 'test',
          version: '1.0.0',
          parameters: {},
          transform: async () => ({})
        },
        {
          id: 'bulk-2',
          name: 'Bulk 2',
          category: 'test',
          version: '1.0.0',
          parameters: {},
          transform: async () => ({})
        }
      ];

      registry.registerBulk(templates);

      expect(registry.exists('bulk-1')).toBe(true);
      expect(registry.exists('bulk-2')).toBe(true);
    });

    it('should clear all templates', () => {
      registry.register({
        id: 'clear-1',
        name: 'Clear 1',
        category: 'test',
        version: '1.0.0',
        parameters: {},
        transform: async () => ({})
      });

      expect(registry.list()).toHaveLength(1);

      registry.clear();

      expect(registry.list()).toHaveLength(0);
    });
  });
});
