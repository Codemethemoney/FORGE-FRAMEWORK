/**
 * Logger Utility
 * @module @forge/bmad-templates/utils
 * @version 1.0.0
 */

import winston from 'winston';

/**
 * Create a logger instance
 */
export function createLogger(module: string): winston.Logger {
  const logger = winston.createLogger({
    level: process.env.LOG_LEVEL || 'info',
    format: winston.format.combine(
      winston.format.timestamp(),
      winston.format.errors({ stack: true }),
      winston.format.json()
    ),
    defaultMeta: { module: `bmad-templates:${module}` },
    transports: [
      new winston.transports.Console({
        format: winston.format.combine(
          winston.format.colorize(),
          winston.format.simple()
        )
      })
    ]
  });

  // Add file transport in production
  if (process.env.NODE_ENV === 'production') {
    logger.add(new winston.transports.File({
      filename: 'logs/error.log',
      level: 'error'
    }));
    
    logger.add(new winston.transports.File({
      filename: 'logs/combined.log'
    }));
  }

  return logger;
}

/**
 * Template utilities
 */
export class TemplateUtils {
  /**
   * Generate unique ID for template
   */
  static generateTemplateId(name: string, version: string): string {
    const sanitized = name.toLowerCase().replace(/\s+/g, '-');
    return `${sanitized}-${version.replace(/\./g, '-')}`;
  }

  /**
   * Validate semantic version
   */
  static isValidVersion(version: string): boolean {
    return /^\d+\.\d+\.\d+(-[a-zA-Z0-9]+)?$/.test(version);
  }

  /**
   * Compare versions
   */
  static compareVersions(v1: string, v2: string): number {
    const parts1 = v1.split('.').map(Number);
    const parts2 = v2.split('.').map(Number);

    for (let i = 0; i < 3; i++) {
      const p1 = parts1[i] || 0;
      const p2 = parts2[i] || 0;
      
      if (p1 > p2) return 1;
      if (p1 < p2) return -1;
    }

    return 0;
  }

  /**
   * Merge template questions
   */
  static mergeQuestions(
    base: any[],
    additional: any[]
  ): any[] {
    const merged = [...base];
    const ids = new Set(base.map(q => q.id));

    for (const question of additional) {
      if (!ids.has(question.id)) {
        merged.push(question);
      }
    }

    return merged;
  }

  /**
   * Calculate template complexity score
   */
  static calculateComplexity(template: any): number {
    let complexity = 0;

    // Questions complexity
    complexity += template.questions.length * 0.1;
    
    // Contracts complexity
    complexity += template.contracts.length * 0.2;
    
    // Decomposition depth
    if (template.decompositionStrategy) {
      complexity += template.decompositionStrategy.maxDepth * 0.3;
      complexity += template.decompositionStrategy.rules.length * 0.1;
    }
    
    // Validations
    complexity += template.validations.length * 0.15;

    return Math.min(complexity, 10);
  }

  /**
   * Estimate execution time
   */
  static estimateExecutionTime(template: any): number {
    const baseTime = 1000; // 1 second base
    
    // Add time for questions
    const questionTime = template.questions.filter((q: any) => q.required).length * 500;
    
    // Add time for contracts
    const contractTime = template.contracts.length * 1000;
    
    // Add time for decomposition
    const decompositionTime = template.decompositionStrategy
      ? template.decompositionStrategy.maxDepth * 2000
      : 0;
    
    return baseTime + questionTime + contractTime + decompositionTime;
  }

  /**
   * Sanitize template name
   */
  static sanitizeName(name: string): string {
    return name
      .trim()
      .replace(/[^a-zA-Z0-9\s-]/g, '')
      .replace(/\s+/g, ' ')
      .substring(0, 100);
  }

  /**
   * Generate template description from questions
   */
  static generateDescription(template: any): string {
    const features: string[] = [];
    
    // Extract key features from questions
    for (const question of template.questions.slice(0, 5)) {
      if (question.category === 'technology' && question.default) {
        features.push(question.default);
      }
    }
    
    const domain = template.domain.replace(/-/g, ' ');
    const pattern = template.pattern.replace(/-/g, ' ');
    
    return `A ${pattern} pattern ${domain} template with ${features.join(', ')}`;
  }

  /**
   * Calculate template score
   */
  static calculateScore(template: any): number {
    let score = 0;
    
    // Success rate weight
    score += (template.successRate || 0) * 40;
    
    // Usage count weight (logarithmic)
    const usageScore = Math.min(Math.log10(template.usageCount + 1) * 10, 20);
    score += usageScore;
    
    // Completeness weight
    const completeness = 
      (template.questions.length > 0 ? 10 : 0) +
      (template.contracts.length > 0 ? 10 : 0) +
      (template.validations.length > 0 ? 10 : 0) +
      (template.decompositionStrategy ? 10 : 0);
    score += completeness;
    
    return Math.min(score, 100);
  }

  /**
   * Format template for export
   */
  static formatForExport(template: any): any {
    const exported = { ...template };
    
    // Remove internal fields
    delete exported._internal;
    delete exported._cache;
    
    // Format dates
    if (exported.created) {
      exported.created = exported.created.toISOString();
    }
    if (exported.updated) {
      exported.updated = exported.updated.toISOString();
    }
    if (exported.lastUsed) {
      exported.lastUsed = exported.lastUsed.toISOString();
    }
    
    return exported;
  }

  /**
   * Parse template from import
   */
  static parseFromImport(data: any): any {
    const parsed = { ...data };
    
    // Parse dates
    if (parsed.created) {
      parsed.created = new Date(parsed.created);
    }
    if (parsed.updated) {
      parsed.updated = new Date(parsed.updated);
    }
    if (parsed.lastUsed) {
      parsed.lastUsed = new Date(parsed.lastUsed);
    }
    
    return parsed;
  }
}

/**
 * Performance monitoring utilities
 */
export class PerformanceMonitor {
  private marks: Map<string, number> = new Map();
  private measures: Map<string, number[]> = new Map();

  /**
   * Mark a performance point
   */
  mark(name: string): void {
    this.marks.set(name, performance.now());
  }

  /**
   * Measure between two marks
   */
  measure(name: string, startMark: string, endMark?: string): number {
    const start = this.marks.get(startMark);
    const end = endMark ? this.marks.get(endMark) : performance.now();
    
    if (!start) {
      throw new Error(`Start mark ${startMark} not found`);
    }
    
    const duration = (end || performance.now()) - start;
    
    if (!this.measures.has(name)) {
      this.measures.set(name, []);
    }
    
    this.measures.get(name)!.push(duration);
    
    return duration;
  }

  /**
   * Get average measure
   */
  getAverage(name: string): number {
    const measures = this.measures.get(name);
    
    if (!measures || measures.length === 0) {
      return 0;
    }
    
    return measures.reduce((a, b) => a + b, 0) / measures.length;
  }

  /**
   * Get all measures
   */
  getMeasures(name: string): number[] {
    return this.measures.get(name) || [];
  }

  /**
   * Clear marks and measures
   */
  clear(): void {
    this.marks.clear();
    this.measures.clear();
  }

  /**
   * Get performance summary
   */
  getSummary(): Record<string, any> {
    const summary: Record<string, any> = {};
    
    for (const [name, measures] of this.measures) {
      const sorted = [...measures].sort((a, b) => a - b);
      
      summary[name] = {
        count: measures.length,
        avg: this.getAverage(name),
        min: sorted[0],
        max: sorted[sorted.length - 1],
        p50: sorted[Math.floor(sorted.length * 0.5)],
        p95: sorted[Math.floor(sorted.length * 0.95)],
        p99: sorted[Math.floor(sorted.length * 0.99)]
      };
    }
    
    return summary;
  }
}
