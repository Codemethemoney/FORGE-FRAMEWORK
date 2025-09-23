/**
 * @module @forge/tcode-core/utils/telemetry
 * @fileoverview Telemetry collection for T-Code system monitoring
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */

import { EventEmitter } from 'events';
import { RequestContext } from '../types';

/**
 * Telemetry metric types
 */
type MetricType = 'counter' | 'gauge' | 'histogram' | 'summary';

/**
 * Telemetry metric
 */
interface Metric {
  name: string;
  type: MetricType;
  value: number;
  labels?: Record<string, string>;
  timestamp: number;
}

/**
 * Telemetry span
 */
interface Span {
  id: string;
  traceId: string;
  parentId?: string;
  operation: string;
  startTime: number;
  endTime?: number;
  duration?: number;
  attributes: Record<string, any>;
  events: SpanEvent[];
  status: 'ok' | 'error';
}

/**
 * Span event
 */
interface SpanEvent {
  name: string;
  timestamp: number;
  attributes?: Record<string, any>;
}

/**
 * Telemetry configuration
 */
interface TelemetryConfig {
  serviceName: string;
  enabled?: boolean;
  batchSize?: number;
  flushInterval?: number;
  endpoint?: string;
}

/**
 * Telemetry collector for system monitoring
 */
export class TelemetryCollector extends EventEmitter {
  private config: Required<TelemetryConfig>;
  private metrics: Metric[] = [];
  private spans: Map<string, Span> = new Map();
  private context?: RequestContext;
  private flushTimer?: NodeJS.Timer;
  private stats = {
    metricsCollected: 0,
    spansCollected: 0,
    batchesSent: 0,
    errors: 0
  };

  constructor(config: TelemetryConfig) {
    super();
    this.config = {
      serviceName: config.serviceName,
      enabled: config.enabled ?? true,
      batchSize: config.batchSize ?? 100,
      flushInterval: config.flushInterval ?? 10000,
      endpoint: config.endpoint ?? 'http://localhost:4318/v1/metrics'
    };

    if (this.config.enabled) {
      this.startAutoFlush();
    }
  }

  /**
   * Start automatic flush timer
   */
  private startAutoFlush(): void {
    this.flushTimer = setInterval(() => {
      this.flush().catch(error => {
        console.error('[TelemetryCollector] Auto flush failed:', error);
        this.stats.errors++;
      });
    }, this.config.flushInterval);
  }

  /**
   * Stop automatic flush timer
   */
  private stopAutoFlush(): void {
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
      this.flushTimer = undefined;
    }
  }

  /**
   * Set request context for correlation
   */
  setContext(context: RequestContext): void {
    this.context = context;
  }

  /**
   * Clear request context
   */
  clearContext(): void {
    this.context = undefined;
  }

  /**
   * Record a metric
   */
  recordMetric(
    name: string,
    value: number,
    type: MetricType = 'counter',
    labels?: Record<string, string>
  ): void {
    if (!this.config.enabled) return;

    const metric: Metric = {
      name: `${this.config.serviceName}.${name}`,
      type,
      value,
      labels: {
        ...labels,
        service: this.config.serviceName,
        ...(this.context && {
          request_id: this.context.requestId,
          tenant_id: this.context.tenantId
        })
      },
      timestamp: Date.now()
    };

    this.metrics.push(metric);
    this.stats.metricsCollected++;

    // Auto-flush if batch size reached
    if (this.metrics.length >= this.config.batchSize) {
      this.flush().catch(error => {
        console.error('[TelemetryCollector] Batch flush failed:', error);
        this.stats.errors++;
      });
    }

    this.emit('metric:recorded', metric);
  }

  /**
   * Record a counter metric
   */
  increment(name: string, value: number = 1, labels?: Record<string, string>): void {
    this.recordMetric(name, value, 'counter', labels);
  }

  /**
   * Record a gauge metric
   */
  gauge(name: string, value: number, labels?: Record<string, string>): void {
    this.recordMetric(name, value, 'gauge', labels);
  }

  /**
   * Record a histogram metric
   */
  histogram(name: string, value: number, labels?: Record<string, string>): void {
    this.recordMetric(name, value, 'histogram', labels);
  }

  /**
   * Start a span for tracing
   */
  startSpan(operation: string, parentId?: string): Span {
    const span: Span = {
      id: this.generateId(),
      traceId: this.context?.correlationId || this.generateId(),
      parentId,
      operation,
      startTime: Date.now(),
      attributes: {
        service: this.config.serviceName,
        ...(this.context && {
          request_id: this.context.requestId,
          tenant_id: this.context.tenantId
        })
      },
      events: [],
      status: 'ok'
    };

    this.spans.set(span.id, span);
    this.stats.spansCollected++;

    this.emit('span:started', span);

    return span;
  }

  /**
   * End a span
   */
  endSpan(spanId: string, status: 'ok' | 'error' = 'ok'): void {
    const span = this.spans.get(spanId);
    if (!span) return;

    span.endTime = Date.now();
    span.duration = span.endTime - span.startTime;
    span.status = status;

    this.emit('span:ended', span);

    // Keep span for batching, will be cleared on flush
  }

  /**
   * Add event to a span
   */
  addSpanEvent(spanId: string, name: string, attributes?: Record<string, any>): void {
    const span = this.spans.get(spanId);
    if (!span) return;

    span.events.push({
      name,
      timestamp: Date.now(),
      attributes
    });
  }

  /**
   * Set span attribute
   */
  setSpanAttribute(spanId: string, key: string, value: any): void {
    const span = this.spans.get(spanId);
    if (!span) return;

    span.attributes[key] = value;
  }

  /**
   * Flush collected telemetry
   */
  async flush(): Promise<void> {
    if (!this.config.enabled) return;

    if (this.metrics.length === 0 && this.spans.size === 0) {
      return;
    }

    try {
      // Prepare batch
      const batch = {
        metrics: [...this.metrics],
        spans: Array.from(this.spans.values()).filter(s => s.endTime),
        timestamp: Date.now(),
        service: this.config.serviceName
      };

      // Clear collected data
      this.metrics = [];
      
      // Only clear completed spans
      for (const span of batch.spans) {
        this.spans.delete(span.id);
      }

      // Send batch (in production, would use actual telemetry endpoint)
      await this.sendBatch(batch);

      this.stats.batchesSent++;
      this.emit('telemetry:flushed', batch);

    } catch (error) {
      console.error('[TelemetryCollector] Flush failed:', error);
      this.stats.errors++;
      throw error;
    }
  }

  /**
   * Send batch to telemetry endpoint
   */
  private async sendBatch(batch: any): Promise<void> {
    // In production, would send to actual telemetry service
    // For now, just log if in debug mode
    if (process.env.NODE_ENV === 'development') {
      console.debug('[TelemetryCollector] Would send batch:', {
        metrics: batch.metrics.length,
        spans: batch.spans.length
      });
    }

    // Simulate network call
    await new Promise(resolve => setTimeout(resolve, 10));
  }

  /**
   * Generate unique ID
   */
  private generateId(): string {
    return Math.random().toString(36).substr(2, 9) + Date.now().toString(36);
  }

  /**
   * Get telemetry statistics
   */
  getStats(): typeof this.stats & {
    pendingMetrics: number;
    activeSpans: number;
  } {
    return {
      ...this.stats,
      pendingMetrics: this.metrics.length,
      activeSpans: this.spans.size
    };
  }

  /**
   * Export metrics for analysis
   */
  exportMetrics(): Metric[] {
    return [...this.metrics];
  }

  /**
   * Export spans for analysis
   */
  exportSpans(): Span[] {
    return Array.from(this.spans.values());
  }

  /**
   * Reset telemetry collector
   */
  reset(): void {
    this.metrics = [];
    this.spans.clear();
    this.stats = {
      metricsCollected: 0,
      spansCollected: 0,
      batchesSent: 0,
      errors: 0
    };
  }

  /**
   * Shutdown telemetry collector
   */
  async shutdown(): Promise<void> {
    this.stopAutoFlush();
    await this.flush();
    this.reset();
    this.emit('telemetry:shutdown');
  }
}