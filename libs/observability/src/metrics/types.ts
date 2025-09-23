/**
 * @fileoverview Metrics collection types and interfaces
 * @module @forge/observability/metrics
 */

export enum MetricType {
  COUNTER = 'counter',
  GAUGE = 'gauge',
  HISTOGRAM = 'histogram',
  SUMMARY = 'summary'
}

export interface MetricConfig {
  name: string;
  type: MetricType;
  description: string;
  labels?: string[];
  unit?: string;
  buckets?: number[];
  percentiles?: number[];
}

export interface MetricValue {
  value: number;
  timestamp: number;
  labels?: Record<string, string>;
}

export interface AggregationConfig {
  window: number;
  method: 'sum' | 'avg' | 'min' | 'max' | 'p50' | 'p95' | 'p99';
  groupBy?: string[];
}

export interface MetricExporter {
  name: string;
  export(metrics: Map<string, MetricValue[]>): Promise<void>;
  flush(): Promise<void>;
}

export interface MetricsCollector {
  collect(): Promise<Map<string, MetricValue>>;
  getMetricConfig(): MetricConfig[];
}

export interface MetricsSLA {
  metric: string;
  threshold: number;
  operator: '<' | '>' | '<=' | '>=' | '==' | '!=';
  window: number;
  alerting: {
    enabled: boolean;
    channels: string[];
    severity: 'low' | 'medium' | 'high' | 'critical';
  };
}
