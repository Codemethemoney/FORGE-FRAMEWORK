"use strict";
/**
 * @fileoverview Telemetry Collector for Agent Framework
 * @module @forge/agent-core/telemetry
 * @version 1.0.0
 * @license MIT
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.TelemetryCollector = void 0;
const uuid_1 = require("uuid");
const types_1 = require("../types");
/**
 * Telemetry collector for monitoring and tracing agent operations
 */
class TelemetryCollector {
    telemetry;
    maxSpans;
    maxLogs;
    maxTraces;
    activeSpans = new Map();
    constructor(telemetry, options) {
        this.telemetry = telemetry;
        this.maxSpans = options?.maxSpans || 1000;
        this.maxLogs = options?.maxLogs || 10000;
        this.maxTraces = options?.maxTraces || 100;
    }
    /**
     * Start a new telemetry span
     */
    startSpan(operationName, tags) {
        const span = {
            traceId: (0, uuid_1.v4)(),
            spanId: (0, uuid_1.v4)(),
            operationName,
            startTime: Date.now(),
            tags: tags || {},
            logs: [],
            status: 'IN_PROGRESS',
        };
        this.activeSpans.set(span.spanId, span);
        this.addSpan(span);
        return span;
    }
    /**
     * Start a child span
     */
    startChildSpan(parentSpan, operationName, tags) {
        const span = {
            traceId: parentSpan.traceId,
            spanId: (0, uuid_1.v4)(),
            parentSpanId: parentSpan.spanId,
            operationName,
            startTime: Date.now(),
            tags: tags || {},
            logs: [],
            status: 'IN_PROGRESS',
        };
        this.activeSpans.set(span.spanId, span);
        this.addSpan(span);
        return span;
    }
    /**
     * End a telemetry span
     */
    endSpan(span) {
        span.endTime = Date.now();
        span.duration = span.endTime - span.startTime;
        if (span.status === 'IN_PROGRESS') {
            span.status = 'SUCCESS';
        }
        this.activeSpans.delete(span.spanId);
        this.updateSpan(span);
    }
    /**
     * Add a log entry to a span
     */
    addSpanLog(span, level, message) {
        const logEntry = {
            level,
            message,
            timestamp: Date.now(),
        };
        span.logs.push(logEntry);
        this.updateSpan(span);
    }
    /**
     * Add a tag to a span
     */
    addSpanTag(span, key, value) {
        span.tags[key] = value;
        this.updateSpan(span);
    }
    /**
     * Mark span as error
     */
    markSpanError(span, error) {
        span.status = 'ERROR';
        span.tags['error'] = true;
        span.tags['error.message'] = error.message;
        span.tags['error.stack'] = error.stack;
        this.updateSpan(span);
    }
    /**
     * Log a message
     */
    log(level, message, context) {
        const logEntry = {
            level,
            message,
            timestamp: Date.now(),
            context,
        };
        this.addLog(logEntry);
    }
    /**
     * Log an error
     */
    logError(error) {
        const logEntry = {
            level: types_1.LogLevel.ERROR,
            message: error.message,
            timestamp: error.timestamp,
            context: {
                code: error.code,
                agentId: error.agentId,
                taskId: error.taskId,
                retryable: error.retryable,
            },
            error: new Error(error.message),
        };
        this.addLog(logEntry);
        this.addTrace(error.stack || error.message);
    }
    /**
     * Add a trace
     */
    addTrace(trace) {
        this.telemetry.traces.push(trace);
        // Maintain max traces limit
        while (this.telemetry.traces.length > this.maxTraces) {
            this.telemetry.traces.shift();
        }
    }
    /**
     * Get all telemetry data
     */
    getTelemetry() {
        return {
            spans: [...this.telemetry.spans],
            metrics: { ...this.telemetry.metrics },
            logs: [...this.telemetry.logs],
            traces: [...this.telemetry.traces],
        };
    }
    /**
     * Get active spans
     */
    getActiveSpans() {
        return Array.from(this.activeSpans.values());
    }
    /**
     * Get spans by trace ID
     */
    getSpansByTraceId(traceId) {
        return this.telemetry.spans.filter(span => span.traceId === traceId);
    }
    /**
     * Get logs by level
     */
    getLogsByLevel(level) {
        return this.telemetry.logs.filter(log => log.level === level);
    }
    /**
     * Get recent logs
     */
    getRecentLogs(count) {
        const logs = [...this.telemetry.logs];
        return logs.slice(-count);
    }
    /**
     * Clear telemetry data
     */
    clear() {
        this.telemetry.spans = [];
        this.telemetry.logs = [];
        this.telemetry.traces = [];
        this.activeSpans.clear();
    }
    /**
     * Export telemetry data to JSON
     */
    export() {
        return JSON.stringify({
            spans: this.telemetry.spans,
            logs: this.telemetry.logs,
            traces: this.telemetry.traces,
            metrics: this.telemetry.metrics,
            timestamp: Date.now(),
        }, null, 2);
    }
    /**
     * Get telemetry summary
     */
    getSummary() {
        const successfulSpans = this.telemetry.spans.filter(s => s.status === 'SUCCESS').length;
        const failedSpans = this.telemetry.spans.filter(s => s.status === 'ERROR').length;
        const errorLogs = this.telemetry.logs.filter(l => l.level === types_1.LogLevel.ERROR).length;
        const warningLogs = this.telemetry.logs.filter(l => l.level === types_1.LogLevel.WARN).length;
        return {
            totalSpans: this.telemetry.spans.length,
            activeSpans: this.activeSpans.size,
            successfulSpans,
            failedSpans,
            totalLogs: this.telemetry.logs.length,
            errorLogs,
            warningLogs,
            totalTraces: this.telemetry.traces.length,
        };
    }
    /**
     * Add a span to telemetry
     */
    addSpan(span) {
        this.telemetry.spans.push(span);
        // Maintain max spans limit
        while (this.telemetry.spans.length > this.maxSpans) {
            const removed = this.telemetry.spans.shift();
            if (removed && this.activeSpans.has(removed.spanId)) {
                this.activeSpans.delete(removed.spanId);
            }
        }
    }
    /**
     * Update an existing span
     */
    updateSpan(span) {
        const index = this.telemetry.spans.findIndex(s => s.spanId === span.spanId);
        if (index !== -1) {
            this.telemetry.spans[index] = span;
        }
    }
    /**
     * Add a log entry
     */
    addLog(logEntry) {
        this.telemetry.logs.push(logEntry);
        // Maintain max logs limit
        while (this.telemetry.logs.length > this.maxLogs) {
            this.telemetry.logs.shift();
        }
    }
}
exports.TelemetryCollector = TelemetryCollector;
//# sourceMappingURL=telemetry-collector.js.map