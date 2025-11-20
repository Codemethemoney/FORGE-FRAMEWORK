/**
 * @fileoverview Telemetry Collector for Agent Framework
 * @module @forge/agent-core/telemetry
 * @version 1.0.0
 * @license MIT
 */
import { AgentError, AgentTelemetry, LogEntry, LogLevel, TelemetrySpan } from '../types';
/**
 * Telemetry collector for monitoring and tracing agent operations
 */
export declare class TelemetryCollector {
    private readonly telemetry;
    private readonly maxSpans;
    private readonly maxLogs;
    private readonly maxTraces;
    private activeSpans;
    constructor(telemetry: AgentTelemetry, options?: {
        maxSpans?: number;
        maxLogs?: number;
        maxTraces?: number;
    });
    /**
     * Start a new telemetry span
     */
    startSpan(operationName: string, tags?: Record<string, unknown>): TelemetrySpan;
    /**
     * Start a child span
     */
    startChildSpan(parentSpan: TelemetrySpan, operationName: string, tags?: Record<string, unknown>): TelemetrySpan;
    /**
     * End a telemetry span
     */
    endSpan(span: TelemetrySpan): void;
    /**
     * Add a log entry to a span
     */
    addSpanLog(span: TelemetrySpan, level: LogLevel, message: string): void;
    /**
     * Add a tag to a span
     */
    addSpanTag(span: TelemetrySpan, key: string, value: unknown): void;
    /**
     * Mark span as error
     */
    markSpanError(span: TelemetrySpan, error: Error): void;
    /**
     * Log a message
     */
    log(level: LogLevel, message: string, context?: Record<string, unknown>): void;
    /**
     * Log an error
     */
    logError(error: AgentError): void;
    /**
     * Add a trace
     */
    addTrace(trace: string): void;
    /**
     * Get all telemetry data
     */
    getTelemetry(): AgentTelemetry;
    /**
     * Get active spans
     */
    getActiveSpans(): TelemetrySpan[];
    /**
     * Get spans by trace ID
     */
    getSpansByTraceId(traceId: string): TelemetrySpan[];
    /**
     * Get logs by level
     */
    getLogsByLevel(level: LogLevel): LogEntry[];
    /**
     * Get recent logs
     */
    getRecentLogs(count: number): LogEntry[];
    /**
     * Clear telemetry data
     */
    clear(): void;
    /**
     * Export telemetry data to JSON
     */
    export(): string;
    /**
     * Get telemetry summary
     */
    getSummary(): {
        totalSpans: number;
        activeSpans: number;
        successfulSpans: number;
        failedSpans: number;
        totalLogs: number;
        errorLogs: number;
        warningLogs: number;
        totalTraces: number;
    };
    /**
     * Add a span to telemetry
     */
    private addSpan;
    /**
     * Update an existing span
     */
    private updateSpan;
    /**
     * Add a log entry
     */
    private addLog;
}
//# sourceMappingURL=telemetry-collector.d.ts.map