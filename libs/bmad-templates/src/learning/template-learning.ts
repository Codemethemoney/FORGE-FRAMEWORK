/**
 * Template Learning System
 * @module @forge/bmad-templates/learning
 * @version 1.0.0
 */

import { EventEmitter } from 'eventemitter3';
import { v4 as uuidv4 } from 'uuid';
import * as fs from 'fs/promises';
import * as path from 'path';
import { Matrix } from 'ml-matrix';
import {
  BMadTemplate,
  TemplateLearningData,
  TemplateContext,
  TemplateInstantiationResult,
  PerformanceMetrics,
  UserFeedback,
  TemplateDomain,
  TemplatePattern
} from '../types';
import { createLogger } from '../utils/logger';

/**
 * Learning configuration
 */
export interface LearningConfig {
  enableLearning?: boolean;
  dataPath?: string;
  maxDataPoints?: number;
  minDataForLearning?: number;
  learningRate?: number;
  updateInterval?: number;
  persistData?: boolean;
}

/**
 * Learning insights
 */
export interface LearningInsights {
  templateId: string;
  totalExecutions: number;
  averageConfidence: number;
  averageExecutionTime: number;
  successRate: number;
  commonPatterns: Pattern[];
  recommendations: string[];
  trends: TrendData[];
}

/**
 * Pattern identified from learning
 */
export interface Pattern {
  type: string;
  frequency: number;
  confidence: number;
  description: string;
}

/**
 * Trend data
 */
export interface TrendData {
  metric: string;
  direction: 'up' | 'down' | 'stable';
  change: number;
  period: string;
}

/**
 * Template learning system for continuous improvement
 */
export class TemplateLearningSystem extends EventEmitter {
  private config: Required<LearningConfig>;
  private logger: ReturnType<typeof createLogger>;
  private learningData: Map<string, TemplateLearningData[]>;
  private patterns: Map<string, Pattern[]>;
  private models: Map<string, any>; // ML models per template
  private updateTimer?: NodeJS.Timer;

  constructor(config: LearningConfig = {}) {
    super();
    
    this.config = {
      enableLearning: config.enableLearning ?? true,
      dataPath: config.dataPath || './learning-data',
      maxDataPoints: config.maxDataPoints || 10000,
      minDataForLearning: config.minDataForLearning || 100,
      learningRate: config.learningRate || 0.01,
      updateInterval: config.updateInterval || 3600000, // 1 hour
      persistData: config.persistData ?? true
    };
    
    this.logger = createLogger('TemplateLearning');
    this.learningData = new Map();
    this.patterns = new Map();
    this.models = new Map();
    
    if (this.config.enableLearning) {
      this.initialize();
    }
  }

  /**
   * Initialize learning system
   */
  private async initialize(): Promise<void> {
    try {
      // Load existing learning data if persisting
      if (this.config.persistData) {
        await this.loadLearningData();
      }
      
      // Start periodic updates
      if (this.config.updateInterval > 0) {
        this.updateTimer = setInterval(
          () => this.updateModels(),
          this.config.updateInterval
        );
      }
      
      this.logger.info('Learning system initialized', {
        enableLearning: this.config.enableLearning,
        dataPath: this.config.dataPath
      });
      
    } catch (error) {
      this.logger.error('Failed to initialize learning system', error as Error);
    }
  }

  /**
   * Record learning data
   */
  async recordExecution(
    template: BMadTemplate,
    context: TemplateContext,
    result: TemplateInstantiationResult,
    metrics: PerformanceMetrics,
    feedback?: UserFeedback
  ): Promise<void> {
    if (!this.config.enableLearning) {
      return;
    }
    
    const data: TemplateLearningData = {
      templateId: template.id,
      executionId: uuidv4(),
      input: context,
      output: result,
      performance: metrics,
      feedback,
      timestamp: new Date()
    };
    
    // Add to learning data
    if (!this.learningData.has(template.id)) {
      this.learningData.set(template.id, []);
    }
    
    const templateData = this.learningData.get(template.id)!;
    templateData.push(data);
    
    // Limit data points
    if (templateData.length > this.config.maxDataPoints) {
      templateData.shift(); // Remove oldest
    }
    
    // Extract patterns
    await this.extractPatterns(template.id, data);
    
    // Update model if enough data
    if (templateData.length >= this.config.minDataForLearning) {
      await this.updateModel(template.id);
    }
    
    // Persist data if configured
    if (this.config.persistData) {
      await this.persistDataPoint(template.id, data);
    }
    
    this.emit('learning:data-recorded', {
      templateId: template.id,
      executionId: data.executionId,
      dataPoints: templateData.length
    });
    
    this.logger.debug('Execution recorded for learning', {
      templateId: template.id,
      confidence: result.confidence,
      executionTime: metrics.executionTime
    });
  }

  /**
   * Get learning insights for a template
   */
  async getInsights(templateId: string): Promise<LearningInsights | null> {
    const data = this.learningData.get(templateId);
    
    if (!data || data.length < this.config.minDataForLearning) {
      return null;
    }
    
    // Calculate metrics
    const totalExecutions = data.length;
    const avgConfidence = this.calculateAverageConfidence(data);
    const avgExecutionTime = this.calculateAverageExecutionTime(data);
    const successRate = this.calculateSuccessRate(data);
    
    // Get patterns
    const patterns = this.patterns.get(templateId) || [];
    
    // Generate recommendations
    const recommendations = await this.generateRecommendations(
      templateId,
      data,
      patterns
    );
    
    // Analyze trends
    const trends = this.analyzeTrends(data);
    
    return {
      templateId,
      totalExecutions,
      averageConfidence: avgConfidence,
      averageExecutionTime: avgExecutionTime,
      successRate,
      commonPatterns: patterns,
      recommendations,
      trends
    };
  }

  /**
   * Predict performance for a context
   */
  async predictPerformance(
    templateId: string,
    context: TemplateContext
  ): Promise<{
    estimatedTime: number;
    estimatedConfidence: number;
    estimatedSuccess: boolean;
  } | null> {
    const model = this.models.get(templateId);
    
    if (!model) {
      return null;
    }
    
    try {
      // Convert context to feature vector
      const features = this.contextToFeatures(context);
      
      // Make prediction
      const prediction = await this.makePrediction(model, features);
      
      return {
        estimatedTime: prediction.time,
        estimatedConfidence: prediction.confidence,
        estimatedSuccess: prediction.success > 0.5
      };
      
    } catch (error) {
      this.logger.error('Prediction failed', error as Error);
      return null;
    }
  }

  /**
   * Suggest template improvements
   */
  async suggestImprovements(templateId: string): Promise<string[]> {
    const insights = await this.getInsights(templateId);
    
    if (!insights) {
      return [];
    }
    
    const suggestions: string[] = [];
    
    // Based on confidence
    if (insights.averageConfidence < 0.7) {
      suggestions.push('Consider adding more specific questions for better context');
      suggestions.push('Review and update validation rules');
    }
    
    // Based on execution time
    if (insights.averageExecutionTime > 5000) {
      suggestions.push('Optimize decomposition strategy for parallel execution');
      suggestions.push('Consider caching frequently used components');
    }
    
    // Based on success rate
    if (insights.successRate < 0.8) {
      suggestions.push('Analyze failure patterns and add preventive validations');
      suggestions.push('Improve error handling and recovery mechanisms');
    }
    
    // Based on patterns
    for (const pattern of insights.commonPatterns) {
      if (pattern.type === 'repeated_error' && pattern.frequency > 0.2) {
        suggestions.push(`Address recurring issue: ${pattern.description}`);
      }
      
      if (pattern.type === 'slow_step' && pattern.frequency > 0.3) {
        suggestions.push(`Optimize slow component: ${pattern.description}`);
      }
    }
    
    // Based on trends
    for (const trend of insights.trends) {
      if (trend.metric === 'confidence' && trend.direction === 'down') {
        suggestions.push('Investigate declining confidence trend');
      }
      
      if (trend.metric === 'execution_time' && trend.direction === 'up') {
        suggestions.push('Address increasing execution time');
      }
    }
    
    return suggestions;
  }

  /**
   * Extract patterns from execution data
   */
  private async extractPatterns(
    templateId: string,
    data: TemplateLearningData
  ): Promise<void> {
    const patterns: Pattern[] = [];
    
    // Check for error patterns
    if (data.performance.errorCount > 0) {
      patterns.push({
        type: 'error',
        frequency: 1,
        confidence: 0.9,
        description: `Errors occurred during execution`
      });
    }
    
    // Check for performance patterns
    if (data.performance.executionTime > 10000) {
      patterns.push({
        type: 'slow_execution',
        frequency: 1,
        confidence: 0.8,
        description: 'Execution took longer than expected'
      });
    }
    
    // Check for retry patterns
    if (data.performance.retryCount > 0) {
      patterns.push({
        type: 'retry_needed',
        frequency: data.performance.retryCount / 3, // Normalize
        confidence: 0.7,
        description: `Required ${data.performance.retryCount} retries`
      });
    }
    
    // Check for low confidence
    if (data.output.confidence < 0.5) {
      patterns.push({
        type: 'low_confidence',
        frequency: 1,
        confidence: 0.9,
        description: 'Low confidence in result'
      });
    }
    
    // Check feedback patterns if available
    if (data.feedback) {
      if (data.feedback.rating < 3) {
        patterns.push({
          type: 'negative_feedback',
          frequency: 1,
          confidence: 1.0,
          description: 'User provided negative feedback'
        });
      }
      
      if (data.feedback.issues && data.feedback.issues.length > 0) {
        patterns.push({
          type: 'reported_issues',
          frequency: data.feedback.issues.length / 10, // Normalize
          confidence: 1.0,
          description: `User reported ${data.feedback.issues.length} issues`
        });
      }
    }
    
    // Update pattern history
    if (!this.patterns.has(templateId)) {
      this.patterns.set(templateId, []);
    }
    
    const existingPatterns = this.patterns.get(templateId)!;
    
    // Merge with existing patterns
    for (const pattern of patterns) {
      const existing = existingPatterns.find(p => 
        p.type === pattern.type && p.description === pattern.description
      );
      
      if (existing) {
        // Update frequency
        existing.frequency = (existing.frequency + pattern.frequency) / 2;
        existing.confidence = (existing.confidence + pattern.confidence) / 2;
      } else {
        existingPatterns.push(pattern);
      }
    }
    
    // Keep only significant patterns
    this.patterns.set(
      templateId,
      existingPatterns.filter(p => p.frequency > 0.1)
    );
  }

  /**
   * Update ML model for a template
   */
  private async updateModel(templateId: string): Promise<void> {
    const data = this.learningData.get(templateId);
    
    if (!data || data.length < this.config.minDataForLearning) {
      return;
    }
    
    try {
      // Prepare training data
      const features: number[][] = [];
      const targets: number[][] = [];
      
      for (const point of data) {
        const feature = this.contextToFeatures(point.input);
        const target = [
          point.performance.executionTime / 10000, // Normalize
          point.output.confidence,
          point.performance.successRate
        ];
        
        features.push(feature);
        targets.push(target);
      }
      
      // Create or update model (simple linear regression for now)
      const X = new Matrix(features);
      const Y = new Matrix(targets);
      
      // Simple least squares solution: β = (X'X)^(-1)X'Y
      const XtX = X.transpose().mmul(X);
      const XtY = X.transpose().mmul(Y);
      
      let model;
      try {
        const beta = XtX.inverse().mmul(XtY);
        model = { beta, features: features[0].length };
      } catch (error) {
        // Fallback to simple average if matrix is singular
        model = {
          avgTime: targets.reduce((a, b) => a + b[0], 0) / targets.length,
          avgConfidence: targets.reduce((a, b) => a + b[1], 0) / targets.length,
          avgSuccess: targets.reduce((a, b) => a + b[2], 0) / targets.length
        };
      }
      
      this.models.set(templateId, model);
      
      this.emit('learning:model-updated', {
        templateId,
        dataPoints: data.length
      });
      
      this.logger.debug('Model updated', {
        templateId,
        dataPoints: data.length
      });
      
    } catch (error) {
      this.logger.error('Failed to update model', error as Error);
    }
  }

  /**
   * Update all models
   */
  private async updateModels(): Promise<void> {
    const templates = Array.from(this.learningData.keys());
    
    for (const templateId of templates) {
      await this.updateModel(templateId);
    }
    
    this.logger.info('All models updated', {
      count: templates.length
    });
  }

  /**
   * Convert context to feature vector
   */
  private contextToFeatures(context: TemplateContext): number[] {
    const features: number[] = [];
    
    // Domain features
    features.push(this.domainToNumber(context.domain));
    
    // Prompt length
    features.push(context.prompt.length / 1000); // Normalize
    
    // Answer count
    features.push(context.answers.size / 20); // Normalize
    
    // Requirement count
    features.push(context.requirements.length / 10); // Normalize
    
    // Constraint count
    features.push(context.constraints.length / 10); // Normalize
    
    // Confidence
    features.push(context.confidence);
    
    return features;
  }

  /**
   * Convert domain to number
   */
  private domainToNumber(domain: TemplateDomain): number {
    const domainMap: Record<TemplateDomain, number> = {
      [TemplateDomain.WEB_APP]: 0.1,
      [TemplateDomain.API_SERVICE]: 0.2,
      [TemplateDomain.MOBILE_APP]: 0.3,
      [TemplateDomain.DATA_PIPELINE]: 0.4,
      [TemplateDomain.ML_MODEL]: 0.5,
      [TemplateDomain.INFRASTRUCTURE]: 0.6,
      [TemplateDomain.SECURITY]: 0.7,
      [TemplateDomain.TESTING]: 0.8,
      [TemplateDomain.DOCUMENTATION]: 0.9,
      [TemplateDomain.MONITORING]: 1.0
    };
    
    return domainMap[domain] || 0.5;
  }

  /**
   * Make prediction using model
   */
  private async makePrediction(
    model: any,
    features: number[]
  ): Promise<{ time: number; confidence: number; success: number }> {
    if (model.beta) {
      // Linear regression model
      const X = new Matrix([features]);
      const prediction = X.mmul(model.beta);
      
      return {
        time: prediction.get(0, 0) * 10000, // Denormalize
        confidence: Math.min(Math.max(prediction.get(0, 1), 0), 1),
        success: Math.min(Math.max(prediction.get(0, 2), 0), 1)
      };
    } else {
      // Fallback to averages
      return {
        time: model.avgTime * 10000,
        confidence: model.avgConfidence,
        success: model.avgSuccess
      };
    }
  }

  /**
   * Calculate average confidence
   */
  private calculateAverageConfidence(data: TemplateLearningData[]): number {
    if (data.length === 0) return 0;
    
    const sum = data.reduce((acc, d) => acc + d.output.confidence, 0);
    return sum / data.length;
  }

  /**
   * Calculate average execution time
   */
  private calculateAverageExecutionTime(data: TemplateLearningData[]): number {
    if (data.length === 0) return 0;
    
    const sum = data.reduce((acc, d) => acc + d.performance.executionTime, 0);
    return sum / data.length;
  }

  /**
   * Calculate success rate
   */
  private calculateSuccessRate(data: TemplateLearningData[]): number {
    if (data.length === 0) return 0;
    
    const successful = data.filter(d => 
      d.performance.errorCount === 0 && d.output.confidence > 0.5
    ).length;
    
    return successful / data.length;
  }

  /**
   * Generate recommendations
   */
  private async generateRecommendations(
    templateId: string,
    data: TemplateLearningData[],
    patterns: Pattern[]
  ): Promise<string[]> {
    const recommendations: string[] = [];
    
    // Recent performance trend
    const recent = data.slice(-10);
    const older = data.slice(-20, -10);
    
    if (recent.length > 0 && older.length > 0) {
      const recentAvg = this.calculateAverageConfidence(recent);
      const olderAvg = this.calculateAverageConfidence(older);
      
      if (recentAvg < olderAvg * 0.9) {
        recommendations.push('Performance declining - investigate recent changes');
      }
      
      if (recentAvg > olderAvg * 1.1) {
        recommendations.push('Performance improving - document successful optimizations');
      }
    }
    
    // Pattern-based recommendations
    for (const pattern of patterns) {
      if (pattern.type === 'error' && pattern.frequency > 0.3) {
        recommendations.push('High error rate - improve error handling');
      }
      
      if (pattern.type === 'slow_execution' && pattern.frequency > 0.4) {
        recommendations.push('Frequent slow executions - optimize performance');
      }
      
      if (pattern.type === 'low_confidence' && pattern.frequency > 0.3) {
        recommendations.push('Low confidence common - enhance validation');
      }
    }
    
    return recommendations;
  }

  /**
   * Analyze trends
   */
  private analyzeTrends(data: TemplateLearningData[]): TrendData[] {
    const trends: TrendData[] = [];
    
    if (data.length < 10) {
      return trends;
    }
    
    // Split into periods
    const midPoint = Math.floor(data.length / 2);
    const firstHalf = data.slice(0, midPoint);
    const secondHalf = data.slice(midPoint);
    
    // Confidence trend
    const firstConfidence = this.calculateAverageConfidence(firstHalf);
    const secondConfidence = this.calculateAverageConfidence(secondHalf);
    const confidenceChange = (secondConfidence - firstConfidence) / firstConfidence;
    
    trends.push({
      metric: 'confidence',
      direction: confidenceChange > 0.05 ? 'up' : 
                confidenceChange < -0.05 ? 'down' : 'stable',
      change: confidenceChange,
      period: 'last_half'
    });
    
    // Execution time trend
    const firstTime = this.calculateAverageExecutionTime(firstHalf);
    const secondTime = this.calculateAverageExecutionTime(secondHalf);
    const timeChange = (secondTime - firstTime) / firstTime;
    
    trends.push({
      metric: 'execution_time',
      direction: timeChange > 0.05 ? 'up' : 
                timeChange < -0.05 ? 'down' : 'stable',
      change: timeChange,
      period: 'last_half'
    });
    
    // Success rate trend
    const firstSuccess = this.calculateSuccessRate(firstHalf);
    const secondSuccess = this.calculateSuccessRate(secondHalf);
    const successChange = (secondSuccess - firstSuccess) / Math.max(firstSuccess, 0.01);
    
    trends.push({
      metric: 'success_rate',
      direction: successChange > 0.05 ? 'up' : 
                successChange < -0.05 ? 'down' : 'stable',
      change: successChange,
      period: 'last_half'
    });
    
    return trends;
  }

  /**
   * Load learning data from disk
   */
  private async loadLearningData(): Promise<void> {
    try {
      const dataPath = this.config.dataPath;
      
      // Check if directory exists
      try {
        await fs.access(dataPath);
      } catch {
        // Directory doesn't exist, create it
        await fs.mkdir(dataPath, { recursive: true });
        return;
      }
      
      // Load data files
      const files = await fs.readdir(dataPath);
      
      for (const file of files) {
        if (file.endsWith('.json')) {
          const templateId = file.replace('.json', '');
          const filePath = path.join(dataPath, file);
          
          try {
            const content = await fs.readFile(filePath, 'utf-8');
            const data = JSON.parse(content);
            
            // Convert dates
            data.forEach((d: any) => {
              d.timestamp = new Date(d.timestamp);
            });
            
            this.learningData.set(templateId, data);
            
            this.logger.debug('Loaded learning data', {
              templateId,
              dataPoints: data.length
            });
            
          } catch (error) {
            this.logger.error(`Failed to load data for ${templateId}`, error as Error);
          }
        }
      }
      
    } catch (error) {
      this.logger.error('Failed to load learning data', error as Error);
    }
  }

  /**
   * Persist data point to disk
   */
  private async persistDataPoint(
    templateId: string,
    data: TemplateLearningData
  ): Promise<void> {
    try {
      const dataPath = this.config.dataPath;
      const filePath = path.join(dataPath, `${templateId}.json`);
      
      // Get all data for template
      const allData = this.learningData.get(templateId) || [];
      
      // Write to file
      await fs.writeFile(
        filePath,
        JSON.stringify(allData, null, 2),
        'utf-8'
      );
      
    } catch (error) {
      this.logger.error('Failed to persist data point', error as Error);
    }
  }

  /**
   * Clear learning data
   */
  clearData(templateId?: string): void {
    if (templateId) {
      this.learningData.delete(templateId);
      this.patterns.delete(templateId);
      this.models.delete(templateId);
      
      this.logger.info('Learning data cleared', { templateId });
    } else {
      this.learningData.clear();
      this.patterns.clear();
      this.models.clear();
      
      this.logger.info('All learning data cleared');
    }
    
    this.emit('learning:data-cleared', { templateId });
  }

  /**
   * Shutdown learning system
   */
  async shutdown(): Promise<void> {
    if (this.updateTimer) {
      clearInterval(this.updateTimer);
    }
    
    // Save all data if persisting
    if (this.config.persistData) {
      for (const [templateId, data] of this.learningData) {
        const filePath = path.join(this.config.dataPath, `${templateId}.json`);
        
        try {
          await fs.writeFile(
            filePath,
            JSON.stringify(data, null, 2),
            'utf-8'
          );
        } catch (error) {
          this.logger.error(`Failed to save data for ${templateId}`, error as Error);
        }
      }
    }
    
    this.logger.info('Learning system shutdown complete');
  }
}
