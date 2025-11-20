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
export declare class TelemetryCollector extends EventEmitter {
    private config;
    private metrics;
    private spans;
    private context?;
    private flushTimer?;
    private stats;
    constructor(config: TelemetryConfig);
    /**
     * Start automatic flush timer
     */
    private startAutoFlush;
    /**
     * Stop automatic flush timer
     */
    private stopAutoFlush;
    /**
     * Set request context for correlation
     */
    setContext(context: RequestContext): void;
    /**
     * Clear request context
     */
    clearContext(): void;
    /**
     * Record a metric
     */
    recordMetric(name: string, value: number, type?: MetricType, labels?: Record<string, string>): void;
    /**
     * Record a counter metric
     */
    increment(name: string, value?: number, labels?: Record<string, string>): void;
    /**
     * Record a gauge metric
     */
    gauge(name: string, value: number, labels?: Record<string, string>): void;
    /**
     * Record a histogram metric
     */
    histogram(name: string, value: number, labels?: Record<string, string>): void;
    /**
     * Start a span for tracing
     */
    startSpan(operation: string, parentId?: string): Span;
    /**
     * End a span
     */
    endSpan(spanId: string, status?: 'ok' | 'error'): void;
    /**
     * Add event to a span
     */
    addSpanEvent(spanId: string, name: string, attributes?: Record<string, any>): void;
    /**
     * Set span attribute
     */
    setSpanAttribute(spanId: string, key: string, value: any): void;
    /**
     * Flush collected telemetry
     */
    flush(): Promise<void>;
    /**
     * Send batch to telemetry endpoint
     */
    private sendBatch;
    /**
     * Generate unique ID
     */
    private generateId;
    /**
     * Get telemetry statistics
     */
    getStats(): typeof this.stats & {
        pendingMetrics: number;
        activeSpans: number;
    };
    /**
     * Export metrics for analysis
     */
    exportMetrics(): Metric[];
    /**
     * Export spans for analysis
     */
    exportSpans(): Span[];
    /**
     * Reset telemetry collector
     */
    reset(): void;
    /**
     * Shutdown telemetry collector
     */
    shutdown(): Promise<void>;
}
export {};
//# sourceMappingURL=telemetry.d.ts.map