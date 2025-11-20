/**
 * @module @forge/tcode-core/utils/telemetry
 * @fileoverview Telemetry collection for T-Code system monitoring
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */
import { EventEmitter } from 'events';
/**
 * Telemetry collector for system monitoring
 */
export class TelemetryCollector extends EventEmitter {
    config;
    metrics = [];
    spans = new Map();
    context;
    flushTimer;
    stats = {
        metricsCollected: 0,
        spansCollected: 0,
        batchesSent: 0,
        errors: 0
    };
    constructor(config) {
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
    startAutoFlush() {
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
    stopAutoFlush() {
        if (this.flushTimer) {
            clearInterval(this.flushTimer);
            this.flushTimer = undefined;
        }
    }
    /**
     * Set request context for correlation
     */
    setContext(context) {
        this.context = context;
    }
    /**
     * Clear request context
     */
    clearContext() {
        this.context = undefined;
    }
    /**
     * Record a metric
     */
    recordMetric(name, value, type = 'counter', labels) {
        if (!this.config.enabled)
            return;
        const metric = {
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
    increment(name, value = 1, labels) {
        this.recordMetric(name, value, 'counter', labels);
    }
    /**
     * Record a gauge metric
     */
    gauge(name, value, labels) {
        this.recordMetric(name, value, 'gauge', labels);
    }
    /**
     * Record a histogram metric
     */
    histogram(name, value, labels) {
        this.recordMetric(name, value, 'histogram', labels);
    }
    /**
     * Start a span for tracing
     */
    startSpan(operation, parentId) {
        const span = {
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
    endSpan(spanId, status = 'ok') {
        const span = this.spans.get(spanId);
        if (!span)
            return;
        span.endTime = Date.now();
        span.duration = span.endTime - span.startTime;
        span.status = status;
        this.emit('span:ended', span);
        // Keep span for batching, will be cleared on flush
    }
    /**
     * Add event to a span
     */
    addSpanEvent(spanId, name, attributes) {
        const span = this.spans.get(spanId);
        if (!span)
            return;
        span.events.push({
            name,
            timestamp: Date.now(),
            attributes
        });
    }
    /**
     * Set span attribute
     */
    setSpanAttribute(spanId, key, value) {
        const span = this.spans.get(spanId);
        if (!span)
            return;
        span.attributes[key] = value;
    }
    /**
     * Flush collected telemetry
     */
    async flush() {
        if (!this.config.enabled)
            return;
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
        }
        catch (error) {
            console.error('[TelemetryCollector] Flush failed:', error);
            this.stats.errors++;
            throw error;
        }
    }
    /**
     * Send batch to telemetry endpoint
     */
    async sendBatch(batch) {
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
    generateId() {
        return Math.random().toString(36).substr(2, 9) + Date.now().toString(36);
    }
    /**
     * Get telemetry statistics
     */
    getStats() {
        return {
            ...this.stats,
            pendingMetrics: this.metrics.length,
            activeSpans: this.spans.size
        };
    }
    /**
     * Export metrics for analysis
     */
    exportMetrics() {
        return [...this.metrics];
    }
    /**
     * Export spans for analysis
     */
    exportSpans() {
        return Array.from(this.spans.values());
    }
    /**
     * Reset telemetry collector
     */
    reset() {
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
    async shutdown() {
        this.stopAutoFlush();
        await this.flush();
        this.reset();
        this.emit('telemetry:shutdown');
    }
}
//# sourceMappingURL=telemetry.js.map