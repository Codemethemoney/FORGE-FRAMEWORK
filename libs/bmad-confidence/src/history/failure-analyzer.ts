/**
 * Failure Analyzer for Confidence Scoring
 * Analyzes and learns from confidence scoring failures
 */

import { EventEmitter } from 'eventemitter3';
import { ConfidenceScore } from '../types/confidence-types';

export interface FailureRecord {
  id: string;
  taskId: string;
  taskType: string;
  timestamp: number;
  predictedConfidence: ConfidenceScore;
  actualOutcome: number;
  error: number;
  errorType: 'overconfidence' | 'underconfidence';
  factors: Map<string, number>;
  rootCause?: string;
  impactLevel: 'low' | 'medium' | 'high' | 'critical';
  metadata?: {
    duration?: number;
    retries?: number;
    strategy?: string;
    agentId?: string;
    errorDetails?: string;
  };
}

export interface FailurePattern {
  id: string;
  name: string;
  description: string;
  frequency: number;
  taskTypes: string[];
  commonFactors: Map<string, { min: number; max: number }>;
  avgError: number;
  rootCauses: Map<string, number>; // Cause -> frequency
  preventionStrategies: string[];
  examples: string[]; // Task IDs
}

export interface FailureAnalysis {
  totalFailures: number;
  failureRate: number;
  averageError: number;
  byType: {
    overconfidence: number;
    underconfidence: number;
  };
  byImpact: Map<string, number>;
  byTaskType: Map<string, {
    count: number;
    avgError: number;
    mostCommonCause: string;
  }>;
  topPatterns: FailurePattern[];
  rootCauses: Map<string, number>;
  recommendations: string[];
}

export interface RootCauseAnalysis {
  taskId: string;
  primaryCause: string;
  contributingFactors: string[];
  confidence: number;
  evidence: Map<string, any>;
  suggestedActions: string[];
}

export class FailureAnalyzer extends EventEmitter {
  private records: Map<string, FailureRecord>;
  private patterns: Map<string, FailurePattern>;
  private rootCauseRules: Map<string, (record: FailureRecord) => boolean>;
  private taskTypeIndex: Map<string, Set<string>>;
  private impactIndex: Map<string, Set<string>>;
  private maxRecords: number;
  private errorThreshold: number;
  private patternThreshold: number;

  constructor(config?: {
    maxRecords?: number;
    errorThreshold?: number;
    patternThreshold?: number;
  }) {
    super();
    
    this.records = new Map();
    this.patterns = new Map();
    this.rootCauseRules = new Map();
    this.taskTypeIndex = new Map();
    this.impactIndex = new Map();
    
    this.maxRecords = config?.maxRecords || 10000;
    this.errorThreshold = config?.errorThreshold || 0.2;
    this.patternThreshold = config?.patternThreshold || 5;
    
    this.initializeRootCauseRules();
  }

  /**
   * Record a failure
   */
  recordFailure(
    taskId: string,
    taskType: string,
    predicted: ConfidenceScore,
    actual: number,
    factors: Map<string, number>,
    metadata?: any
  ): string {
    const error = Math.abs(predicted - actual);
    const errorType = predicted > actual ? 'overconfidence' : 'underconfidence';
    const impactLevel = this.assessImpactLevel(error, predicted, actual);
    
    const recordId = `failure_${Date.now()}_${taskId}`;
    
    const record: FailureRecord = {
      id: recordId,
      taskId,
      taskType,
      timestamp: Date.now(),
      predictedConfidence: predicted,
      actualOutcome: actual,
      error,
      errorType,
      factors: new Map(factors),
      impactLevel,
      metadata,
    };

    // Analyze root cause
    const rootCause = this.analyzeRootCause(record);
    record.rootCause = rootCause.primaryCause;

    this.addRecord(record);
    this.indexRecord(record);
    this.detectPatterns(record);
    
    this.emit('failure:recorded', record);
    
    // Trigger alert for high/critical failures
    if (impactLevel === 'high' || impactLevel === 'critical') {
      this.emit('failure:alert', {
        record,
        rootCause,
        severity: impactLevel,
      });
    }
    
    return recordId;
  }

  /**
   * Analyze failures
   */
  analyzeFailures(
    filter?: {
      taskType?: string;
      startTime?: number;
      endTime?: number;
      impactLevel?: string;
    }
  ): FailureAnalysis {
    let records = Array.from(this.records.values());
    
    // Apply filters
    if (filter) {
      if (filter.taskType) {
        records = records.filter(r => r.taskType === filter.taskType);
      }
      if (filter.startTime) {
        records = records.filter(r => r.timestamp >= filter.startTime);
      }
      if (filter.endTime) {
        records = records.filter(r => r.timestamp <= filter.endTime);
      }
      if (filter.impactLevel) {
        records = records.filter(r => r.impactLevel === filter.impactLevel);
      }
    }

    if (records.length === 0) {
      return this.getEmptyAnalysis();
    }

    // Calculate statistics
    const totalFailures = records.length;
    const avgError = this.mean(records.map(r => r.error));
    
    // Count by error type
    const overconfidence = records.filter(r => r.errorType === 'overconfidence').length;
    const underconfidence = records.filter(r => r.errorType === 'underconfidence').length;
    
    // Count by impact level
    const byImpact = new Map<string, number>();
    for (const record of records) {
      byImpact.set(
        record.impactLevel,
        (byImpact.get(record.impactLevel) || 0) + 1
      );
    }

    // Analyze by task type
    const byTaskType = this.analyzeByTaskType(records);
    
    // Get top patterns
    const topPatterns = Array.from(this.patterns.values())
      .sort((a, b) => b.frequency - a.frequency)
      .slice(0, 10);

    // Aggregate root causes
    const rootCauses = this.aggregateRootCauses(records);
    
    // Generate recommendations
    const recommendations = this.generateRecommendations(
      records,
      topPatterns,
      rootCauses
    );

    return {
      totalFailures,
      failureRate: 1.0, // All records here are failures
      averageError: avgError,
      byType: {
        overconfidence: overconfidence / totalFailures,
        underconfidence: underconfidence / totalFailures,
      },
      byImpact,
      byTaskType,
      topPatterns,
      rootCauses,
      recommendations,
    };
  }

  /**
   * Perform root cause analysis
   */
  analyzeRootCause(record: FailureRecord): RootCauseAnalysis {
    const evidence = new Map<string, any>();
    const contributingFactors: string[] = [];
    
    // Check each root cause rule
    const possibleCauses: Array<{ cause: string; confidence: number }> = [];
    
    for (const [cause, rule] of this.rootCauseRules) {
      if (rule(record)) {
        possibleCauses.push({ cause, confidence: 0.8 });
      }
    }

    // Analyze factors
    for (const [factor, value] of record.factors) {
      if (factor === 'clarification' && value < 0.5) {
        contributingFactors.push('Poor clarification');
        evidence.set('clarification_score', value);
      }
      if (factor === 'validation' && value < 0.6) {
        contributingFactors.push('Insufficient validation');
        evidence.set('validation_score', value);
      }
      if (factor === 'complexity' && value > 7) {
        contributingFactors.push('High complexity');
        evidence.set('complexity_level', value);
      }
    }

    // Determine primary cause
    let primaryCause = 'Unknown';
    let confidence = 0.5;
    
    if (possibleCauses.length > 0) {
      // Sort by confidence and take the highest
      possibleCauses.sort((a, b) => b.confidence - a.confidence);
      primaryCause = possibleCauses[0].cause;
      confidence = possibleCauses[0].confidence;
    }

    // Generate suggested actions
    const suggestedActions = this.generateSuggestedActions(
      primaryCause,
      contributingFactors,
      record
    );

    return {
      taskId: record.taskId,
      primaryCause,
      contributingFactors,
      confidence,
      evidence,
      suggestedActions,
    };
  }

  /**
   * Find similar failures
   */
  findSimilarFailures(
    taskType: string,
    error: number,
    factors: Map<string, number>,
    limit: number = 10
  ): FailureRecord[] {
    const candidates = this.taskTypeIndex.get(taskType);
    if (!candidates || candidates.size === 0) {
      return [];
    }

    // Calculate similarity scores
    const similarities: Array<{ record: FailureRecord; score: number }> = [];
    
    for (const recordId of candidates) {
      const record = this.records.get(recordId);
      if (!record) continue;
      
      const similarity = this.calculateSimilarity(
        error,
        factors,
        record.error,
        record.factors
      );
      
      similarities.push({ record, score: similarity });
    }

    // Sort by similarity and return top matches
    return similarities
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map(s => s.record);
  }

  /**
   * Get failure patterns
   */
  getPatterns(
    filter?: {
      taskType?: string;
      minFrequency?: number;
      impactLevel?: string;
    }
  ): FailurePattern[] {
    let patterns = Array.from(this.patterns.values());
    
    if (filter?.taskType) {
      patterns = patterns.filter(p => p.taskTypes.includes(filter.taskType));
    }
    
    if (filter?.minFrequency) {
      patterns = patterns.filter(p => p.frequency >= filter.minFrequency);
    }
    
    return patterns.sort((a, b) => b.frequency - a.frequency);
  }

  /**
   * Learn from failures to improve future predictions
   */
  learnFromFailures(taskType?: string): {
    adjustments: Map<string, number>;
    rules: string[];
    confidence: number;
  } {
    let records = Array.from(this.records.values());
    
    if (taskType) {
      records = records.filter(r => r.taskType === taskType);
    }

    if (records.length < 10) {
      return {
        adjustments: new Map(),
        rules: ['Insufficient data for learning'],
        confidence: 0.1,
      };
    }

    // Calculate factor adjustments
    const adjustments = new Map<string, number>();
    
    // Analyze overconfidence vs underconfidence
    const overconfidenceRecords = records.filter(r => r.errorType === 'overconfidence');
    const underconfidenceRecords = records.filter(r => r.errorType === 'underconfidence');
    
    if (overconfidenceRecords.length > underconfidenceRecords.length * 1.5) {
      adjustments.set('base_confidence', -0.1); // Reduce base confidence
      adjustments.set('complexity_weight', 0.1); // Increase complexity penalty
    } else if (underconfidenceRecords.length > overconfidenceRecords.length * 1.5) {
      adjustments.set('base_confidence', 0.05); // Increase base confidence
      adjustments.set('validation_weight', 0.1); // Increase validation importance
    }

    // Analyze factor correlations with failures
    const factorCorrelations = this.analyzeFactorCorrelations(records);
    for (const [factor, correlation] of factorCorrelations) {
      if (Math.abs(correlation) > 0.3) {
        adjustments.set(`${factor}_weight`, -correlation * 0.2);
      }
    }

    // Generate rules based on patterns
    const rules = this.generateLearningRules(records, this.patterns);
    
    // Calculate learning confidence
    const confidence = Math.min(records.length / 100, 1) * 0.8;

    return {
      adjustments,
      rules,
      confidence,
    };
  }

  /**
   * Get recent failures
   */
  getRecent(limit: number = 10): FailureRecord[] {
    return Array.from(this.records.values())
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, limit);
  }

  /**
   * Get critical failures
   */
  getCritical(): FailureRecord[] {
    return Array.from(this.records.values())
      .filter(r => r.impactLevel === 'critical')
      .sort((a, b) => b.timestamp - a.timestamp);
  }

  /**
   * Clear old records
   */
  cleanup(olderThan?: number): number {
    const cutoff = olderThan || Date.now() - (90 * 24 * 60 * 60 * 1000); // 90 days
    const toRemove: string[] = [];
    
    for (const [id, record] of this.records) {
      if (record.timestamp < cutoff) {
        toRemove.push(id);
      }
    }
    
    for (const id of toRemove) {
      const record = this.records.get(id);
      if (record) {
        this.removeRecord(record);
      }
    }
    
    this.emit('cleanup:complete', { removed: toRemove.length });
    
    return toRemove.length;
  }

  // Private helper methods

  private initializeRootCauseRules(): void {
    // Insufficient clarification
    this.rootCauseRules.set('insufficient_clarification', (record) => {
      const clarification = record.factors.get('clarification') || 0;
      return clarification < 0.4 && record.error > this.errorThreshold;
    });

    // Poor validation
    this.rootCauseRules.set('poor_validation', (record) => {
      const validation = record.factors.get('validation') || 0;
      return validation < 0.5 && record.error > this.errorThreshold;
    });

    // Complexity underestimation
    this.rootCauseRules.set('complexity_underestimation', (record) => {
      const complexity = record.factors.get('complexity') || 0;
      return complexity > 7 && record.errorType === 'overconfidence';
    });

    // Missing dependencies
    this.rootCauseRules.set('missing_dependencies', (record) => {
      const dependencies = record.factors.get('dependencies') || 0;
      return dependencies > 5 && record.error > this.errorThreshold;
    });

    // Insufficient historical data
    this.rootCauseRules.set('insufficient_history', (record) => {
      const historical = record.factors.get('historical') || 0;
      return historical < 0.3 && record.error > this.errorThreshold * 1.5;
    });

    // Time pressure
    this.rootCauseRules.set('time_pressure', (record) => {
      const time = record.factors.get('time') || 0;
      return time < 0.4 && record.errorType === 'underconfidence';
    });

    // Agent inexperience
    this.rootCauseRules.set('agent_inexperience', (record) => {
      const expertise = record.factors.get('expertise') || 0;
      return expertise < 0.5 && record.error > this.errorThreshold;
    });
  }

  private assessImpactLevel(
    error: number,
    predicted: ConfidenceScore,
    actual: number
  ): 'low' | 'medium' | 'high' | 'critical' {
    // Critical: High confidence but complete failure
    if (predicted > 0.8 && actual < 0.3) {
      return 'critical';
    }
    
    // High: Large error
    if (error > 0.5) {
      return 'high';
    }
    
    // Medium: Moderate error
    if (error > 0.3) {
      return 'medium';
    }
    
    // Low: Small error
    return 'low';
  }

  private addRecord(record: FailureRecord): void {
    this.records.set(record.id, record);
    
    // Enforce size limit
    if (this.records.size > this.maxRecords) {
      const oldest = this.findOldestRecord();
      if (oldest) {
        this.removeRecord(oldest);
      }
    }
  }

  private removeRecord(record: FailureRecord): void {
    this.records.delete(record.id);
    
    // Remove from indices
    const typeIndex = this.taskTypeIndex.get(record.taskType);
    if (typeIndex) {
      typeIndex.delete(record.id);
    }
    
    const impactIndex = this.impactIndex.get(record.impactLevel);
    if (impactIndex) {
      impactIndex.delete(record.id);
    }
  }

  private indexRecord(record: FailureRecord): void {
    // Index by task type
    if (!this.taskTypeIndex.has(record.taskType)) {
      this.taskTypeIndex.set(record.taskType, new Set());
    }
    this.taskTypeIndex.get(record.taskType)!.add(record.id);
    
    // Index by impact level
    if (!this.impactIndex.has(record.impactLevel)) {
      this.impactIndex.set(record.impactLevel, new Set());
    }
    this.impactIndex.get(record.impactLevel)!.add(record.id);
  }

  private detectPatterns(record: FailureRecord): void {
    // Find similar failures
    const similar = this.findSimilarFailures(
      record.taskType,
      record.error,
      record.factors,
      this.patternThreshold + 1
    );
    
    if (similar.length >= this.patternThreshold) {
      // Create or update pattern
      const patternId = this.generatePatternId(record);
      let pattern = this.patterns.get(patternId);
      
      if (!pattern) {
        pattern = this.createPattern(similar);
        this.patterns.set(patternId, pattern);
        this.emit('pattern:detected', pattern);
      } else {
        this.updatePattern(pattern, record);
      }
    }
  }

  private createPattern(records: FailureRecord[]): FailurePattern {
    const taskTypes = Array.from(new Set(records.map(r => r.taskType)));
    const errors = records.map(r => r.error);
    
    // Calculate common factor ranges
    const commonFactors = new Map<string, { min: number; max: number }>();
    const allFactors = new Set<string>();
    
    for (const record of records) {
      for (const factor of record.factors.keys()) {
        allFactors.add(factor);
      }
    }
    
    for (const factor of allFactors) {
      const values = records
        .map(r => r.factors.get(factor))
        .filter(v => v !== undefined) as number[];
      
      if (values.length >= records.length * 0.8) { // Present in 80% of records
        commonFactors.set(factor, {
          min: Math.min(...values),
          max: Math.max(...values),
        });
      }
    }
    
    // Aggregate root causes
    const rootCauses = new Map<string, number>();
    for (const record of records) {
      if (record.rootCause) {
        rootCauses.set(
          record.rootCause,
          (rootCauses.get(record.rootCause) || 0) + 1
        );
      }
    }
    
    // Generate prevention strategies
    const strategies = this.generatePreventionStrategies(
      records,
      commonFactors,
      rootCauses
    );
    
    return {
      id: `pattern_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      name: `Failure Pattern for ${taskTypes.join(', ')}`,
      description: `Average error ${this.mean(errors).toFixed(3)}`,
      frequency: records.length,
      taskTypes,
      commonFactors,
      avgError: this.mean(errors),
      rootCauses,
      preventionStrategies: strategies,
      examples: records.slice(0, 5).map(r => r.taskId),
    };
  }

  private updatePattern(pattern: FailurePattern, record: FailureRecord): void {
    pattern.frequency++;
    
    // Update average error
    pattern.avgError = (pattern.avgError * (pattern.frequency - 1) + record.error) / pattern.frequency;
    
    // Update root causes
    if (record.rootCause) {
      pattern.rootCauses.set(
        record.rootCause,
        (pattern.rootCauses.get(record.rootCause) || 0) + 1
      );
    }
    
    // Add to examples if needed
    if (pattern.examples.length < 10) {
      pattern.examples.push(record.taskId);
    }
  }

  private analyzeByTaskType(records: FailureRecord[]): Map<string, any> {
    const byTaskType = new Map<string, any>();
    const taskTypes = new Set(records.map(r => r.taskType));
    
    for (const type of taskTypes) {
      const typeRecords = records.filter(r => r.taskType === type);
      const errors = typeRecords.map(r => r.error);
      
      // Find most common root cause
      const rootCauseFreq = new Map<string, number>();
      for (const record of typeRecords) {
        if (record.rootCause) {
          rootCauseFreq.set(
            record.rootCause,
            (rootCauseFreq.get(record.rootCause) || 0) + 1
          );
        }
      }
      
      let mostCommonCause = 'Unknown';
      let maxFreq = 0;
      for (const [cause, freq] of rootCauseFreq) {
        if (freq > maxFreq) {
          mostCommonCause = cause;
          maxFreq = freq;
        }
      }
      
      byTaskType.set(type, {
        count: typeRecords.length,
        avgError: this.mean(errors),
        mostCommonCause,
      });
    }
    
    return byTaskType;
  }

  private aggregateRootCauses(records: FailureRecord[]): Map<string, number> {
    const rootCauses = new Map<string, number>();
    
    for (const record of records) {
      if (record.rootCause) {
        rootCauses.set(
          record.rootCause,
          (rootCauses.get(record.rootCause) || 0) + 1
        );
      }
    }
    
    return rootCauses;
  }

  private generateRecommendations(
    records: FailureRecord[],
    patterns: FailurePattern[],
    rootCauses: Map<string, number>
  ): string[] {
    const recommendations: string[] = [];
    
    // Based on error types
    const overconfidence = records.filter(r => r.errorType === 'overconfidence').length;
    const underconfidence = records.filter(r => r.errorType === 'underconfidence').length;
    
    if (overconfidence > underconfidence * 1.5) {
      recommendations.push('Reduce base confidence levels to address systematic overconfidence');
    } else if (underconfidence > overconfidence * 1.5) {
      recommendations.push('Increase confidence in well-validated tasks');
    }
    
    // Based on root causes
    const topCause = Array.from(rootCauses.entries())
      .sort((a, b) => b[1] - a[1])[0];
    
    if (topCause) {
      switch (topCause[0]) {
        case 'insufficient_clarification':
          recommendations.push('Improve clarification process with more comprehensive questions');
          break;
        case 'poor_validation':
          recommendations.push('Enhance validation coverage and test quality');
          break;
        case 'complexity_underestimation':
          recommendations.push('Adjust complexity scoring to better reflect task difficulty');
          break;
        case 'missing_dependencies':
          recommendations.push('Improve dependency detection and resolution');
          break;
        case 'insufficient_history':
          recommendations.push('Collect more historical data before making high-confidence predictions');
          break;
        case 'time_pressure':
          recommendations.push('Adjust time-based confidence decay parameters');
          break;
        case 'agent_inexperience':
          recommendations.push('Provide more training data for inexperienced agents');
          break;
      }
    }
    
    // Based on patterns
    if (patterns.length > 0) {
      const mostFrequent = patterns[0];
      if (mostFrequent.frequency > 10) {
        recommendations.push(
          `Address recurring pattern: ${mostFrequent.name} (${mostFrequent.frequency} occurrences)`
        );
        if (mostFrequent.preventionStrategies.length > 0) {
          recommendations.push(...mostFrequent.preventionStrategies.slice(0, 2));
        }
      }
    }
    
    // Based on impact levels
    const criticalCount = records.filter(r => r.impactLevel === 'critical').length;
    if (criticalCount > 0) {
      recommendations.push(`Urgent: Address ${criticalCount} critical failures immediately`);
    }
    
    return recommendations;
  }

  private generateSuggestedActions(
    primaryCause: string,
    contributingFactors: string[],
    record: FailureRecord
  ): string[] {
    const actions: string[] = [];
    
    // Based on primary cause
    switch (primaryCause) {
      case 'insufficient_clarification':
        actions.push('Re-run clarification with additional questions');
        actions.push('Increase clarification weight in confidence calculation');
        break;
      case 'poor_validation':
        actions.push('Add more comprehensive validation checks');
        actions.push('Increase validation threshold requirements');
        break;
      case 'complexity_underestimation':
        actions.push('Recalculate task complexity with additional factors');
        actions.push('Apply stronger complexity penalty in confidence scoring');
        break;
      case 'missing_dependencies':
        actions.push('Perform deeper dependency analysis');
        actions.push('Add dependency validation checkpoint');
        break;
      case 'insufficient_history':
        actions.push('Use more conservative confidence until more data available');
        actions.push('Apply Bayesian prior with higher uncertainty');
        break;
      case 'time_pressure':
        actions.push('Extend time estimates for similar tasks');
        actions.push('Adjust time decay parameters');
        break;
      case 'agent_inexperience':
        actions.push('Assign to more experienced agent if available');
        actions.push('Provide additional context and examples');
        break;
    }
    
    // Based on error type
    if (record.errorType === 'overconfidence') {
      actions.push('Apply confidence dampening factor');
    } else {
      actions.push('Review factors that may be overly pessimistic');
    }
    
    // Based on impact level
    if (record.impactLevel === 'critical') {
      actions.push('Trigger manual review before execution');
      actions.push('Implement additional safety checks');
    }
    
    return actions;
  }

  private generatePreventionStrategies(
    records: FailureRecord[],
    commonFactors: Map<string, { min: number; max: number }>,
    rootCauses: Map<string, number>
  ): string[] {
    const strategies: string[] = [];
    
    // Based on common factors
    for (const [factor, range] of commonFactors) {
      if (factor === 'clarification' && range.max < 0.5) {
        strategies.push('Require minimum clarification score of 0.5');
      }
      if (factor === 'validation' && range.max < 0.6) {
        strategies.push('Increase validation requirements for this task type');
      }
      if (factor === 'complexity' && range.min > 7) {
        strategies.push('Break down high-complexity tasks into subtasks');
      }
    }
    
    // Based on root causes
    const topCause = Array.from(rootCauses.entries())
      .sort((a, b) => b[1] - a[1])[0];
    
    if (topCause && topCause[1] > records.length * 0.3) {
      strategies.push(`Primary focus: Address ${topCause[0].replace('_', ' ')}`);
    }
    
    return strategies;
  }

  private analyzeFactorCorrelations(records: FailureRecord[]): Map<string, number> {
    const correlations = new Map<string, number>();
    const allFactors = new Set<string>();
    
    // Collect all factors
    for (const record of records) {
      for (const factor of record.factors.keys()) {
        allFactors.add(factor);
      }
    }
    
    // Calculate correlation between each factor and error
    for (const factor of allFactors) {
      const values: number[] = [];
      const errors: number[] = [];
      
      for (const record of records) {
        const value = record.factors.get(factor);
        if (value !== undefined) {
          values.push(value);
          errors.push(record.error);
        }
      }
      
      if (values.length >= 5) {
        const correlation = this.calculateCorrelation(values, errors);
        correlations.set(factor, correlation);
      }
    }
    
    return correlations;
  }

  private generateLearningRules(
    records: FailureRecord[],
    patterns: Map<string, FailurePattern>
  ): string[] {
    const rules: string[] = [];
    
    // Rule: High complexity always reduces confidence
    const highComplexityFailures = records.filter(r => 
      (r.factors.get('complexity') || 0) > 7
    );
    if (highComplexityFailures.length > records.length * 0.3) {
      rules.push('IF complexity > 7 THEN reduce_confidence_by(0.2)');
    }
    
    // Rule: Low clarification is high risk
    const lowClarificationFailures = records.filter(r => 
      (r.factors.get('clarification') || 0) < 0.4
    );
    if (lowClarificationFailures.length > records.length * 0.25) {
      rules.push('IF clarification < 0.4 THEN flag_high_risk');
    }
    
    // Rule: Pattern-based rules
    for (const pattern of patterns.values()) {
      if (pattern.frequency > 10) {
        const factorConditions: string[] = [];
        for (const [factor, range] of pattern.commonFactors) {
          factorConditions.push(`${factor} IN [${range.min}, ${range.max}]`);
        }
        if (factorConditions.length > 0) {
          rules.push(`IF ${factorConditions.join(' AND ')} THEN apply_pattern_adjustment(-0.15)`);
        }
      }
    }
    
    return rules;
  }

  private calculateSimilarity(
    error1: number,
    factors1: Map<string, number>,
    error2: number,
    factors2: Map<string, number>
  ): number {
    // Error similarity (30% weight)
    const errorSimilarity = 1 - Math.abs(error1 - error2);
    
    // Factor similarity (70% weight)
    const allFactors = new Set([...factors1.keys(), ...factors2.keys()]);
    let factorSimilarity = 0;
    let factorCount = 0;
    
    for (const factor of allFactors) {
      const val1 = factors1.get(factor) || 0;
      const val2 = factors2.get(factor) || 0;
      factorSimilarity += 1 - Math.abs(val1 - val2);
      factorCount++;
    }
    
    if (factorCount > 0) {
      factorSimilarity /= factorCount;
    }
    
    return errorSimilarity * 0.3 + factorSimilarity * 0.7;
  }

  private calculateCorrelation(x: number[], y: number[]): number {
    if (x.length !== y.length || x.length === 0) {
      return 0;
    }

    const n = x.length;
    const meanX = this.mean(x);
    const meanY = this.mean(y);
    
    let numerator = 0;
    let denomX = 0;
    let denomY = 0;
    
    for (let i = 0; i < n; i++) {
      const dx = x[i] - meanX;
      const dy = y[i] - meanY;
      numerator += dx * dy;
      denomX += dx * dx;
      denomY += dy * dy;
    }
    
    const denom = Math.sqrt(denomX * denomY);
    
    return denom === 0 ? 0 : numerator / denom;
  }

  private generatePatternId(record: FailureRecord): string {
    const errorBin = Math.floor(record.error * 10);
    const impactCode = record.impactLevel[0].toUpperCase();
    return `pattern_${record.taskType}_err${errorBin}_${impactCode}`;
  }

  private findOldestRecord(): FailureRecord | undefined {
    let oldest: FailureRecord | undefined;
    
    for (const record of this.records.values()) {
      if (!oldest || record.timestamp < oldest.timestamp) {
        oldest = record;
      }
    }
    
    return oldest;
  }

  private mean(values: number[]): number {
    return values.length > 0
      ? values.reduce((sum, v) => sum + v, 0) / values.length
      : 0;
  }

  private getEmptyAnalysis(): FailureAnalysis {
    return {
      totalFailures: 0,
      failureRate: 0,
      averageError: 0,
      byType: {
        overconfidence: 0,
        underconfidence: 0,
      },
      byImpact: new Map(),
      byTaskType: new Map(),
      topPatterns: [],
      rootCauses: new Map(),
      recommendations: [],
    };
  }
}
