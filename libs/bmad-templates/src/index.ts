/**
 * B-Mad Template Management System
 * @module @forge/bmad-templates
 * @version 1.0.0
 * @description Reusable patterns and templates for common development scenarios
 */

// Export types
export * from './types';

// Export template engine
export { TemplateEngine, TemplateEngineConfig } from './engine/template-engine';
export { TemplateRegistry } from './engine/template-registry';

// Export pattern matcher
export { PatternMatcher, PatternMatcherConfig, PatternMatchResult } from './patterns/pattern-matcher';

// Export validator
export { TemplateValidator, TemplateValidatorConfig } from './validation/template-validator';

// Export cache
export { TemplateCache, TemplateCacheConfig, CacheStatistics } from './cache/template-cache';

// Export learning system
export { 
  TemplateLearningSystem, 
  LearningConfig,
  LearningInsights 
} from './learning/template-learning';

// Export templates
export { webTemplates, createWebAppTemplate, createPWATemplate, createSPATemplate, createSSGTemplate } from './templates/web/web-app-template';
export { apiTemplates, createRESTAPITemplate, createGraphQLAPITemplate, createWebSocketAPITemplate, createGRPCAPITemplate } from './templates/api/api-service-template';
export { mlTemplates, createMLModelTemplate, createDeepLearningTemplate, createComputerVisionTemplate, createNLPModelTemplate } from './templates/ml/ml-model-template';
export { dataPipelineTemplates, createETLPipelineTemplate, createStreamProcessingTemplate, createDataLakeTemplate } from './templates/data/data-pipeline-template';
export { mobileTemplates, createMobileAppTemplate, createIOSNativeTemplate, createAndroidNativeTemplate } from './templates/mobile/mobile-app-template';

// Export utilities
export { createLogger, TemplateUtils, PerformanceMonitor } from './utils/logger';

// Default template engine instance
import { TemplateEngine } from './engine/template-engine';
import { TemplateRegistry } from './engine/template-registry';
import { webTemplates } from './templates/web/web-app-template';
import { apiTemplates } from './templates/api/api-service-template';
import { mlTemplates } from './templates/ml/ml-model-template';
import { dataPipelineTemplates } from './templates/data/data-pipeline-template';
import { mobileTemplates } from './templates/mobile/mobile-app-template';

/**
 * Create and configure default template engine
 */
export function createDefaultTemplateEngine(): TemplateEngine {
  const engine = new TemplateEngine({
    maxCacheSize: 1000,
    cacheTTL: 3600000,
    enableLearning: true,
    confidenceThreshold: 0.7,
    parallelizationEnabled: true
  });

  // Register all built-in templates
  const registry = (engine as any).registry as TemplateRegistry;
  
  // Register web templates
  webTemplates.forEach(template => registry.registerTemplate(template));
  
  // Register API templates
  apiTemplates.forEach(template => registry.registerTemplate(template));
  
  // Register ML templates
  mlTemplates.forEach(template => registry.registerTemplate(template));
  
  // Register data pipeline templates
  dataPipelineTemplates.forEach(template => registry.registerTemplate(template));
  
  // Register mobile templates
  mobileTemplates.forEach(template => registry.registerTemplate(template));

  return engine;
}

// Export default instance
export const defaultTemplateEngine = createDefaultTemplateEngine();

/**
 * Template Management System API
 */
export class BMadTemplateSystem {
  private engine: TemplateEngine;
  private learning: TemplateLearningSystem;

  constructor(config?: {
    engineConfig?: TemplateEngineConfig;
    learningConfig?: LearningConfig;
  }) {
    this.engine = new TemplateEngine(config?.engineConfig);
    this.learning = new TemplateLearningSystem(config?.learningConfig);
  }

  /**
   * Process a prompt and generate task structure
   */
  async processPrompt(
    prompt: string,
    domain?: TemplateDomain
  ): Promise<TemplateInstantiationResult | null> {
    // Select and instantiate template
    const result = await this.engine.applyTemplate(prompt, domain);
    
    if (result && this.learning) {
      // Record for learning (async, don't wait)
      const template = await this.engine.selectTemplate(prompt, domain);
      if (template) {
        const context = await (this.engine as any).createContext(
          prompt,
          domain,
          template.template
        );
        
        const metrics: PerformanceMetrics = {
          executionTime: 0,
          memoryUsage: process.memoryUsage().heapUsed,
          cpuUsage: process.cpuUsage().user,
          taskCount: 1,
          successRate: result.confidence,
          errorCount: 0,
          retryCount: 0
        };
        
        this.learning.recordExecution(
          template.template,
          context,
          result,
          metrics
        ).catch(err => console.error('Learning recording failed:', err));
      }
    }
    
    return result;
  }

  /**
   * Get template recommendations for a prompt
   */
  async getRecommendations(
    prompt: string,
    limit: number = 5
  ): Promise<TemplateMatch[]> {
    const matches: TemplateMatch[] = [];
    
    // Try each domain
    for (const domain of Object.values(TemplateDomain)) {
      const match = await this.engine.selectTemplate(prompt, domain);
      if (match) {
        matches.push(match);
      }
    }
    
    // Sort by confidence and limit
    return matches
      .sort((a, b) => b.confidence - a.confidence)
      .slice(0, limit);
  }

  /**
   * Get insights for a template
   */
  async getTemplateInsights(templateId: string): Promise<LearningInsights | null> {
    return this.learning.getInsights(templateId);
  }

  /**
   * Register custom template
   */
  registerTemplate(template: BMadTemplate): void {
    const registry = (this.engine as any).registry as TemplateRegistry;
    registry.registerTemplate(template);
  }

  /**
   * Get all available templates
   */
  getAllTemplates(): BMadTemplate[] {
    const registry = (this.engine as any).registry as TemplateRegistry;
    return registry.getAllTemplates();
  }

  /**
   * Search templates
   */
  searchTemplates(criteria: TemplateSelectionCriteria): BMadTemplate[] {
    const registry = (this.engine as any).registry as TemplateRegistry;
    return registry.searchTemplates(criteria);
  }

  /**
   * Validate a template
   */
  async validateTemplate(template: BMadTemplate): Promise<TemplateValidationResult> {
    const validator = (this.engine as any).validator as TemplateValidator;
    return validator.validateTemplate(template);
  }

  /**
   * Clear all caches
   */
  clearCaches(): void {
    const cache = (this.engine as any).cache as TemplateCache;
    cache.clear();
  }

  /**
   * Get system statistics
   */
  getStatistics(): {
    templates: number;
    cacheStats: CacheStatistics;
    learningEnabled: boolean;
  } {
    const registry = (this.engine as any).registry as TemplateRegistry;
    const cache = (this.engine as any).cache as TemplateCache;
    
    return {
      templates: registry.getTemplateCount(),
      cacheStats: cache.getStatistics(),
      learningEnabled: (this.learning as any).config.enableLearning
    };
  }

  /**
   * Shutdown the system
   */
  async shutdown(): Promise<void> {
    await this.learning.shutdown();
  }
}

// Export default system instance
export const bmadTemplates = new BMadTemplateSystem();

// Type guards
export function isBMadTemplate(obj: any): obj is BMadTemplate {
  return obj &&
    typeof obj.id === 'string' &&
    typeof obj.name === 'string' &&
    typeof obj.version === 'string' &&
    obj.domain &&
    obj.pattern &&
    Array.isArray(obj.questions) &&
    Array.isArray(obj.contracts);
}

export function isTemplateQuestion(obj: any): obj is TemplateQuestion {
  return obj &&
    typeof obj.id === 'string' &&
    typeof obj.question === 'string' &&
    typeof obj.type === 'string' &&
    typeof obj.required === 'boolean';
}

// Re-export commonly used types for convenience
import {
  BMadTemplate,
  TemplateDomain,
  TemplatePattern,
  TemplateQuestion,
  TemplateContext,
  TemplateInstantiationResult,
  TemplateMatch,
  TemplateSelectionCriteria,
  TemplateValidationResult,
  PerformanceMetrics,
  LearningInsights
} from './types';

export {
  BMadTemplate,
  TemplateDomain,
  TemplatePattern,
  TemplateQuestion,
  TemplateContext,
  TemplateInstantiationResult,
  TemplateMatch,
  TemplateSelectionCriteria,
  TemplateValidationResult,
  PerformanceMetrics,
  LearningInsights
};
