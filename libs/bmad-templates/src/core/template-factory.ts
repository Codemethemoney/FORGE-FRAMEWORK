/**
 * @fileoverview Core Template Factory for B-Mad Templates
 * @module @forge/bmad-templates/core
 */

import { EventEmitter } from 'eventemitter3';
import { v4 as uuidv4 } from 'uuid';
import { TemplateDefinition, TemplateInstance, TemplateConfig, TemplateMetadata } from '../types';
import { TemplateValidator } from '../validation/template-validator';
import { TemplateCache } from '../cache/template-cache';
import { createLogger } from '../utils/logger';

const logger = createLogger('template-factory');

/**
 * Factory for creating, managing, and instantiating B-Mad templates
 */
export class TemplateFactory extends EventEmitter {
  private validator: TemplateValidator;
  private cache: TemplateCache;
  private templates: Map<string, TemplateDefinition>;
  private instances: Map<string, TemplateInstance>;
  private config: TemplateConfig;

  constructor(config: TemplateConfig = {}) {
    super();
    this.config = {
      maxInstances: 1000,
      cacheEnabled: true,
      validationStrict: true,
      ...config
    };
    
    this.validator = new TemplateValidator();
    this.cache = new TemplateCache();
    this.templates = new Map();
    this.instances = new Map();
  }

  /**
   * Register a new template definition
   */
  async registerTemplate(definition: TemplateDefinition): Promise<void> {
    const startTime = Date.now();
    
    try {
      // Validate template definition
      if (this.config.validationStrict) {
        await this.validator.validateDefinition(definition);
      }

      // Check for duplicates
      if (this.templates.has(definition.id)) {
        throw new Error(`Template with ID ${definition.id} already exists`);
      }

      // Store template
      this.templates.set(definition.id, definition);
      
      // Cache if enabled
      if (this.config.cacheEnabled) {
        await this.cache.set(definition.id, definition);
      }

      this.emit('template:registered', {
        templateId: definition.id,
        name: definition.name,
        category: definition.category,
        duration: Date.now() - startTime
      });

      logger.info(`Template registered: ${definition.name} (${definition.id})`);
    } catch (error) {
      this.emit('template:error', {
        action: 'register',
        templateId: definition.id,
        error
      });
      throw error;
    }
  }

  /**
   * Create an instance of a template
   */
  async createInstance(
    templateId: string,
    parameters: Record<string, any> = {}
  ): Promise<TemplateInstance> {
    const startTime = Date.now();

    try {
      // Get template definition
      const template = await this.getTemplate(templateId);
      if (!template) {
        throw new Error(`Template ${templateId} not found`);
      }

      // Validate parameters
      if (this.config.validationStrict) {
        await this.validator.validateParameters(template, parameters);
      }

      // Check instance limit
      if (this.instances.size >= this.config.maxInstances!) {
        this.cleanupOldInstances();
      }

      // Create instance
      const instance: TemplateInstance = {
        id: uuidv4(),
        templateId,
        parameters,
        metadata: {
          createdAt: new Date().toISOString(),
          createdBy: parameters.userId || 'system',
          version: template.version,
          tags: [...(template.tags || []), ...(parameters.tags || [])]
        },
        state: 'initialized',
        result: null
      };

      // Apply template transformations
      instance.result = await this.applyTemplate(template, parameters);

      // Store instance
      this.instances.set(instance.id, instance);
      instance.state = 'created';

      this.emit('instance:created', {
        instanceId: instance.id,
        templateId,
        duration: Date.now() - startTime
      });

      logger.info(`Instance created: ${instance.id} from template ${templateId}`);
      return instance;
    } catch (error) {
      this.emit('instance:error', {
        action: 'create',
        templateId,
        error
      });
      throw error;
    }
  }

  /**
   * Apply template transformations
   */
  private async applyTemplate(
    template: TemplateDefinition,
    parameters: Record<string, any>
  ): Promise<any> {
    const context = this.buildContext(template, parameters);
    
    // Execute pre-processors
    for (const processor of template.preProcessors || []) {
      await processor(context);
    }

    // Apply main transformation
    let result = await template.transform(context);

    // Execute post-processors
    for (const processor of template.postProcessors || []) {
      result = await processor(result, context);
    }

    return result;
  }

  /**
   * Build execution context
   */
  private buildContext(
    template: TemplateDefinition,
    parameters: Record<string, any>
  ): Record<string, any> {
    return {
      templateId: template.id,
      templateName: template.name,
      version: template.version,
      parameters,
      metadata: template.metadata,
      utils: this.getContextUtils(),
      timestamp: new Date().toISOString()
    };
  }

  /**
   * Get utility functions for context
   */
  private getContextUtils(): Record<string, Function> {
    return {
      uuid: () => uuidv4(),
      timestamp: () => new Date().toISOString(),
      capitalize: (str: string) => str.charAt(0).toUpperCase() + str.slice(1),
      camelCase: (str: string) => str.replace(/-([a-z])/g, g => g[1].toUpperCase()),
      snakeCase: (str: string) => str.replace(/([A-Z])/g, '_$1').toLowerCase(),
      kebabCase: (str: string) => str.replace(/([A-Z])/g, '-$1').toLowerCase()
    };
  }

  /**
   * Get a template by ID
   */
  async getTemplate(templateId: string): Promise<TemplateDefinition | null> {
    // Check memory
    if (this.templates.has(templateId)) {
      return this.templates.get(templateId)!;
    }

    // Check cache
    if (this.config.cacheEnabled) {
      const cached = await this.cache.get(templateId);
      if (cached) {
        this.templates.set(templateId, cached);
        return cached;
      }
    }

    return null;
  }

  /**
   * Get an instance by ID
   */
  getInstance(instanceId: string): TemplateInstance | undefined {
    return this.instances.get(instanceId);
  }

  /**
   * Update a template
   */
  async updateTemplate(
    templateId: string,
    updates: Partial<TemplateDefinition>
  ): Promise<void> {
    const template = await this.getTemplate(templateId);
    if (!template) {
      throw new Error(`Template ${templateId} not found`);
    }

    const updated = {
      ...template,
      ...updates,
      version: this.incrementVersion(template.version),
      metadata: {
        ...template.metadata,
        updatedAt: new Date().toISOString()
      }
    };

    // Validate updated template
    if (this.config.validationStrict) {
      await this.validator.validateDefinition(updated);
    }

    // Update storage
    this.templates.set(templateId, updated);
    
    if (this.config.cacheEnabled) {
      await this.cache.set(templateId, updated);
    }

    this.emit('template:updated', { templateId, version: updated.version });
    logger.info(`Template updated: ${templateId} to version ${updated.version}`);
  }

  /**
   * Delete a template
   */
  async deleteTemplate(templateId: string): Promise<void> {
    const template = await this.getTemplate(templateId);
    if (!template) {
      throw new Error(`Template ${templateId} not found`);
    }

    // Check for active instances
    const activeInstances = Array.from(this.instances.values())
      .filter(i => i.templateId === templateId);
    
    if (activeInstances.length > 0) {
      throw new Error(`Cannot delete template with ${activeInstances.length} active instances`);
    }

    // Remove from storage
    this.templates.delete(templateId);
    
    if (this.config.cacheEnabled) {
      await this.cache.delete(templateId);
    }

    this.emit('template:deleted', { templateId });
    logger.info(`Template deleted: ${templateId}`);
  }

  /**
   * List all templates
   */
  listTemplates(filter?: {
    category?: string;
    tags?: string[];
    search?: string;
  }): TemplateDefinition[] {
    let templates = Array.from(this.templates.values());

    if (filter) {
      if (filter.category) {
        templates = templates.filter(t => t.category === filter.category);
      }
      
      if (filter.tags && filter.tags.length > 0) {
        templates = templates.filter(t => 
          filter.tags!.some(tag => t.tags?.includes(tag))
        );
      }
      
      if (filter.search) {
        const searchLower = filter.search.toLowerCase();
        templates = templates.filter(t =>
          t.name.toLowerCase().includes(searchLower) ||
          t.description?.toLowerCase().includes(searchLower)
        );
      }
    }

    return templates;
  }

  /**
   * Clone a template
   */
  async cloneTemplate(
    templateId: string,
    newName: string
  ): Promise<TemplateDefinition> {
    const template = await this.getTemplate(templateId);
    if (!template) {
      throw new Error(`Template ${templateId} not found`);
    }

    const cloned: TemplateDefinition = {
      ...template,
      id: uuidv4(),
      name: newName,
      version: '1.0.0',
      metadata: {
        ...template.metadata,
        clonedFrom: templateId,
        createdAt: new Date().toISOString()
      }
    };

    await this.registerTemplate(cloned);
    
    this.emit('template:cloned', {
      originalId: templateId,
      clonedId: cloned.id
    });

    return cloned;
  }

  /**
   * Export templates
   */
  async exportTemplates(templateIds?: string[]): Promise<string> {
    const templates = templateIds
      ? await Promise.all(templateIds.map(id => this.getTemplate(id)))
      : Array.from(this.templates.values());

    return JSON.stringify({
      version: '1.0.0',
      exportedAt: new Date().toISOString(),
      templates: templates.filter(Boolean)
    }, null, 2);
  }

  /**
   * Import templates
   */
  async importTemplates(data: string): Promise<number> {
    const parsed = JSON.parse(data);
    const templates = parsed.templates || [];
    
    let imported = 0;
    for (const template of templates) {
      try {
        await this.registerTemplate(template);
        imported++;
      } catch (error) {
        logger.error(`Failed to import template ${template.id}:`, error);
      }
    }

    this.emit('templates:imported', { count: imported });
    return imported;
  }

  /**
   * Cleanup old instances
   */
  private cleanupOldInstances(): void {
    const instances = Array.from(this.instances.entries());
    const sorted = instances.sort((a, b) => 
      new Date(a[1].metadata.createdAt).getTime() -
      new Date(b[1].metadata.createdAt).getTime()
    );

    // Remove oldest 20%
    const toRemove = Math.floor(sorted.length * 0.2);
    for (let i = 0; i < toRemove; i++) {
      this.instances.delete(sorted[i][0]);
    }

    logger.info(`Cleaned up ${toRemove} old instances`);
  }

  /**
   * Increment version number
   */
  private incrementVersion(version: string): string {
    const parts = version.split('.');
    const patch = parseInt(parts[2] || '0', 10) + 1;
    return `${parts[0]}.${parts[1]}.${patch}`;
  }

  /**
   * Get factory statistics
   */
  getStats(): Record<string, any> {
    return {
      totalTemplates: this.templates.size,
      totalInstances: this.instances.size,
      categories: this.getCategoryStats(),
      cacheStats: this.cache.getStats(),
      memoryUsage: process.memoryUsage()
    };
  }

  /**
   * Get category statistics
   */
  private getCategoryStats(): Record<string, number> {
    const stats: Record<string, number> = {};
    for (const template of this.templates.values()) {
      stats[template.category] = (stats[template.category] || 0) + 1;
    }
    return stats;
  }

  /**
   * Shutdown factory
   */
  async shutdown(): Promise<void> {
    this.removeAllListeners();
    this.templates.clear();
    this.instances.clear();
    await this.cache.clear();
    logger.info('Template factory shut down');
  }
}
