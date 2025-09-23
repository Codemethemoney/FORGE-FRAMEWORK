/**
 * @fileoverview Telemetry Collector for Agent Framework
 * @module @forge/agent-core/telemetry
 * @version 1.0.0
 * @license MIT
 */

import { v4 as uuidv4 } from 'uuid';
import {
  AgentError,
  AgentTelemetry,
  LogEntry,
  LogLevel,
  TelemetrySpan,
} from '../types';

/**
 * Telemetry collector for monitoring and tracing agent operations
 */
export class TelemetryCollector {
  private readonly telemetry: AgentTelemetry;
  private readonly maxSpans: number;
  private readonly maxLogs: number;
  private readonly maxTraces: number;
  private activeSpans: Map<string, TelemetrySpan> = new Map();

  constructor(
    telemetry: AgentTelemetry,
    options?: {
      maxSpans?: number;
      maxLogs?: number;
      maxTraces?: number;
    }
  ) {
    this.telemetry = telemetry;
    this.maxSpans = options?.maxSpans || 1000;
    this.maxLogs = options?.maxLogs || 10000;
    this.maxTraces = options?.maxTraces || 100;
  }

  /**
   * Start a new telemetry span
   */
  public startSpan(
    operationName: string,
    tags?: Record<string, unknown>
  ): TelemetrySpan {
    const span: TelemetrySpan = {
      traceId: uuidv4(),
      spanId: uuidv4(),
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
  public startChildSpan(
    parentSpan: TelemetrySpan,
    operationName: string,
    tags?: Record<string, unknown>
  ): TelemetrySpan {
    const span: TelemetrySpan = {
      traceId: parentSpan.traceId,
      spanId: uuidv4(),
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
  public endSpan(span: TelemetrySpan): void {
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
  public addSpanLog(span: TelemetrySpan, level: LogLevel, message: string): void {
    const logEntry: LogEntry = {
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
  public addSpanTag(span: TelemetrySpan, key: string, value: unknown): void {
    span.tags[key] = value;
    this.updateSpan(span);
  }

  /**
   * Mark span as error
   */
  public markSpanError(span: TelemetrySpan, error: Error): void {
    span.status = 'ERROR';
    span.tags['error'] = true;
    span.tags['error.message'] = error.message;
    span.tags['error.stack'] = error.stack;
    this.updateSpan(span);
  }

  /**
   * Log a message
   */
  public log(level: LogLevel, message: string, context?: Record<string, unknown>): void {
    const logEntry: LogEntry = {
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
  public logError(error: AgentError): void {
    const logEntry: LogEntry = {
      level: LogLevel.ERROR,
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
  public addTrace(trace: string): void {
    this.telemetry.traces.push(trace);

    // Maintain max traces limit
    while (this.telemetry.traces.length > this.maxTraces) {
      this.telemetry.traces.shift();
    }
  }

  /**
   * Get all telemetry data
   */
  public getTelemetry(): AgentTelemetry {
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
  public getActiveSpans(): TelemetrySpan[] {
    return Array.from(this.activeSpans.values());
  }

  /**
   * Get spans by trace ID
   */
  public getSpansByTraceId(traceId: string): TelemetrySpan[] {
    return this.telemetry.spans.filter(span => span.traceId === traceId);
  }

  /**
   * Get logs by level
   */
  public getLogsByLevel(level: LogLevel): LogEntry[] {
    return this.telemetry.logs.filter(log => log.level === level);
  }

  /**
   * Get recent logs
   */
  public getRecentLogs(count: number): LogEntry[] {
    const logs = [...this.telemetry.logs];
    return logs.slice(-count);
  }

  /**
   * Clear telemetry data
   */
  public clear(): void {
    this.telemetry.spans = [];
    this.telemetry.logs = [];
    this.telemetry.traces = [];
    this.activeSpans.clear();
  }

  /**
   * Export telemetry data to JSON
   */
  public export(): string {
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
  public getSummary(): {
    totalSpans: number;
    activeSpans: number;
    successfulSpans: number;
    failedSpans: number;
    totalLogs: number;
    errorLogs: number;
    warningLogs: number;
    totalTraces: number;
  } {
    const successfulSpans = this.telemetry.spans.filter(s => s.status === 'SUCCESS').length;
    const failedSpans = this.telemetry.spans.filter(s => s.status === 'ERROR').length;
    const errorLogs = this.telemetry.logs.filter(l => l.level === LogLevel.ERROR).length;
    const warningLogs = this.telemetry.logs.filter(l => l.level === LogLevel.WARN).length;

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
  private addSpan(span: TelemetrySpan): void {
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
  private updateSpan(span: TelemetrySpan): void {
    const index = this.telemetry.spans.findIndex(s => s.spanId === span.spanId);
    if (index !== -1) {
      this.telemetry.spans[index] = span;
    }
  }

  /**
   * Add a log entry
   */
  private addLog(logEntry: LogEntry): void {
    this.telemetry.logs.push(logEntry);

    // Maintain max logs limit
    while (this.telemetry.logs.length > this.maxLogs) {
      this.telemetry.logs.shift();
    }
  }
}
