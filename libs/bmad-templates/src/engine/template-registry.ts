/**
 * Template Registry - Central registry for all B-Mad templates
 * @module @forge/bmad-templates/engine
 * @version 1.0.0
 */

import { EventEmitter } from 'eventemitter3';
import { v4 as uuidv4 } from 'uuid';
import {
  BMadTemplate,
  TemplateRegistryEntry,
  TemplateMetadata,
  TemplateStatistics,
  TemplateDomain,
  TemplatePattern,
  TemplateSelectionCriteria
} from '../types';
import { createLogger } from '../utils/logger';

/**
 * Template registry for managing all available templates
 */
export class TemplateRegistry extends EventEmitter {
  private templates: Map<string, TemplateRegistryEntry>;
  private templatesByDomain: Map<TemplateDomain, Set<string>>;
  private templatesByPattern: Map<TemplatePattern, Set<string>>;
  private templatesByTag: Map<string, Set<string>>;
  private logger: ReturnType<typeof createLogger>;

  constructor() {
    super();
    this.templates = new Map();
    this.templatesByDomain = new Map();
    this.templatesByPattern = new Map();
    this.templatesByTag = new Map();
    this.logger = createLogger('TemplateRegistry');
  }

  /**
   * Register a new template
   */
  registerTemplate(
    template: BMadTemplate,
    metadata?: Partial<TemplateMetadata>
  ): void {
    if (this.templates.has(template.id)) {
      this.logger.warn('Template already registered, updating', {
        templateId: template.id
      });
    }

    // Create registry entry
    const entry: TemplateRegistryEntry = {
      template,
      metadata: this.createMetadata(template, metadata),
      statistics: this.createInitialStatistics()
    };

    // Store in main registry
    this.templates.set(template.id, entry);

    // Update indexes
    this.updateIndexes(template);

    // Emit registration event
    this.emit('template:registered', {
      templateId: template.id,
      domain: template.domain,
      pattern: template.pattern
    });

    this.logger.info('Template registered', {
      templateId: template.id,
      name: template.name,
      version: template.version
    });
  }

  /**
   * Unregister a template
   */
  unregisterTemplate(templateId: string): boolean {
    const entry = this.templates.get(templateId);
    if (!entry) {
      this.logger.warn('Template not found for unregistration', { templateId });
      return false;
    }

    // Remove from indexes
    this.removeFromIndexes(entry.template);

    // Remove from main registry
    this.templates.delete(templateId);

    // Emit unregistration event
    this.emit('template:unregistered', { templateId });

    this.logger.info('Template unregistered', { templateId });
    return true;
  }

  /**
   * Get template by ID
   */
  getTemplate(templateId: string): BMadTemplate | undefined {
    return this.templates.get(templateId)?.template;
  }

  /**
   * Get all templates
   */
  getAllTemplates(): BMadTemplate[] {
    return Array.from(this.templates.values()).map(entry => entry.template);
  }

  /**
   * Get templates by domain
   */
  getTemplatesByDomain(domain: TemplateDomain): BMadTemplate[] {
    const ids = this.templatesByDomain.get(domain) || new Set();
    return Array.from(ids)
      .map(id => this.templates.get(id)?.template)
      .filter((t): t is BMadTemplate => t !== undefined);
  }

  /**
   * Get templates by pattern
   */
  getTemplatesByPattern(pattern: TemplatePattern): BMadTemplate[] {
    const ids = this.templatesByPattern.get(pattern) || new Set();
    return Array.from(ids)
      .map(id => this.templates.get(id)?.template)
      .filter((t): t is BMadTemplate => t !== undefined);
  }

  /**
   * Get templates by tag
   */
  getTemplatesByTag(tag: string): BMadTemplate[] {
    const ids = this.templatesByTag.get(tag) || new Set();
    return Array.from(ids)
      .map(id => this.templates.get(id)?.template)
      .filter((t): t is BMadTemplate => t !== undefined);
  }

  /**
   * Search templates by criteria
   */
  searchTemplates(criteria: TemplateSelectionCriteria): BMadTemplate[] {
    let results = this.getAllTemplates();

    if (criteria.domain) {
      results = results.filter(t => t.domain === criteria.domain);
    }

    if (criteria.pattern) {
      results = results.filter(t => t.pattern === criteria.pattern);
    }

    if (criteria.minConfidence !== undefined) {
      results = results.filter(t => 
        (t.successRate || 0) >= criteria.minConfidence!
      );
    }

    if (criteria.tags && criteria.tags.length > 0) {
      results = results.filter(t =>
        criteria.tags!.some(tag => t.tags.includes(tag))
      );
    }

    if (criteria.excludeDeprecated) {
      results = results.filter(t => !t.deprecated);
    }

    return results;
  }

  /**
   * Update template statistics
   */
  updateStatistics(
    templateId: string,
    update: Partial<TemplateStatistics>
  ): void {
    const entry = this.templates.get(templateId);
    if (!entry) {
      this.logger.warn('Template not found for statistics update', { templateId });
      return;
    }

    // Merge statistics
    Object.assign(entry.statistics, update);
    entry.statistics.lastModified = new Date();

    // Calculate trending score
    entry.statistics.trendingScore = this.calculateTrendingScore(entry.statistics);

    this.emit('template:statistics-updated', {
      templateId,
      statistics: entry.statistics
    });
  }

  /**
   * Get template statistics
   */
  getStatistics(templateId: string): TemplateStatistics | undefined {
    return this.templates.get(templateId)?.statistics;
  }

  /**
   * Get template metadata
   */
  getMetadata(templateId: string): TemplateMetadata | undefined {
    return this.templates.get(templateId)?.metadata;
  }

  /**
   * Update template metadata
   */
  updateMetadata(
    templateId: string,
    update: Partial<TemplateMetadata>
  ): void {
    const entry = this.templates.get(templateId);
    if (!entry) {
      this.logger.warn('Template not found for metadata update', { templateId });
      return;
    }

    Object.assign(entry.metadata, update);

    this.emit('template:metadata-updated', {
      templateId,
      metadata: entry.metadata
    });
  }

  /**
   * Get template count
   */
  getTemplateCount(): number {
    return this.templates.size;
  }

  /**
   * Get templates by success rate
   */
  getTopTemplates(limit: number = 10): BMadTemplate[] {
    return Array.from(this.templates.values())
      .sort((a, b) => 
        (b.statistics.averageConfidence || 0) - (a.statistics.averageConfidence || 0)
      )
      .slice(0, limit)
      .map(entry => entry.template);
  }

  /**
   * Get trending templates
   */
  getTrendingTemplates(limit: number = 10): BMadTemplate[] {
    return Array.from(this.templates.values())
      .sort((a, b) => 
        (b.statistics.trendingScore || 0) - (a.statistics.trendingScore || 0)
      )
      .slice(0, limit)
      .map(entry => entry.template);
  }

  /**
   * Clear all templates
   */
  clear(): void {
    this.templates.clear();
    this.templatesByDomain.clear();
    this.templatesByPattern.clear();
    this.templatesByTag.clear();
    
    this.emit('registry:cleared');
    this.logger.info('Registry cleared');
  }

  /**
   * Export registry to JSON
   */
  exportToJSON(): string {
    const data = {
      templates: Array.from(this.templates.entries()).map(([id, entry]) => ({
        id,
        template: entry.template,
        metadata: entry.metadata,
        statistics: entry.statistics
      })),
      exportedAt: new Date().toISOString(),
      version: '1.0.0'
    };

    return JSON.stringify(data, null, 2);
  }

  /**
   * Import registry from JSON
   */
  importFromJSON(json: string): void {
    try {
      const data = JSON.parse(json);
      
      // Clear existing templates
      this.clear();

      // Import templates
      for (const item of data.templates) {
        const entry: TemplateRegistryEntry = {
          template: item.template,
          metadata: item.metadata,
          statistics: item.statistics
        };

        this.templates.set(item.id, entry);
        this.updateIndexes(item.template);
      }

      this.emit('registry:imported', {
        count: data.templates.length
      });

      this.logger.info('Registry imported', {
        count: data.templates.length
      });
    } catch (error) {
      this.logger.error('Failed to import registry', error as Error);
      throw new Error(`Failed to import registry: ${(error as Error).message}`);
    }
  }

  // Private helper methods

  private createMetadata(
    template: BMadTemplate,
    partial?: Partial<TemplateMetadata>
  ): TemplateMetadata {
    return {
      category: template.domain,
      keywords: this.extractKeywords(template),
      dependencies: [],
      compatibleVersions: ['1.0.0'],
      ...partial
    };
  }

  private createInitialStatistics(): TemplateStatistics {
    return {
      totalUsage: 0,
      successCount: 0,
      failureCount: 0,
      averageExecutionTime: 0,
      averageConfidence: 0,
      lastModified: new Date(),
      trendingScore: 0
    };
  }

  private updateIndexes(template: BMadTemplate): void {
    // Index by domain
    if (!this.templatesByDomain.has(template.domain)) {
      this.templatesByDomain.set(template.domain, new Set());
    }
    this.templatesByDomain.get(template.domain)!.add(template.id);

    // Index by pattern
    if (!this.templatesByPattern.has(template.pattern)) {
      this.templatesByPattern.set(template.pattern, new Set());
    }
    this.templatesByPattern.get(template.pattern)!.add(template.id);

    // Index by tags
    for (const tag of template.tags) {
      if (!this.templatesByTag.has(tag)) {
        this.templatesByTag.set(tag, new Set());
      }
      this.templatesByTag.get(tag)!.add(template.id);
    }
  }

  private removeFromIndexes(template: BMadTemplate): void {
    // Remove from domain index
    this.templatesByDomain.get(template.domain)?.delete(template.id);

    // Remove from pattern index
    this.templatesByPattern.get(template.pattern)?.delete(template.id);

    // Remove from tag indexes
    for (const tag of template.tags) {
      this.templatesByTag.get(tag)?.delete(template.id);
    }
  }

  private extractKeywords(template: BMadTemplate): string[] {
    const keywords: string[] = [];
    
    // Extract from name
    keywords.push(...template.name.toLowerCase().split(/\s+/));
    
    // Extract from description
    keywords.push(...template.description.toLowerCase().split(/\s+/)
      .filter(word => word.length > 3));
    
    // Add tags
    keywords.push(...template.tags);
    
    // Add domain and pattern
    keywords.push(template.domain, template.pattern);
    
    // Remove duplicates
    return Array.from(new Set(keywords));
  }

  private calculateTrendingScore(stats: TemplateStatistics): number {
    // Calculate based on recent usage and success rate
    const recencyWeight = 0.4;
    const successWeight = 0.3;
    const usageWeight = 0.3;

    const daysSinceModified = 
      (Date.now() - stats.lastModified.getTime()) / (1000 * 60 * 60 * 24);
    const recencyScore = Math.max(0, 1 - daysSinceModified / 30);

    const successRate = stats.totalUsage > 0
      ? stats.successCount / stats.totalUsage
      : 0;

    const usageScore = Math.min(stats.totalUsage / 100, 1);

    return (
      recencyScore * recencyWeight +
      successRate * successWeight +
      usageScore * usageWeight
    );
  }
}
