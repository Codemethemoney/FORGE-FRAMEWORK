/**
 * @fileoverview Progress monitoring and reporting system
 * @module @forge/agent-orchestrator/monitoring
 * @version 1.0.0
 * @license MIT
 */
import type { MonitorConfig, AlertSeverityLevel, MonitoringSnapshot, HealthCheck, AnomalyDetection, TraceInfo, ProgressReport, Alert } from '../types';
/**
 * Progress monitoring system
 */
export declare class ProgressMonitor {
    private readonly config;
    private readonly metrics;
    private readonly alerts;
    private readonly dashboard;
    private readonly anomalyDetector;
    private readonly healthChecker;
    private readonly tracer;
    private readonly history;
    private intervalId;
    constructor(config?: Partial<MonitorConfig>);
    /**
     * Get default metrics configuration
     */
    private getDefaultMetrics;
    /**
     * Get default alerts configuration
     */
    private getDefaultAlerts;
    /**
     * Initialize metric collectors
     */
    private initializeMetrics;
    /**
     * Initialize alert managers
     */
    private initializeAlerts;
    /**
     * Start real-time monitoring
     */
    startMonitoring(): void;
    /**
     * Stop real-time monitoring
     */
    stopMonitoring(): void;
    /**
     * Collect monitoring snapshot
     */
    collectSnapshot(): Promise<MonitoringSnapshot>;
    /**
     * Collect system metrics
     */
    private collectSystemMetrics;
    /**
     * Collect task metrics
     */
    private collectTaskMetrics;
    /**
     * Collect agent metrics
     */
    private collectAgentMetrics;
    /**
     * Collect resource metrics
     */
    private collectResourceMetrics;
    /**
     * Collect performance metrics
     */
    private collectPerformanceMetrics;
    /**
     * Check alerts
     */
    private checkAlerts;
    /**
     * Prune old history
     */
    private pruneHistory;
    /**
     * Get progress report
     */
    getProgressReport(tasks: Map<string, any>): ProgressReport;
    /**
     * Calculate overall progress
     */
    private calculateOverallProgress;
    /**
     * Create empty snapshot
     */
    private createEmptySnapshot;
    /**
     * Trigger alert manually
     */
    triggerAlert(name: string, severity: AlertSeverityLevel, message: string, context?: Record<string, any>): Promise<Alert>;
    /**
     * Deliver alert to channel
     */
    private deliverAlert;
    /**
     * Get health check
     */
    getHealthCheck(): Promise<HealthCheck[]>;
    /**
     * Get anomaly detection results
     */
    getAnomalyDetection(): AnomalyDetection | null;
    /**
     * Start trace
     */
    startTrace(operation: string): TraceInfo;
    /**
     * End trace
     */
    endTrace(traceId: string): void;
    /**
     * Get monitoring history
     */
    getHistory(): MonitoringSnapshot[];
    /**
     * Get latest snapshot
     */
    getLatestSnapshot(): MonitoringSnapshot | null;
}
//# sourceMappingURL=progress-monitor.d.ts.map