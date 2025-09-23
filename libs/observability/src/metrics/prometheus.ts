/**
 * @fileoverview Prometheus metrics exporter
 * @module @forge/observability/metrics
 */

import { MetricExporter, MetricValue, MetricType } from './types';
import { Registry, Counter, Gauge, Histogram, Summary, register } from 'prom-client';

export class PrometheusExporter implements MetricExporter {
  name = 'prometheus';
  private registry: Registry;
  private metrics: Map<string, Counter | Gauge | Histogram | Summary> = new Map();

  constructor(private options: {
    prefix?: string;
    defaultLabels?: Record<string, string>;
    includeDefaultMetrics?: boolean;
  } = {}) {
    this.registry = new Registry();
    
    // Set default labels
    if (options.defaultLabels) {
      this.registry.setDefaultLabels(options.defaultLabels);
    }

    // Include default Node.js metrics if requested
    if (options.includeDefaultMetrics) {
      const collectDefaultMetrics = require('prom-client').collectDefaultMetrics;
      collectDefaultMetrics({ register: this.registry });
    }
  }

  /**
   * Register a metric with Prometheus
   */
  registerMetric(name: string, type: MetricType, description: string, labels?: string[]): void {
    const metricName = this.formatMetricName(name);
    
    if (this.metrics.has(metricName)) {
      return;
    }

    let metric;
    switch (type) {
      case MetricType.COUNTER:
        metric = new Counter({
          name: metricName,
          help: description,
          labelNames: labels || [],
          registers: [this.registry]
        });
        break;
      
      case MetricType.GAUGE:
        metric = new Gauge({
          name: metricName,
          help: description,
          labelNames: labels || [],
          registers: [this.registry]
        });
        break;
      
      case MetricType.HISTOGRAM:
        metric = new Histogram({
          name: metricName,
          help: description,
          labelNames: labels || [],
          buckets: [0.1, 0.5, 1, 2, 5, 8, 10, 20, 50, 100],
          registers: [this.registry]
        });
        break;
      
      case MetricType.SUMMARY:
        metric = new Summary({
          name: metricName,
          help: description,
          labelNames: labels || [],
          percentiles: [0.5, 0.9, 0.95, 0.99],
          registers: [this.registry]
        });
        break;
    }

    this.metrics.set(metricName, metric);
  }

  /**
   * Export metrics to Prometheus format
   */
  async export(metrics: Map<string, MetricValue[]>): Promise<void> {
    for (const [name, values] of metrics.entries()) {
      const metric = this.metrics.get(this.formatMetricName(name));
      
      if (!metric) {
        continue;
      }

      for (const value of values) {
        if (metric instanceof Counter) {
          if (value.labels) {
            (metric as any).inc(value.labels, value.value);
          } else {
            metric.inc(value.value);
          }
        } else if (metric instanceof Gauge) {
          if (value.labels) {
            (metric as any).set(value.labels, value.value);
          } else {
            metric.set(value.value);
          }
        } else if (metric instanceof Histogram) {
          if (value.labels) {
            (metric as any).observe(value.labels, value.value);
          } else {
            metric.observe(value.value);
          }
        } else if (metric instanceof Summary) {
          if (value.labels) {
            (metric as any).observe(value.labels, value.value);
          } else {
            metric.observe(value.value);
          }
        }
      }
    }
  }

  /**
   * Get metrics in Prometheus format
   */
  async getMetrics(): Promise<string> {
    return this.registry.metrics();
  }

  /**
   * Get metrics as JSON
   */
  async getMetricsAsJSON(): Promise<any> {
    return this.registry.getMetricsAsJSON();
  }

  /**
   * Flush any pending metrics
   */
  async flush(): Promise<void> {
    // Prometheus doesn't buffer, so nothing to flush
  }

  /**
   * Reset all metrics
   */
  reset(): void {
    this.registry.resetMetrics();
  }

  /**
   * Format metric name for Prometheus
   */
  private formatMetricName(name: string): string {
    const prefix = this.options.prefix || 'forge';
    return `${prefix}_${name.replace(/[.-]/g, '_')}`;
  }
}

/**
 * Create Prometheus HTTP endpoint
 */
export function createPrometheusEndpoint(
  exporter: PrometheusExporter,
  options: {
    port?: number;
    path?: string;
    hostname?: string;
  } = {}
): void {
  const express = require('express');
  const app = express();
  
  const port = options.port || 9090;
  const path = options.path || '/metrics';
  const hostname = options.hostname || '0.0.0.0';

  app.get(path, async (req: any, res: any) => {
    try {
      res.set('Content-Type', 'text/plain');
      const metrics = await exporter.getMetrics();
      res.end(metrics);
    } catch (error) {
      res.status(500).end(error);
    }
  });

  app.get('/health', (req: any, res: any) => {
    res.json({ status: 'healthy' });
  });

  app.listen(port, hostname, () => {
    console.log(`Prometheus metrics endpoint listening on http://${hostname}:${port}${path}`);
  });
}
