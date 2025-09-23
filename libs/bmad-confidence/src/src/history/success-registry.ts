/**
 * Success Registry for Confidence Scoring
 * Tracks and manages successful confidence predictions
 */

import { EventEmitter } from 'eventemitter3';
import { ConfidenceScore } from '../types/confidence-types';

export interface SuccessRecord {
  id: string;
  taskId: string;
  taskType: string;
  timestamp: number;
  predictedConfidence: ConfidenceScore;
  actualOutcome: number;
  accuracy: number;
  factors: Map<string, number>;
  metadata?: {
    duration?: number;
    retries?: number;
    strategy?: string;
    agentId?: string;
  };
}

export interface SuccessPattern {
  id: string;
  name: string;
  description: string;
  taskTypes: string[];
  confidenceRange: { min: ConfidenceScore; max: ConfidenceScore };
  factorRanges: Map<string, { min: number; max: number }>;
  frequency: number;
  avgAccuracy: number;
  examples: string[]; // Task IDs
}

export interface SuccessStatistics {
  totalSuccesses: number;
  successRate: number;
  averageConfidence: ConfidenceScore;
  averageAccuracy: number;
  byTaskType: Map<string, {
    count: number;
    rate: number;
    avgConfidence: ConfidenceScore;
    avgAccuracy: number;
  }>;
  topPatterns: SuccessPattern[];
  recentTrend: 'improving' | 'stable' | 'declining';
}

export class SuccessRegistry extends EventEmitter {
  private records: Map<string, SuccessRecord>;
  private patterns: Map<string, SuccessPattern>;
  private taskTypeIndex: Map<string, Set<string>>;
  private timeIndex: Map<number, Set<string>>; // By day
  private maxRecords: number;
  private patternThreshold: number;
  private analysisWindow: number;

  constructor(config?: {
    maxRecords?: number;
    patternThreshold?: number;
    analysisWindow?: number;
  }) {
    super();
    
    this.records = new Map();
    this.patterns = new Map();
    this.taskTypeIndex = new Map();
    this.timeIndex = new Map();
    
    this.maxRecords = config?.maxRecords || 10000;
    this.patternThreshold = config?.patternThreshold || 5;
    this.analysisWindow = config?.analysisWindow || 30; // days
  }

  /**
   * Register a successful prediction
   */
  registerSuccess(
    taskId: string,
    taskType: string,
    predicted: ConfidenceScore,
    actual: number,
    factors: Map<string, number>,
    metadata?: any
  ): string {
    const recordId = `success_${Date.now()}_${taskId}`;
    const accuracy = 1 - Math.abs(predicted - actual);
    
    const record: SuccessRecord = {
      id: recordId,
      taskId,
      taskType,
      timestamp: Date.now(),
      predictedConfidence: predicted,
      actualOutcome: actual,
      accuracy,
      factors: new Map(factors),
      metadata,
    };

    this.addRecord(record);
    this.indexRecord(record);
    this.detectPatterns(record);
    
    this.emit('success:registered', record);
    
    return recordId;
  }

  /**
   * Get success statistics
   */
  getStatistics(
    filter?: {
      taskType?: string;
      startTime?: number;
      endTime?: number;
    }
  ): SuccessStatistics {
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
    }

    if (records.length === 0) {
      return this.getEmptyStatistics();
    }

    // Calculate overall statistics
    const totalSuccesses = records.length;
    const avgConfidence = this.mean(records.map(r => r.predictedConfidence));
    const avgAccuracy = this.mean(records.map(r => r.accuracy));
    
    // Calculate by task type
    const byTaskType = new Map<string, any>();
    const taskTypes = new Set(records.map(r => r.taskType));
    
    for (const type of taskTypes) {
      const typeRecords = records.filter(r => r.taskType === type);
      byTaskType.set(type, {
        count: typeRecords.length,
        rate: typeRecords.length / totalSuccesses,
        avgConfidence: this.mean(typeRecords.map(r => r.predictedConfidence)),
        avgAccuracy: this.mean(typeRecords.map(r => r.accuracy)),
      });
    }

    // Get top patterns
    const topPatterns = Array.from(this.patterns.values())
      .sort((a, b) => b.frequency - a.frequency)
      .slice(0, 10);

    // Calculate trend
    const recentTrend = this.calculateTrend(records);

    return {
      totalSuccesses,
      successRate: 1.0, // All records here are successes
      averageConfidence: avgConfidence,
      averageAccuracy: avgAccuracy,
      byTaskType,
      topPatterns,
      recentTrend,
    };
  }

  /**
   * Find similar successes
   */
  findSimilar(
    taskType: string,
    confidence: ConfidenceScore,
    factors: Map<string, number>,
    limit: number = 10
  ): SuccessRecord[] {
    const candidates = this.taskTypeIndex.get(taskType);
    if (!candidates || candidates.size === 0) {
      return [];
    }

    // Calculate similarity scores
    const similarities: Array<{ record: SuccessRecord; score: number }> = [];
    
    for (const recordId of candidates) {
      const record = this.records.get(recordId);
      if (!record) continue;
      
      const similarity = this.calculateSimilarity(
        confidence,
        factors,
        record.predictedConfidence,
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
   * Get success patterns
   */
  getPatterns(
    taskType?: string,
    minFrequency: number = 3
  ): SuccessPattern[] {
    let patterns = Array.from(this.patterns.values());
    
    if (taskType) {
      patterns = patterns.filter(p => p.taskTypes.includes(taskType));
    }
    
    patterns = patterns.filter(p => p.frequency >= minFrequency);
    
    return patterns.sort((a, b) => b.frequency - a.frequency);
  }

  /**
   * Analyze success factors
   */
  analyzeFactors(taskType?: string): Map<string, {
    importance: number;
    averageValue: number;
    correlation: number;
  }> {
    let records = Array.from(this.records.values());
    
    if (taskType) {
      records = records.filter(r => r.taskType === taskType);
    }

    if (records.length === 0) {
      return new Map();
    }

    // Collect all factors
    const factorStats = new Map<string, {
      values: number[];
      accuracies: number[];
    }>();

    for (const record of records) {
      for (const [factor, value] of record.factors) {
        if (!factorStats.has(factor)) {
          factorStats.set(factor, { values: [], accuracies: [] });
        }
        factorStats.get(factor)!.values.push(value);
        factorStats.get(factor)!.accuracies.push(record.accuracy);
      }
    }

    // Calculate statistics for each factor
    const analysis = new Map<string, any>();
    
    for (const [factor, stats] of factorStats) {
      const avgValue = this.mean(stats.values);
      const correlation = this.calculateCorrelation(stats.values, stats.accuracies);
      const importance = Math.abs(correlation) * (stats.values.length / records.length);
      
      analysis.set(factor, {
        importance,
        averageValue: avgValue,
        correlation,
      });
    }

    return analysis;
  }

  /**
   * Predict success likelihood
   */
  predictSuccess(
    taskType: string,
    confidence: ConfidenceScore,
    factors: Map<string, number>
  ): {
    likelihood: number;
    confidence: number;
    basedOn: number; // Number of similar successes
    explanation: string;
  } {
    // Find similar successes
    const similar = this.findSimilar(taskType, confidence, factors, 20);
    
    if (similar.length === 0) {
      return {
        likelihood: 0.5,
        confidence: 0.1,
        basedOn: 0,
        explanation: 'No similar successful tasks found',
      };
    }

    // Calculate weighted average of their accuracies
    let weightedSum = 0;
    let totalWeight = 0;
    
    for (const record of similar) {
      const similarity = this.calculateSimilarity(
        confidence,
        factors,
        record.predictedConfidence,
        record.factors
      );
      weightedSum += record.accuracy * similarity;
      totalWeight += similarity;
    }

    const likelihood = totalWeight > 0 ? weightedSum / totalWeight : 0.5;
    const predictionConfidence = Math.min(similar.length / 10, 1); // More examples = higher confidence
    
    // Generate explanation
    let explanation = `Based on ${similar.length} similar successful tasks`;
    if (likelihood > 0.8) {
      explanation += ' - high success likelihood';
    } else if (likelihood < 0.5) {
      explanation += ' - lower success likelihood than average';
    }

    return {
      likelihood,
      confidence: predictionConfidence,
      basedOn: similar.length,
      explanation,
    };
  }

  /**
   * Get recent successes
   */
  getRecent(limit: number = 10): SuccessRecord[] {
    return Array.from(this.records.values())
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, limit);
  }

  /**
   * Export success data
   */
  export(): {
    records: SuccessRecord[];
    patterns: SuccessPattern[];
    statistics: SuccessStatistics;
  } {
    return {
      records: Array.from(this.records.values()),
      patterns: Array.from(this.patterns.values()),
      statistics: this.getStatistics(),
    };
  }

  /**
   * Import success data
   */
  import(data: {
    records: SuccessRecord[];
    patterns?: SuccessPattern[];
  }): void {
    // Clear existing data
    this.records.clear();
    this.patterns.clear();
    this.taskTypeIndex.clear();
    this.timeIndex.clear();
    
    // Import records
    for (const record of data.records) {
      this.addRecord(record);
      this.indexRecord(record);
    }
    
    // Import or detect patterns
    if (data.patterns) {
      for (const pattern of data.patterns) {
        this.patterns.set(pattern.id, pattern);
      }
    } else {
      this.detectAllPatterns();
    }
    
    this.emit('data:imported', {
      records: data.records.length,
      patterns: this.patterns.size,
    });
  }

  /**
   * Clear old records
   */
  cleanup(olderThan?: number): number {
    const cutoff = olderThan || Date.now() - (this.analysisWindow * 24 * 60 * 60 * 1000);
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

  private addRecord(record: SuccessRecord): void {
    this.records.set(record.id, record);
    
    // Enforce size limit
    if (this.records.size > this.maxRecords) {
      const oldest = this.findOldestRecord();
      if (oldest) {
        this.removeRecord(oldest);
      }
    }
  }

  private removeRecord(record: SuccessRecord): void {
    this.records.delete(record.id);
    
    // Remove from indices
    const typeIndex = this.taskTypeIndex.get(record.taskType);
    if (typeIndex) {
      typeIndex.delete(record.id);
    }
    
    const dayKey = this.getDayKey(record.timestamp);
    const timeIndex = this.timeIndex.get(dayKey);
    if (timeIndex) {
      timeIndex.delete(record.id);
    }
  }

  private indexRecord(record: SuccessRecord): void {
    // Index by task type
    if (!this.taskTypeIndex.has(record.taskType)) {
      this.taskTypeIndex.set(record.taskType, new Set());
    }
    this.taskTypeIndex.get(record.taskType)!.add(record.id);
    
    // Index by time
    const dayKey = this.getDayKey(record.timestamp);
    if (!this.timeIndex.has(dayKey)) {
      this.timeIndex.set(dayKey, new Set());
    }
    this.timeIndex.get(dayKey)!.add(record.id);
  }

  private detectPatterns(record: SuccessRecord): void {
    // Find records with similar characteristics
    const similar = this.findSimilar(
      record.taskType,
      record.predictedConfidence,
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

  private detectAllPatterns(): void {
    // Clear existing patterns
    this.patterns.clear();
    
    // Group records by task type
    for (const [taskType, recordIds] of this.taskTypeIndex) {
      const records = Array.from(recordIds)
        .map(id => this.records.get(id))
        .filter(r => r !== undefined) as SuccessRecord[];
      
      if (records.length >= this.patternThreshold) {
        // Use clustering to find patterns
        const clusters = this.clusterRecords(records);
        
        for (const cluster of clusters) {
          if (cluster.length >= this.patternThreshold) {
            const pattern = this.createPattern(cluster);
            this.patterns.set(pattern.id, pattern);
          }
        }
      }
    }
  }

  private clusterRecords(records: SuccessRecord[]): SuccessRecord[][] {
    // Simple clustering based on confidence ranges
    const clusters: SuccessRecord[][] = [];
    const binSize = 0.1; // 10% bins
    
    for (let bin = 0; bin < 1; bin += binSize) {
      const cluster = records.filter(
        r => r.predictedConfidence >= bin && r.predictedConfidence < bin + binSize
      );
      if (cluster.length >= this.patternThreshold) {
        clusters.push(cluster);
      }
    }
    
    return clusters;
  }

  private createPattern(records: SuccessRecord[]): SuccessPattern {
    const taskTypes = Array.from(new Set(records.map(r => r.taskType)));
    const confidences = records.map(r => r.predictedConfidence);
    const accuracies = records.map(r => r.accuracy);
    
    // Calculate factor ranges
    const factorRanges = new Map<string, { min: number; max: number }>();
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
      
      if (values.length > 0) {
        factorRanges.set(factor, {
          min: Math.min(...values),
          max: Math.max(...values),
        });
      }
    }
    
    return {
      id: `pattern_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      name: `Success Pattern for ${taskTypes.join(', ')}`,
      description: `Confidence range ${Math.min(...confidences).toFixed(2)}-${Math.max(...confidences).toFixed(2)}`,
      taskTypes,
      confidenceRange: {
        min: Math.min(...confidences),
        max: Math.max(...confidences),
      },
      factorRanges,
      frequency: records.length,
      avgAccuracy: this.mean(accuracies),
      examples: records.slice(0, 5).map(r => r.taskId),
    };
  }

  private updatePattern(pattern: SuccessPattern, record: SuccessRecord): void {
    pattern.frequency++;
    
    // Update confidence range
    pattern.confidenceRange.min = Math.min(pattern.confidenceRange.min, record.predictedConfidence);
    pattern.confidenceRange.max = Math.max(pattern.confidenceRange.max, record.predictedConfidence);
    
    // Update factor ranges
    for (const [factor, value] of record.factors) {
      const range = pattern.factorRanges.get(factor);
      if (range) {
        range.min = Math.min(range.min, value);
        range.max = Math.max(range.max, value);
      } else {
        pattern.factorRanges.set(factor, { min: value, max: value });
      }
    }
    
    // Update average accuracy
    pattern.avgAccuracy = (pattern.avgAccuracy * (pattern.frequency - 1) + record.accuracy) / pattern.frequency;
    
    // Add to examples if needed
    if (pattern.examples.length < 10) {
      pattern.examples.push(record.taskId);
    }
  }

  private calculateSimilarity(
    conf1: ConfidenceScore,
    factors1: Map<string, number>,
    conf2: ConfidenceScore,
    factors2: Map<string, number>
  ): number {
    // Confidence similarity (40% weight)
    const confSimilarity = 1 - Math.abs(conf1 - conf2);
    
    // Factor similarity (60% weight)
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
    
    return confSimilarity * 0.4 + factorSimilarity * 0.6;
  }

  private calculateTrend(records: SuccessRecord[]): 'improving' | 'stable' | 'declining' {
    if (records.length < 10) {
      return 'stable';
    }

    // Sort by timestamp
    const sorted = [...records].sort((a, b) => a.timestamp - b.timestamp);
    
    // Compare first half vs second half
    const mid = Math.floor(sorted.length / 2);
    const firstHalf = sorted.slice(0, mid);
    const secondHalf = sorted.slice(mid);
    
    const firstAvg = this.mean(firstHalf.map(r => r.accuracy));
    const secondAvg = this.mean(secondHalf.map(r => r.accuracy));
    
    const diff = secondAvg - firstAvg;
    
    if (diff > 0.05) {
      return 'improving';
    } else if (diff < -0.05) {
      return 'declining';
    } else {
      return 'stable';
    }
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

  private generatePatternId(record: SuccessRecord): string {
    const confBin = Math.floor(record.predictedConfidence * 10);
    return `pattern_${record.taskType}_conf${confBin}`;
  }

  private getDayKey(timestamp: number): number {
    const day = 24 * 60 * 60 * 1000;
    return Math.floor(timestamp / day);
  }

  private findOldestRecord(): SuccessRecord | undefined {
    let oldest: SuccessRecord | undefined;
    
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

  private getEmptyStatistics(): SuccessStatistics {
    return {
      totalSuccesses: 0,
      successRate: 0,
      averageConfidence: 0,
      averageAccuracy: 0,
      byTaskType: new Map(),
      topPatterns: [],
      recentTrend: 'stable',
    };
  }
}
