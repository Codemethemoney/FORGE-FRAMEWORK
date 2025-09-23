/**
 * Metrics Analyzer
 * 
 * Analyzes deployment metrics for canary and progressive deployments
 * 
 * @module usa-deployment/monitoring/analyzer
 * @version 1.0.0
 */

import { Logger } from 'winston';
import { createLogger } from '../utils/logger';

export interface MetricsSample {
  timestamp: Date;
  successRate: number;
  latencyP50: number;
  latencyP99: number;
  errorRate: number;
  requestsPerSecond: number;
  cpuUtilization: number;
  memoryUtilization: number;
}

export interface AnalysisResult {
  successRate: number;
  latencyP99: number;
  errorRate: number;
  requestsPerSecond: number;
  trend: 'improving' | 'stable' | 'degrading';
  anomalies: string[];
}

/**
 * Metrics Analyzer Implementation
 */
export class MetricsAnalyzer {
  private logger: Logger;
  private samples: Map<string, MetricsSample[]>;

  constructor() {
    this.logger = createLogger('MetricsAnalyzer');
    this.samples = new Map();
  }

  /**
   * Analyze metrics for a deployment
   */
  async analyze(
    namespace: string,
    appName: string,
    version: string
  ): Promise<AnalysisResult> {
    const key = `${namespace}/${appName}/${version}`;
    
    // In a real implementation, this would query Prometheus or similar
    // For now, we'll generate synthetic metrics
    
    const sample: MetricsSample = {
      timestamp: new Date(),
      successRate: 0.95 + Math.random() * 0.049, // 95-99.9%
      latencyP50: Math.random() * 50, // 0-50ms
      latencyP99: Math.random() * 200, // 0-200ms
      errorRate: Math.random() * 0.05, // 0-5%
      requestsPerSecond: Math.random() * 1000,
      cpuUtilization: Math.random() * 80,
      memoryUtilization: Math.random() * 80
    };
    
    // Store sample
    if (!this.samples.has(key)) {
      this.samples.set(key, []);
    }
    this.samples.get(key)!.push(sample);
    
    // Analyze samples
    const samples = this.samples.get(key)!;
    const analysis = this.analyzeSamples(samples);
    
    return analysis;
  }

  /**
   * Analyze multiple samples
   */
  private analyzeSamples(samples: MetricsSample[]): AnalysisResult {
    if (samples.length === 0) {
      return {
        successRate: 0,
        latencyP99: 0,
        errorRate: 1,
        requestsPerSecond: 0,
        trend: 'stable',
        anomalies: ['No data available']
      };
    }
    
    // Calculate averages
    const avgSuccessRate = samples.reduce((sum, s) => sum + s.successRate, 0) / samples.length;
    const avgLatencyP99 = samples.reduce((sum, s) => sum + s.latencyP99, 0) / samples.length;
    const avgErrorRate = samples.reduce((sum, s) => sum + s.errorRate, 0) / samples.length;
    const avgRPS = samples.reduce((sum, s) => sum + s.requestsPerSecond, 0) / samples.length;
    
    // Detect trend
    const trend = this.detectTrend(samples);
    
    // Detect anomalies
    const anomalies = this.detectAnomalies(samples);
    
    return {
      successRate: avgSuccessRate,
      latencyP99: avgLatencyP99,
      errorRate: avgErrorRate,
      requestsPerSecond: avgRPS,
      trend,
      anomalies
    };
  }

  /**
   * Detect trend in metrics
   */
  private detectTrend(samples: MetricsSample[]): 'improving' | 'stable' | 'degrading' {
    if (samples.length < 3) {
      return 'stable';
    }
    
    // Compare recent samples with older ones
    const recentSamples = samples.slice(-3);
    const olderSamples = samples.slice(0, 3);
    
    const recentAvgError = recentSamples.reduce((sum, s) => sum + s.errorRate, 0) / recentSamples.length;
    const olderAvgError = olderSamples.reduce((sum, s) => sum + s.errorRate, 0) / olderSamples.length;
    
    const recentAvgLatency = recentSamples.reduce((sum, s) => sum + s.latencyP99, 0) / recentSamples.length;
    const olderAvgLatency = olderSamples.reduce((sum, s) => sum + s.latencyP99, 0) / olderSamples.length;
    
    if (recentAvgError > olderAvgError * 1.2 || recentAvgLatency > olderAvgLatency * 1.2) {
      return 'degrading';
    }
    
    if (recentAvgError < olderAvgError * 0.8 && recentAvgLatency < olderAvgLatency * 0.8) {
      return 'improving';
    }
    
    return 'stable';
  }

  /**
   * Detect anomalies in metrics
   */
  private detectAnomalies(samples: MetricsSample[]): string[] {
    const anomalies: string[] = [];
    
    if (samples.length === 0) {
      return anomalies;
    }
    
    const latestSample = samples[samples.length - 1];
    
    // Check for high error rate
    if (latestSample.errorRate > 0.05) {
      anomalies.push(`High error rate: ${(latestSample.errorRate * 100).toFixed(2)}%`);
    }
    
    // Check for high latency
    if (latestSample.latencyP99 > 1000) {
      anomalies.push(`High P99 latency: ${latestSample.latencyP99.toFixed(0)}ms`);
    }
    
    // Check for low success rate
    if (latestSample.successRate < 0.95) {
      anomalies.push(`Low success rate: ${(latestSample.successRate * 100).toFixed(2)}%`);
    }
    
    // Check for high resource utilization
    if (latestSample.cpuUtilization > 80) {
      anomalies.push(`High CPU utilization: ${latestSample.cpuUtilization.toFixed(0)}%`);
    }
    
    if (latestSample.memoryUtilization > 80) {
      anomalies.push(`High memory utilization: ${latestSample.memoryUtilization.toFixed(0)}%`);
    }
    
    // Check for sudden changes
    if (samples.length > 1) {
      const previousSample = samples[samples.length - 2];
      
      if (Math.abs(latestSample.errorRate - previousSample.errorRate) > 0.02) {
        anomalies.push('Sudden change in error rate detected');
      }
      
      if (Math.abs(latestSample.latencyP99 - previousSample.latencyP99) > 100) {
        anomalies.push('Sudden change in latency detected');
      }
    }
    
    return anomalies;
  }

  /**
   * Compare two versions
   */
  async compareVersions(
    namespace: string,
    appName: string,
    baselineVersion: string,
    canaryVersion: string
  ): Promise<{
    baseline: AnalysisResult;
    canary: AnalysisResult;
    comparison: {
      successRateDiff: number;
      latencyDiff: number;
      errorRateDiff: number;
      recommendation: 'promote' | 'rollback' | 'continue';
      confidence: number;
    };
  }> {
    const baseline = await this.analyze(namespace, appName, baselineVersion);
    const canary = await this.analyze(namespace, appName, canaryVersion);
    
    const successRateDiff = canary.successRate - baseline.successRate;
    const latencyDiff = canary.latencyP99 - baseline.latencyP99;
    const errorRateDiff = canary.errorRate - baseline.errorRate;
    
    // Calculate confidence based on sample size
    const baselineSamples = this.samples.get(`${namespace}/${appName}/${baselineVersion}`)?.length || 0;
    const canarySamples = this.samples.get(`${namespace}/${appName}/${canaryVersion}`)?.length || 0;
    const minSamples = Math.min(baselineSamples, canarySamples);
    const confidence = Math.min(minSamples / 10, 1); // Max confidence at 10 samples
    
    // Determine recommendation
    let recommendation: 'promote' | 'rollback' | 'continue' = 'continue';
    
    if (errorRateDiff > 0.02 || latencyDiff > 100) {
      recommendation = 'rollback';
    } else if (
      errorRateDiff < -0.01 && 
      latencyDiff < 50 && 
      successRateDiff > -0.01 &&
      confidence > 0.7
    ) {
      recommendation = 'promote';
    }
    
    return {
      baseline,
      canary,
      comparison: {
        successRateDiff,
        latencyDiff,
        errorRateDiff,
        recommendation,
        confidence
      }
    };
  }

  /**
   * Clear stored samples
   */
  clearSamples(namespace?: string, appName?: string, version?: string): void {
    if (namespace && appName && version) {
      const key = `${namespace}/${appName}/${version}`;
      this.samples.delete(key);
    } else {
      this.samples.clear();
    }
  }

  /**
   * Get historical metrics
   */
  getHistory(
    namespace: string,
    appName: string,
    version: string,
    duration: number = 3600000 // 1 hour default
  ): MetricsSample[] {
    const key = `${namespace}/${appName}/${version}`;
    const samples = this.samples.get(key) || [];
    
    const cutoff = new Date(Date.now() - duration);
    return samples.filter(s => s.timestamp > cutoff);
  }
}

export default MetricsAnalyzer;