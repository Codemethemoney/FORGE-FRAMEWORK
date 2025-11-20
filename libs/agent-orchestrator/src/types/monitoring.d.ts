/**
 * @fileoverview Progress monitoring specific types
 * @module @forge/agent-orchestrator/types/monitoring
 * @version 1.0.0
 * @license MIT
 */
import type { TaskStatus } from '@forge/agent-tasks';
/**
 * Monitor configuration
 */
export interface MonitorConfig {
    /** Monitoring interval in ms */
    interval: number;
    /** Enable real-time updates */
    realTime: boolean;
    /** Metrics to track */
    metrics: MetricConfig[];
    /** Alert configuration */
    alerts: AlertConfig[];
    /** Dashboard configuration */
    dashboard?: DashboardConfig;
    /** History retention days */
    retentionDays: number;
    /** Enable anomaly detection */
    enableAnomalyDetection: boolean;
}
/**
 * Metric configuration
 */
export interface MetricConfig {
    /** Metric name */
    name: string;
    /** Metric type */
    type: MetricType;
    /** Collection method */
    method: CollectionMethod;
    /** Aggregation function */
    aggregation?: AggregationFunction;
    /** Sampling rate */
    samplingRate?: number;
    /** Unit */
    unit: string;
    /** Thresholds */
    thresholds?: MetricThreshold[];
}
/**
 * Metric types
 */
export declare enum MetricType {
    GAUGE = "gauge",
    COUNTER = "counter",
    HISTOGRAM = "histogram",
    SUMMARY = "summary",
    RATE = "rate",
    PERCENTILE = "percentile"
}
/**
 * Collection methods
 */
export declare enum CollectionMethod {
    PUSH = "push",
    PULL = "pull",
    STREAM = "stream",
    BATCH = "batch"
}
/**
 * Aggregation functions
 */
export declare enum AggregationFunction {
    SUM = "sum",
    AVG = "avg",
    MIN = "min",
    MAX = "max",
    COUNT = "count",
    RATE = "rate",
    P50 = "p50",
    P95 = "p95",
    P99 = "p99"
}
/**
 * Metric threshold
 */
export interface MetricThreshold {
    /** Threshold name */
    name: string;
    /** Threshold value */
    value: number;
    /** Comparison operator */
    operator: ThresholdOperator;
    /** Duration before triggering */
    duration?: number;
    /** Severity when breached */
    severity: AlertSeverityLevel;
}
/**
 * Threshold operators
 */
export declare enum ThresholdOperator {
    GREATER_THAN = ">",
    LESS_THAN = "<",
    GREATER_THAN_OR_EQUAL = ">=",
    LESS_THAN_OR_EQUAL = "<=",
    EQUAL = "==",
    NOT_EQUAL = "!=",
    IN_RANGE = "in",
    OUT_OF_RANGE = "out"
}
/**
 * Alert configuration
 */
export interface AlertConfig {
    /** Alert name */
    name: string;
    /** Alert condition */
    condition: AlertCondition;
    /** Alert severity */
    severity: AlertSeverityLevel;
    /** Alert channels */
    channels: AlertChannel[];
    /** Cooldown period in ms */
    cooldown: number;
    /** Auto-resolve */
    autoResolve: boolean;
    /** Auto-resolve timeout */
    autoResolveTimeout?: number;
}
/**
 * Alert severity levels
 */
export declare enum AlertSeverityLevel {
    DEBUG = "debug",
    INFO = "info",
    WARNING = "warning",
    ERROR = "error",
    CRITICAL = "critical",
    EMERGENCY = "emergency"
}
/**
 * Alert condition
 */
export interface AlertCondition {
    /** Condition type */
    type: ConditionType;
    /** Metric name */
    metric: string;
    /** Threshold value */
    threshold: number;
    /** Operator */
    operator: ThresholdOperator;
    /** Window size in ms */
    windowSize?: number;
    /** Minimum occurrences */
    minOccurrences?: number;
}
/**
 * Condition types
 */
export declare enum ConditionType {
    THRESHOLD = "threshold",
    RATE_OF_CHANGE = "rate-of-change",
    ANOMALY = "anomaly",
    ABSENCE = "absence",
    PATTERN = "pattern",
    COMPOSITE = "composite"
}
/**
 * Alert channel
 */
export interface AlertChannel {
    /** Channel type */
    type: ChannelType;
    /** Channel configuration */
    config: ChannelConfig;
    /** Filter by severity */
    severityFilter?: AlertSeverityLevel[];
    /** Rate limit */
    rateLimit?: RateLimit;
}
/**
 * Channel types
 */
export declare enum ChannelType {
    EMAIL = "email",
    SMS = "sms",
    SLACK = "slack",
    WEBHOOK = "webhook",
    PAGERDUTY = "pagerduty",
    CONSOLE = "console",
    FILE = "file"
}
/**
 * Channel configuration
 */
export interface ChannelConfig {
    /** Channel-specific settings */
    settings: Record<string, any>;
    /** Message template */
    template?: string;
    /** Include context */
    includeContext: boolean;
    /** Include metrics */
    includeMetrics: boolean;
}
/**
 * Rate limit
 */
export interface RateLimit {
    /** Maximum messages */
    maxMessages: number;
    /** Time window in ms */
    window: number;
    /** Burst capacity */
    burstCapacity?: number;
}
/**
 * Dashboard configuration
 */
export interface DashboardConfig {
    /** Dashboard name */
    name: string;
    /** Refresh interval */
    refreshInterval: number;
    /** Dashboard panels */
    panels: DashboardPanel[];
    /** Dashboard layout */
    layout: DashboardLayout;
    /** Time range */
    timeRange: TimeRange;
}
/**
 * Dashboard panel
 */
export interface DashboardPanel {
    /** Panel ID */
    id: string;
    /** Panel title */
    title: string;
    /** Panel type */
    type: PanelType;
    /** Data source */
    dataSource: DataSource;
    /** Visualization options */
    visualization: VisualizationOptions;
    /** Panel position */
    position: PanelPosition;
}
/**
 * Panel types
 */
export declare enum PanelType {
    GRAPH = "graph",
    STAT = "stat",
    TABLE = "table",
    HEATMAP = "heatmap",
    GAUGE = "gauge",
    LOG = "log",
    TEXT = "text",
    ALERT_LIST = "alert-list"
}
/**
 * Data source
 */
export interface DataSource {
    /** Source type */
    type: 'metric' | 'log' | 'trace' | 'custom';
    /** Query */
    query: string;
    /** Aggregation */
    aggregation?: AggregationFunction;
    /** Group by */
    groupBy?: string[];
    /** Filters */
    filters?: DataFilter[];
}
/**
 * Data filter
 */
export interface DataFilter {
    /** Field name */
    field: string;
    /** Operator */
    operator: string;
    /** Filter value */
    value: any;
}
/**
 * Visualization options
 */
export interface VisualizationOptions {
    /** Chart type */
    chartType?: string;
    /** Y-axis configuration */
    yAxis?: AxisConfig;
    /** X-axis configuration */
    xAxis?: AxisConfig;
    /** Legend configuration */
    legend?: LegendConfig;
    /** Color scheme */
    colorScheme?: string;
    /** Custom options */
    customOptions?: Record<string, any>;
}
/**
 * Axis configuration
 */
export interface AxisConfig {
    /** Axis label */
    label: string;
    /** Axis unit */
    unit?: string;
    /** Minimum value */
    min?: number;
    /** Maximum value */
    max?: number;
    /** Scale type */
    scale?: 'linear' | 'log' | 'time';
}
/**
 * Legend configuration
 */
export interface LegendConfig {
    /** Show legend */
    show: boolean;
    /** Legend position */
    position: 'top' | 'bottom' | 'left' | 'right';
    /** Show values */
    showValues: boolean;
}
/**
 * Panel position
 */
export interface PanelPosition {
    /** X position */
    x: number;
    /** Y position */
    y: number;
    /** Width */
    width: number;
    /** Height */
    height: number;
}
/**
 * Dashboard layout
 */
export interface DashboardLayout {
    /** Layout type */
    type: 'grid' | 'flex' | 'absolute';
    /** Number of columns */
    columns?: number;
    /** Row height */
    rowHeight?: number;
    /** Layout margin */
    margin?: number;
}
/**
 * Time range
 */
export interface TimeRange {
    /** Range type */
    type: 'relative' | 'absolute';
    /** Relative range */
    relative?: RelativeTimeRange;
    /** Absolute range */
    absolute?: AbsoluteTimeRange;
}
/**
 * Relative time range
 */
export interface RelativeTimeRange {
    /** Time value */
    value: number;
    /** Time unit */
    unit: TimeUnit;
}
/**
 * Time units
 */
export declare enum TimeUnit {
    SECOND = "second",
    MINUTE = "minute",
    HOUR = "hour",
    DAY = "day",
    WEEK = "week",
    MONTH = "month",
    YEAR = "year"
}
/**
 * Absolute time range
 */
export interface AbsoluteTimeRange {
    /** Start time */
    start: number;
    /** End time */
    end: number;
}
/**
 * Monitoring snapshot
 */
export interface MonitoringSnapshot {
    /** Snapshot timestamp */
    timestamp: number;
    /** System metrics */
    systemMetrics: SystemMetrics;
    /** Task metrics */
    taskMetrics: TaskMetrics;
    /** Agent metrics */
    agentMetrics: AgentMetrics;
    /** Resource metrics */
    resourceMetrics: ResourceMetrics;
    /** Performance metrics */
    performanceMetrics: PerformanceMetricsData;
    /** Active alerts */
    activeAlerts: ActiveAlert[];
}
/**
 * System metrics
 */
export interface SystemMetrics {
    /** System uptime */
    uptime: number;
    /** CPU usage percentage */
    cpuUsage: number;
    /** Memory usage */
    memoryUsage: MemoryUsage;
    /** Disk usage */
    diskUsage: DiskUsage;
    /** Network usage */
    networkUsage: NetworkUsage;
    /** Process count */
    processCount: number;
    /** Thread count */
    threadCount: number;
}
/**
 * Memory usage
 */
export interface MemoryUsage {
    /** Used memory in MB */
    used: number;
    /** Free memory in MB */
    free: number;
    /** Total memory in MB */
    total: number;
    /** Usage percentage */
    percentage: number;
}
/**
 * Disk usage
 */
export interface DiskUsage {
    /** Used disk in GB */
    used: number;
    /** Free disk in GB */
    free: number;
    /** Total disk in GB */
    total: number;
    /** Usage percentage */
    percentage: number;
    /** IO operations */
    ioOps: number;
}
/**
 * Network usage
 */
export interface NetworkUsage {
    /** Bytes received */
    bytesReceived: number;
    /** Bytes sent */
    bytesSent: number;
    /** Packets received */
    packetsReceived: number;
    /** Packets sent */
    packetsSent: number;
    /** Error count */
    errors: number;
    /** Dropped packets */
    dropped: number;
}
/**
 * Task metrics
 */
export interface TaskMetrics {
    /** Total tasks */
    total: number;
    /** Active tasks */
    active: number;
    /** Pending tasks */
    pending: number;
    /** Completed tasks */
    completed: number;
    /** Failed tasks */
    failed: number;
    /** Task distribution by status */
    statusDistribution: Map<TaskStatus, number>;
    /** Average execution time */
    avgExecutionTime: number;
    /** Task throughput */
    throughput: number;
    /** Success rate */
    successRate: number;
}
/**
 * Agent metrics
 */
export interface AgentMetrics {
    /** Total agents */
    total: number;
    /** Active agents */
    active: number;
    /** Idle agents */
    idle: number;
    /** Busy agents */
    busy: number;
    /** Failed agents */
    failed: number;
    /** Agent utilization */
    utilization: Map<string, number>;
    /** Agent performance */
    performance: Map<string, AgentPerformanceMetrics>;
}
/**
 * Agent performance metrics
 */
export interface AgentPerformanceMetrics {
    /** Tasks handled */
    tasksHandled: number;
    /** Success rate */
    successRate: number;
    /** Average response time */
    avgResponseTime: number;
    /** Error rate */
    errorRate: number;
    /** Resource usage */
    resourceUsage: ResourceUsage;
}
/**
 * Resource usage
 */
export interface ResourceUsage {
    /** CPU percentage */
    cpu: number;
    /** Memory in MB */
    memory: number;
    /** Network in Mbps */
    network?: number;
}
/**
 * Resource metrics
 */
export interface ResourceMetrics {
    /** Overall utilization */
    overallUtilization: number;
    /** Per-resource utilization */
    resourceUtilization: Map<string, number>;
    /** Resource availability */
    availability: Map<string, number>;
    /** Resource allocation rate */
    allocationRate: number;
    /** Resource release rate */
    releaseRate: number;
    /** Resource contention */
    contention: number;
}
/**
 * Performance metrics
 */
export interface PerformanceMetricsData {
    /** Request latency */
    latency: LatencyMetrics;
    /** Throughput metrics */
    throughput: ThroughputMetrics;
    /** Error metrics */
    errors: ErrorMetrics;
    /** SLA compliance */
    slaCompliance: SLACompliance;
}
/**
 * Latency metrics
 */
export interface LatencyMetrics {
    /** Minimum latency */
    min: number;
    /** Maximum latency */
    max: number;
    /** Average latency */
    avg: number;
    /** Median latency */
    median: number;
    /** 95th percentile */
    p95: number;
    /** 99th percentile */
    p99: number;
    /** Latency histogram */
    histogram: number[];
}
/**
 * Throughput metrics
 */
export interface ThroughputMetrics {
    /** Current throughput */
    current: number;
    /** Average throughput */
    average: number;
    /** Peak throughput */
    peak: number;
    /** Minimum throughput */
    minimum: number;
    /** Throughput trend */
    trend: 'increasing' | 'decreasing' | 'stable';
}
/**
 * Error metrics
 */
export interface ErrorMetrics {
    /** Total errors */
    total: number;
    /** Error rate */
    rate: number;
    /** Error types */
    types: Map<string, number>;
    /** Error trends */
    trends: ErrorTrend[];
    /** Most frequent errors */
    topErrors: ErrorInfo[];
}
/**
 * Error trend
 */
export interface ErrorTrend {
    /** Time window */
    window: TimeRange;
    /** Error count */
    count: number;
    /** Error rate */
    rate: number;
    /** Trend direction */
    direction: 'up' | 'down' | 'stable';
}
/**
 * Error information
 */
export interface ErrorInfo {
    /** Error type */
    type: string;
    /** Error message */
    message: string;
    /** Occurrence count */
    count: number;
    /** Last occurrence */
    lastOccurrence: number;
    /** Affected components */
    affectedComponents: string[];
}
/**
 * SLA compliance
 */
export interface SLACompliance {
    /** Overall compliance percentage */
    overall: number;
    /** Per-SLA compliance */
    perSLA: Map<string, SLAStatus>;
    /** Violations */
    violations: SLAViolation[];
    /** At risk SLAs */
    atRisk: string[];
}
/**
 * SLA status
 */
export interface SLAStatus {
    /** SLA name */
    name: string;
    /** Target value */
    target: number;
    /** Current value */
    current: number;
    /** Compliance status */
    compliant: boolean;
    /** Compliance percentage */
    compliance: number;
}
/**
 * SLA violation
 */
export interface SLAViolation {
    /** SLA name */
    sla: string;
    /** Violation timestamp */
    timestamp: number;
    /** Duration of violation */
    duration: number;
    /** Severity */
    severity: AlertSeverityLevel;
    /** Impact */
    impact: string;
}
/**
 * Active alert
 */
export interface ActiveAlert {
    /** Alert ID */
    id: string;
    /** Alert name */
    name: string;
    /** Alert severity */
    severity: AlertSeverityLevel;
    /** Alert state */
    state: AlertState;
    /** Triggered at */
    triggeredAt: number;
    /** Last updated */
    lastUpdated: number;
    /** Alert details */
    details: AlertDetails;
    /** Acknowledgement */
    acknowledgement?: AlertAcknowledgement;
}
/**
 * Alert states
 */
export declare enum AlertState {
    TRIGGERED = "triggered",
    ACKNOWLEDGED = "acknowledged",
    ESCALATED = "escalated",
    RESOLVED = "resolved",
    SUPPRESSED = "suppressed"
}
/**
 * Alert details
 */
export interface AlertDetails {
    /** Metric name */
    metric: string;
    /** Current value */
    currentValue: number;
    /** Threshold value */
    threshold: number;
    /** Condition that triggered */
    condition: string;
    /** Affected resources */
    affectedResources: string[];
    /** Additional context */
    context?: Record<string, any>;
}
/**
 * Alert acknowledgement
 */
export interface AlertAcknowledgement {
    /** Acknowledged by */
    acknowledgedBy: string;
    /** Acknowledged at */
    acknowledgedAt: number;
    /** Acknowledgement note */
    note?: string;
    /** Expected resolution time */
    expectedResolution?: number;
}
/**
 * Anomaly detection
 */
export interface AnomalyDetection {
    /** Detection algorithm */
    algorithm: AnomalyAlgorithm;
    /** Sensitivity level */
    sensitivity: number;
    /** Training window */
    trainingWindow: number;
    /** Detected anomalies */
    anomalies: Anomaly[];
    /** Model accuracy */
    accuracy: number;
}
/**
 * Anomaly algorithms
 */
export declare enum AnomalyAlgorithm {
    ISOLATION_FOREST = "isolation-forest",
    LOCAL_OUTLIER_FACTOR = "lof",
    ONE_CLASS_SVM = "one-class-svm",
    AUTOENCODER = "autoencoder",
    STATISTICAL = "statistical",
    PROPHET = "prophet"
}
/**
 * Anomaly
 */
export interface Anomaly {
    /** Anomaly ID */
    id: string;
    /** Detection timestamp */
    timestamp: number;
    /** Metric affected */
    metric: string;
    /** Anomaly score */
    score: number;
    /** Expected value */
    expectedValue: number;
    /** Actual value */
    actualValue: number;
    /** Anomaly type */
    type: AnomalyType;
    /** Severity */
    severity: AlertSeverityLevel;
}
/**
 * Anomaly types
 */
export declare enum AnomalyType {
    SPIKE = "spike",
    DROP = "drop",
    TREND_CHANGE = "trend-change",
    PATTERN_CHANGE = "pattern-change",
    SEASONALITY_VIOLATION = "seasonality-violation",
    LEVEL_SHIFT = "level-shift"
}
/**
 * Health check
 */
export interface HealthCheck {
    /** Check name */
    name: string;
    /** Check type */
    type: HealthCheckType;
    /** Check status */
    status: HealthStatus;
    /** Last check time */
    lastCheck: number;
    /** Response time */
    responseTime: number;
    /** Check details */
    details?: Record<string, any>;
}
/**
 * Health check types
 */
export declare enum HealthCheckType {
    LIVENESS = "liveness",
    READINESS = "readiness",
    STARTUP = "startup",
    DEPENDENCY = "dependency"
}
/**
 * Health status
 */
export declare enum HealthStatus {
    HEALTHY = "healthy",
    DEGRADED = "degraded",
    UNHEALTHY = "unhealthy",
    UNKNOWN = "unknown"
}
/**
 * Trace information
 */
export interface TraceInfo {
    /** Trace ID */
    traceId: string;
    /** Span ID */
    spanId: string;
    /** Parent span ID */
    parentSpanId?: string;
    /** Operation name */
    operation: string;
    /** Start time */
    startTime: number;
    /** End time */
    endTime?: number;
    /** Duration */
    duration?: number;
    /** Tags */
    tags: Map<string, any>;
    /** Logs */
    logs: TraceLog[];
}
/**
 * Trace log
 */
export interface TraceLog {
    /** Log timestamp */
    timestamp: number;
    /** Log level */
    level: string;
    /** Log message */
    message: string;
    /** Log fields */
    fields?: Record<string, any>;
}
//# sourceMappingURL=monitoring.d.ts.map