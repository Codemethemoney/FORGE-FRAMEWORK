/**
 * @fileoverview Core metrics collector implementation
 * @module @forge/observability/metrics
 */

import { EventEmitter } from 'events';
import { MetricConfig, MetricType, MetricValue, MetricsCollector } from './types';

export class MetricsCollectorBase extends EventEmitter implements MetricsCollector {
  private metrics: Map<string, MetricValue[]> = new Map();
  private configs: Map<string, MetricConfig> = new Map();
  private collectInterval: NodeJS.Timeout | null = null;
  private bufferSize = 10000;
  private flushInterval = 30000; // 30 seconds

  constructor(private name: string) {
    super();
    this.startAutoFlush();
  }

  /**
   * Register a new metric
   */
  registerMetric(config: MetricConfig): void {
    if (this.configs.has(config.name)) {
      throw new Error(`Metric ${config.name} already registered`);
    }
    this.configs.set(config.name, config);
    this.metrics.set(config.name, []);
  }

  /**
   * Record a metric value
   */
  record(name: string, value: number, labels?: Record<string, string>): void {
    const config = this.configs.get(name);
    if (!config) {
      throw new Error(`Metric ${name} not registered`);
    }

    const values = this.metrics.get(name) || [];
    values.push({
      value,
      timestamp: Date.now(),
      labels
    });

    // Apply buffer limit
    if (values.length > this.bufferSize) {
      values.shift();
    }

    this.metrics.set(name, values);
    this.emit('metric:recorded', { name, value, labels });
  }

  /**
   * Increment a counter metric
   */
  increment(name: string, delta = 1, labels?: Record<string, string>): void {
    const config = this.configs.get(name);
    if (!config || config.type !== MetricType.COUNTER) {
      throw new Error(`${name} is not a counter metric`);
    }

    const values = this.metrics.get(name) || [];
    const lastValue = values[values.length - 1]?.value || 0;
    this.record(name, lastValue + delta, labels);
  }

  /**
   * Set a gauge value
   */
  gauge(name: string, value: number, labels?: Record<string, string>): void {
    const config = this.configs.get(name);
    if (!config || config.type !== MetricType.GAUGE) {
      throw new Error(`${name} is not a gauge metric`);
    }
    this.record(name, value, labels);
  }

  /**
   * Record a histogram observation
   */
  histogram(name: string, value: number, labels?: Record<string, string>): void {
    const config = this.configs.get(name);
    if (!config || config.type !== MetricType.HISTOGRAM) {
      throw new Error(`${name} is not a histogram metric`);
    }
    this.record(name, value, labels);
  }

  /**
   * Collect all metrics
   */
  async collect(): Promise<Map<string, MetricValue>> {
    const snapshot = new Map<string, MetricValue>();
    
    for (const [name, values] of this.metrics.entries()) {
      if (values.length > 0) {
        const config = this.configs.get(name)!;
        
        // Get latest value for gauges, sum for counters
        if (config.type === MetricType.GAUGE) {
          snapshot.set(name, values[values.length - 1]);
        } else if (config.type === MetricType.COUNTER) {
          const sum = values.reduce((acc, v) => acc + v.value, 0);
          snapshot.set(name, {
            value: sum,
            timestamp: Date.now(),
            labels: values[values.length - 1]?.labels
          });
        } else if (config.type === MetricType.HISTOGRAM) {
          // Calculate percentiles
          const sorted = values.map(v => v.value).sort((a, b) => a - b);
          const p50 = sorted[Math.floor(sorted.length * 0.5)];
          const p95 = sorted[Math.floor(sorted.length * 0.95)];
          const p99 = sorted[Math.floor(sorted.length * 0.99)];
          
          snapshot.set(`${name}_p50`, { value: p50, timestamp: Date.now() });
          snapshot.set(`${name}_p95`, { value: p95, timestamp: Date.now() });
          snapshot.set(`${name}_p99`, { value: p99, timestamp: Date.now() });
        }
      }
    }
    
    return snapshot;
  }

  /**
   * Get metric configurations
   */
  getMetricConfig(): MetricConfig[] {
    return Array.from(this.configs.values());
  }

  /**
   * Clear all metrics
   */
  clear(): void {
    for (const [name] of this.metrics) {
      this.metrics.set(name, []);
    }
  }

  /**
   * Start automatic flush
   */
  private startAutoFlush(): void {
    this.collectInterval = setInterval(() => {
      this.emit('flush');
    }, this.flushInterval);
  }

  /**
   * Shutdown collector
   */
  shutdown(): void {
    if (this.collectInterval) {
      clearInterval(this.collectInterval);
      this.collectInterval = null;
    }
    this.removeAllListeners();
  }
}

/**
 * System metrics collector
 */
export class SystemMetricsCollector extends MetricsCollectorBase {
  constructor() {
    super('system');
    this.registerSystemMetrics();
    this.startCollection();
  }

  private registerSystemMetrics(): void {
    // CPU metrics
    this.registerMetric({
      name: 'system_cpu_usage',
      type: MetricType.GAUGE,
      description: 'CPU usage percentage',
      unit: 'percent'
    });

    // Memory metrics
    this.registerMetric({
      name: 'system_memory_used',
      type: MetricType.GAUGE,
      description: 'Memory used in bytes',
      unit: 'bytes'
    });

    this.registerMetric({
      name: 'system_memory_heap_used',
      type: MetricType.GAUGE,
      description: 'Heap memory used in bytes',
      unit: 'bytes'
    });

    // Event loop metrics
    this.registerMetric({
      name: 'system_event_loop_lag',
      type: MetricType.HISTOGRAM,
      description: 'Event loop lag in milliseconds',
      unit: 'milliseconds',
      buckets: [0.1, 1, 5, 10, 50, 100, 500, 1000]
    });

    // GC metrics
    this.registerMetric({
      name: 'system_gc_pause',
      type: MetricType.HISTOGRAM,
      description: 'Garbage collection pause duration',
      unit: 'milliseconds'
    });
  }

  private startCollection(): void {
    setInterval(() => {
      const memUsage = process.memoryUsage();
      const cpuUsage = process.cpuUsage();
      
      // Record memory metrics
      this.gauge('system_memory_used', memUsage.rss);
      this.gauge('system_memory_heap_used', memUsage.heapUsed);
      
      // Record CPU (simplified - in production use more sophisticated calculation)
      const totalCpu = cpuUsage.user + cpuUsage.system;
      this.gauge('system_cpu_usage', totalCpu / 1000000); // Convert to percentage
      
      // Measure event loop lag
      const start = process.hrtime.bigint();
      setImmediate(() => {
        const lag = Number(process.hrtime.bigint() - start) / 1000000; // Convert to ms
        this.histogram('system_event_loop_lag', lag);
      });
    }, 5000); // Collect every 5 seconds
  }
}

/**
 * Application metrics collector for FORGE-specific metrics
 */
export class ForgeMetricsCollector extends MetricsCollectorBase {
  constructor() {
    super('forge');
    this.registerForgeMetrics();
  }

  private registerForgeMetrics(): void {
    // T-Code metrics
    this.registerMetric({
      name: 'tcode_hash_duration',
      type: MetricType.HISTOGRAM,
      description: 'T-Code hash operation duration',
      unit: 'milliseconds',
      buckets: [0.1, 0.5, 1, 2, 5, 8, 10, 15, 20]
    });

    this.registerMetric({
      name: 'tcode_retrieval_duration',
      type: MetricType.HISTOGRAM,
      description: 'T-Code retrieval duration',
      unit: 'milliseconds',
      buckets: [0.1, 0.5, 1, 2, 3, 5, 8, 10]
    });

    this.registerMetric({
      name: 'tcode_cache_hits',
      type: MetricType.COUNTER,
      description: 'T-Code cache hit count'
    });

    this.registerMetric({
      name: 'tcode_cache_misses',
      type: MetricType.COUNTER,
      description: 'T-Code cache miss count'
    });

    // Agent metrics
    this.registerMetric({
      name: 'agent_task_duration',
      type: MetricType.HISTOGRAM,
      description: 'Agent task execution duration',
      unit: 'milliseconds',
      labels: ['agent_type', 'task_type']
    });

    this.registerMetric({
      name: 'agent_token_usage',
      type: MetricType.COUNTER,
      description: 'Agent token usage',
      labels: ['agent_type']
    });

    this.registerMetric({
      name: 'agent_queue_size',
      type: MetricType.GAUGE,
      description: 'Agent task queue size',
      labels: ['agent_type']
    });

    // Contract metrics
    this.registerMetric({
      name: 'contract_validation_duration',
      type: MetricType.HISTOGRAM,
      description: 'Contract validation duration',
      unit: 'milliseconds',
      buckets: [0.1, 0.5, 1, 2, 5, 10, 20]
    });

    this.registerMetric({
      name: 'contract_violations',
      type: MetricType.COUNTER,
      description: 'Contract violation count',
      labels: ['contract_type', 'violation_type']
    });

    // B-Mad metrics
    this.registerMetric({
      name: 'bmad_decomposition_depth',
      type: MetricType.HISTOGRAM,
      description: 'B-Mad decomposition depth',
      buckets: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
    });

    this.registerMetric({
      name: 'bmad_task_count',
      type: MetricType.HISTOGRAM,
      description: 'B-Mad generated task count',
      buckets: [1, 5, 10, 20, 50, 100, 200, 500]
    });
  }
}
