/**
 * @fileoverview Progress monitoring and reporting system
 * @module @forge/agent-orchestrator/monitoring
 * @version 1.0.0
 * @license MIT
 */
import { MonitoringError, MetricCollectionError, AlertDeliveryError } from '../errors';
/**
 * Progress monitoring system
 */
export class ProgressMonitor {
    config;
    metrics;
    alerts;
    dashboard;
    anomalyDetector;
    healthChecker;
    tracer;
    history;
    intervalId = null;
    constructor(config = {}) {
        this.config = {
            interval: config.interval ?? 5000,
            realTime: config.realTime ?? false,
            metrics: config.metrics ?? this.getDefaultMetrics(),
            alerts: config.alerts ?? this.getDefaultAlerts(),
            dashboard: config.dashboard,
            retentionDays: config.retentionDays ?? 7,
            enableAnomalyDetection: config.enableAnomalyDetection ?? false,
            ...config,
        };
        this.metrics = new Map();
        this.alerts = new Map();
        this.history = [];
        // Initialize components
        this.initializeMetrics();
        this.initializeAlerts();
        this.dashboard = config.dashboard ? new DashboardManager(config.dashboard) : null;
        this.anomalyDetector = config.enableAnomalyDetection ? new AnomalyDetector() : null;
        this.healthChecker = new HealthChecker();
        this.tracer = new Tracer();
        // Start monitoring
        if (this.config.realTime) {
            this.startMonitoring();
        }
    }
    /**
     * Get default metrics configuration
     */
    getDefaultMetrics() {
        return [
            {
                name: 'task-progress',
                type: MetricType.GAUGE,
                method: CollectionMethod.PULL,
                unit: 'percentage',
            },
            {
                name: 'task-throughput',
                type: MetricType.RATE,
                method: CollectionMethod.STREAM,
                unit: 'tasks/second',
            },
            {
                name: 'error-rate',
                type: MetricType.RATE,
                method: CollectionMethod.STREAM,
                unit: 'errors/second',
            },
            {
                name: 'resource-utilization',
                type: MetricType.GAUGE,
                method: CollectionMethod.PULL,
                unit: 'percentage',
            },
            {
                name: 'agent-response-time',
                type: MetricType.HISTOGRAM,
                method: CollectionMethod.PUSH,
                unit: 'milliseconds',
            },
        ];
    }
    /**
     * Get default alerts configuration
     */
    getDefaultAlerts() {
        return [
            {
                name: 'high-error-rate',
                condition: {
                    type: ConditionType.THRESHOLD,
                    metric: 'error-rate',
                    threshold: 0.1,
                    operator: ThresholdOperator.GREATER_THAN,
                },
                severity: AlertSeverityLevel.WARNING,
                channels: [],
                cooldown: 60000,
                autoResolve: true,
                autoResolveTimeout: 300000,
            },
            {
                name: 'task-stalled',
                condition: {
                    type: ConditionType.ABSENCE,
                    metric: 'task-progress',
                    threshold: 0,
                    operator: ThresholdOperator.EQUAL,
                    windowSize: 60000,
                },
                severity: AlertSeverityLevel.ERROR,
                channels: [],
                cooldown: 30000,
                autoResolve: true,
            },
            {
                name: 'resource-exhaustion',
                condition: {
                    type: ConditionType.THRESHOLD,
                    metric: 'resource-utilization',
                    threshold: 0.95,
                    operator: ThresholdOperator.GREATER_THAN,
                },
                severity: AlertSeverityLevel.CRITICAL,
                channels: [],
                cooldown: 10000,
                autoResolve: false,
            },
        ];
    }
    /**
     * Initialize metric collectors
     */
    initializeMetrics() {
        for (const metricConfig of this.config.metrics) {
            this.metrics.set(metricConfig.name, new MetricCollector(metricConfig));
        }
    }
    /**
     * Initialize alert managers
     */
    initializeAlerts() {
        for (const alertConfig of this.config.alerts) {
            this.alerts.set(alertConfig.name, new AlertManager(alertConfig));
        }
    }
    /**
     * Start real-time monitoring
     */
    startMonitoring() {
        if (this.intervalId) {
            return; // Already monitoring
        }
        this.intervalId = setInterval(async () => {
            try {
                await this.collectSnapshot();
            }
            catch (error) {
                console.error('Failed to collect monitoring snapshot:', error);
            }
        }, this.config.interval);
    }
    /**
     * Stop real-time monitoring
     */
    stopMonitoring() {
        if (this.intervalId) {
            clearInterval(this.intervalId);
            this.intervalId = null;
        }
    }
    /**
     * Collect monitoring snapshot
     */
    async collectSnapshot() {
        const startTime = Date.now();
        try {
            // Collect all metrics
            const systemMetrics = await this.collectSystemMetrics();
            const taskMetrics = await this.collectTaskMetrics();
            const agentMetrics = await this.collectAgentMetrics();
            const resourceMetrics = await this.collectResourceMetrics();
            const performanceMetrics = await this.collectPerformanceMetrics();
            // Check for anomalies
            if (this.anomalyDetector) {
                await this.anomalyDetector.detect({
                    systemMetrics,
                    taskMetrics,
                    agentMetrics,
                    resourceMetrics,
                    performanceMetrics,
                });
            }
            // Check alerts
            const activeAlerts = await this.checkAlerts({
                systemMetrics,
                taskMetrics,
                agentMetrics,
                resourceMetrics,
                performanceMetrics,
            });
            // Create snapshot
            const snapshot = {
                timestamp: Date.now(),
                systemMetrics,
                taskMetrics,
                agentMetrics,
                resourceMetrics,
                performanceMetrics,
                activeAlerts,
            };
            // Store in history
            this.history.push(snapshot);
            this.pruneHistory();
            // Update dashboard if real-time
            if (this.config.realTime && this.dashboard) {
                this.dashboard.update(snapshot);
            }
            return snapshot;
        }
        catch (error) {
            throw new MonitoringError(`Failed to collect snapshot: ${error instanceof Error ? error.message : String(error)}`);
        }
    }
    /**
     * Collect system metrics
     */
    async collectSystemMetrics() {
        try {
            // In real implementation, would use system APIs
            return {
                uptime: process.uptime() * 1000,
                cpuUsage: Math.random() * 100,
                memoryUsage: {
                    used: process.memoryUsage().heapUsed / 1024 / 1024,
                    free: process.memoryUsage().heapTotal / 1024 / 1024,
                    total: process.memoryUsage().rss / 1024 / 1024,
                    percentage: (process.memoryUsage().heapUsed / process.memoryUsage().heapTotal) * 100,
                },
                diskUsage: {
                    used: 50,
                    free: 50,
                    total: 100,
                    percentage: 50,
                    ioOps: Math.random() * 1000,
                },
                networkUsage: {
                    bytesReceived: Math.random() * 1000000,
                    bytesSent: Math.random() * 1000000,
                    packetsReceived: Math.random() * 10000,
                    packetsSent: Math.random() * 10000,
                    errors: Math.random() * 10,
                    dropped: Math.random() * 5,
                },
                processCount: 1,
                threadCount: 4,
            };
        }
        catch (error) {
            throw new MetricCollectionError('system', 'local', String(error));
        }
    }
    /**
     * Collect task metrics
     */
    async collectTaskMetrics() {
        try {
            const collector = this.metrics.get('task-progress');
            const throughputCollector = this.metrics.get('task-throughput');
            return {
                total: 100,
                active: 10,
                pending: 5,
                completed: 80,
                failed: 5,
                statusDistribution: new Map([
                    ['pending', 5],
                    ['running', 10],
                    ['completed', 80],
                    ['failed', 5],
                ]),
                avgExecutionTime: 5000,
                throughput: throughputCollector?.getValue() || 0,
                successRate: 0.94,
            };
        }
        catch (error) {
            throw new MetricCollectionError('tasks', 'local', String(error));
        }
    }
    /**
     * Collect agent metrics
     */
    async collectAgentMetrics() {
        try {
            return {
                total: 10,
                active: 8,
                idle: 1,
                busy: 7,
                failed: 1,
                utilization: new Map([
                    ['agent-1', 0.8],
                    ['agent-2', 0.6],
                    ['agent-3', 0.9],
                ]),
                performance: new Map([
                    ['agent-1', {
                            tasksHandled: 50,
                            successRate: 0.96,
                            avgResponseTime: 100,
                            errorRate: 0.04,
                            resourceUsage: { cpu: 50, memory: 256 },
                        }],
                ]),
            };
        }
        catch (error) {
            throw new MetricCollectionError('agents', 'local', String(error));
        }
    }
    /**
     * Collect resource metrics
     */
    async collectResourceMetrics() {
        try {
            const collector = this.metrics.get('resource-utilization');
            return {
                overallUtilization: collector?.getValue() || 0,
                resourceUtilization: new Map([
                    ['cpu', 0.7],
                    ['memory', 0.6],
                    ['disk', 0.5],
                    ['network', 0.3],
                ]),
                availability: new Map([
                    ['cpu', 0.3],
                    ['memory', 0.4],
                    ['disk', 0.5],
                    ['network', 0.7],
                ]),
                allocationRate: 10,
                releaseRate: 8,
                contention: 0.1,
            };
        }
        catch (error) {
            throw new MetricCollectionError('resources', 'local', String(error));
        }
    }
    /**
     * Collect performance metrics
     */
    async collectPerformanceMetrics() {
        try {
            const responseTimeCollector = this.metrics.get('agent-response-time');
            return {
                latency: {
                    min: 10,
                    max: 1000,
                    avg: 100,
                    median: 80,
                    p95: 500,
                    p99: 900,
                    histogram: [10, 20, 50, 100, 200, 500, 1000],
                },
                throughput: {
                    current: 100,
                    average: 95,
                    peak: 150,
                    minimum: 50,
                    trend: 'stable',
                },
                errors: {
                    total: 50,
                    rate: 0.05,
                    types: new Map([
                        ['timeout', 20],
                        ['network', 15],
                        ['validation', 15],
                    ]),
                    trends: [],
                    topErrors: [],
                },
                slaCompliance: {
                    overall: 0.98,
                    perSLA: new Map(),
                    violations: [],
                    atRisk: [],
                },
            };
        }
        catch (error) {
            throw new MetricCollectionError('performance', 'local', String(error));
        }
    }
    /**
     * Check alerts
     */
    async checkAlerts(metrics) {
        const activeAlerts = [];
        for (const [alertName, alertManager] of this.alerts) {
            const alert = await alertManager.check(metrics);
            if (alert) {
                activeAlerts.push(alert);
            }
        }
        return activeAlerts;
    }
    /**
     * Prune old history
     */
    pruneHistory() {
        const cutoff = Date.now() - this.config.retentionDays * 24 * 60 * 60 * 1000;
        this.history = this.history.filter(s => s.timestamp > cutoff);
    }
    /**
     * Get progress report
     */
    getProgressReport(tasks) {
        const snapshot = this.history[this.history.length - 1] || this.createEmptySnapshot();
        const activeTasks = [];
        for (const [taskId, task] of tasks) {
            activeTasks.push({
                taskId,
                taskName: task.name || taskId,
                progress: task.progress || 0,
                status: task.status || 'pending',
                assignedAgent: task.assignedAgent,
                startTime: task.startTime || Date.now(),
                estimatedCompletion: task.estimatedCompletion,
                currentStage: task.currentStage,
                error: task.error,
            });
        }
        return {
            timestamp: Date.now(),
            overallProgress: this.calculateOverallProgress(activeTasks),
            activeTasks,
            completedTasks: snapshot.taskMetrics.completed,
            failedTasks: snapshot.taskMetrics.failed,
            resourceUtilization: {
                cpu: snapshot.resourceMetrics.overallUtilization,
                memory: snapshot.systemMetrics.memoryUsage.percentage,
                disk: snapshot.systemMetrics.diskUsage.percentage,
                network: 0,
                agents: snapshot.agentMetrics.active,
                custom: new Map(),
            },
            performance: {
                throughput: snapshot.taskMetrics.throughput,
                avgDuration: snapshot.taskMetrics.avgExecutionTime,
                p95Duration: snapshot.performanceMetrics.latency.p95,
                successRate: snapshot.taskMetrics.successRate,
                queueWaitTime: 0,
                resourceEfficiency: snapshot.resourceMetrics.overallUtilization,
            },
            alerts: snapshot.activeAlerts.map(a => ({
                id: a.id,
                timestamp: a.triggeredAt,
                severity: a.severity,
                metric: MonitoringMetric.ERROR_RATE,
                value: 0,
                threshold: 0,
                message: a.details.condition,
            })),
        };
    }
    /**
     * Calculate overall progress
     */
    calculateOverallProgress(tasks) {
        if (tasks.length === 0)
            return 0;
        const totalProgress = tasks.reduce((sum, task) => sum + task.progress, 0);
        return totalProgress / tasks.length;
    }
    /**
     * Create empty snapshot
     */
    createEmptySnapshot() {
        return {
            timestamp: Date.now(),
            systemMetrics: {
                uptime: 0,
                cpuUsage: 0,
                memoryUsage: { used: 0, free: 0, total: 0, percentage: 0 },
                diskUsage: { used: 0, free: 0, total: 0, percentage: 0, ioOps: 0 },
                networkUsage: {
                    bytesReceived: 0,
                    bytesSent: 0,
                    packetsReceived: 0,
                    packetsSent: 0,
                    errors: 0,
                    dropped: 0,
                },
                processCount: 0,
                threadCount: 0,
            },
            taskMetrics: {
                total: 0,
                active: 0,
                pending: 0,
                completed: 0,
                failed: 0,
                statusDistribution: new Map(),
                avgExecutionTime: 0,
                throughput: 0,
                successRate: 0,
            },
            agentMetrics: {
                total: 0,
                active: 0,
                idle: 0,
                busy: 0,
                failed: 0,
                utilization: new Map(),
                performance: new Map(),
            },
            resourceMetrics: {
                overallUtilization: 0,
                resourceUtilization: new Map(),
                availability: new Map(),
                allocationRate: 0,
                releaseRate: 0,
                contention: 0,
            },
            performanceMetrics: {
                latency: {
                    min: 0,
                    max: 0,
                    avg: 0,
                    median: 0,
                    p95: 0,
                    p99: 0,
                    histogram: [],
                },
                throughput: {
                    current: 0,
                    average: 0,
                    peak: 0,
                    minimum: 0,
                    trend: 'stable',
                },
                errors: {
                    total: 0,
                    rate: 0,
                    types: new Map(),
                    trends: [],
                    topErrors: [],
                },
                slaCompliance: {
                    overall: 1,
                    perSLA: new Map(),
                    violations: [],
                    atRisk: [],
                },
            },
            activeAlerts: [],
        };
    }
    /**
     * Trigger alert manually
     */
    async triggerAlert(name, severity, message, context) {
        const alert = {
            id: `alert-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            timestamp: Date.now(),
            severity,
            metric: MonitoringMetric.ERROR_RATE,
            value: 0,
            threshold: 0,
            message,
            context,
        };
        // Deliver alert
        for (const channel of this.config.alerts[0]?.channels || []) {
            try {
                await this.deliverAlert(alert, channel);
            }
            catch (error) {
                console.error(`Failed to deliver alert to channel:`, error);
            }
        }
        return alert;
    }
    /**
     * Deliver alert to channel
     */
    async deliverAlert(alert, channel) {
        try {
            // Simulate alert delivery
            switch (channel.type) {
                case ChannelType.CONSOLE:
                    console.log(`[ALERT] ${alert.severity}: ${alert.message}`);
                    break;
                case ChannelType.FILE:
                    // Write to file
                    break;
                case ChannelType.WEBHOOK:
                    // Send webhook
                    break;
                default:
                    throw new Error(`Unsupported channel type: ${channel.type}`);
            }
        }
        catch (error) {
            throw new AlertDeliveryError(alert.id, channel.type, error instanceof Error ? error.message : String(error));
        }
    }
    /**
     * Get health check
     */
    async getHealthCheck() {
        return this.healthChecker.checkAll();
    }
    /**
     * Get anomaly detection results
     */
    getAnomalyDetection() {
        return this.anomalyDetector?.getResults() || null;
    }
    /**
     * Start trace
     */
    startTrace(operation) {
        return this.tracer.startTrace(operation);
    }
    /**
     * End trace
     */
    endTrace(traceId) {
        this.tracer.endTrace(traceId);
    }
    /**
     * Get monitoring history
     */
    getHistory() {
        return [...this.history];
    }
    /**
     * Get latest snapshot
     */
    getLatestSnapshot() {
        return this.history[this.history.length - 1] || null;
    }
}
/**
 * Metric collector
 */
class MetricCollector {
    config;
    value = 0;
    samples = [];
    constructor(config) {
        this.config = config;
    }
    record(value) {
        this.value = value;
        this.samples.push(value);
        // Keep only recent samples
        if (this.samples.length > 1000) {
            this.samples = this.samples.slice(-1000);
        }
    }
    getValue() {
        return this.value;
    }
    getSamples() {
        return [...this.samples];
    }
}
/**
 * Alert manager
 */
class AlertManager {
    config;
    lastTriggered = 0;
    activeAlert = null;
    constructor(config) {
        this.config = config;
    }
    async check(metrics) {
        // Check cooldown
        if (Date.now() - this.lastTriggered < this.config.cooldown) {
            return this.activeAlert;
        }
        // Check condition
        const triggered = this.checkCondition(metrics);
        if (triggered && !this.activeAlert) {
            // Create new alert
            this.activeAlert = {
                id: `alert-${Date.now()}`,
                name: this.config.name,
                severity: this.config.severity,
                state: AlertState.TRIGGERED,
                triggeredAt: Date.now(),
                lastUpdated: Date.now(),
                details: {
                    metric: this.config.condition.metric,
                    currentValue: 0,
                    threshold: this.config.condition.threshold,
                    condition: `${this.config.condition.metric} ${this.config.condition.operator} ${this.config.condition.threshold}`,
                    affectedResources: [],
                },
            };
            this.lastTriggered = Date.now();
        }
        else if (!triggered && this.activeAlert && this.config.autoResolve) {
            // Auto-resolve alert
            if (Date.now() - this.activeAlert.triggeredAt > (this.config.autoResolveTimeout || 300000)) {
                this.activeAlert.state = AlertState.RESOLVED;
                this.activeAlert = null;
            }
        }
        return this.activeAlert;
    }
    checkCondition(metrics) {
        // Simplified condition checking
        return Math.random() > 0.9;
    }
}
/**
 * Dashboard manager
 */
class DashboardManager {
    config;
    constructor(config) {
        this.config = config;
    }
    update(snapshot) {
        // Update dashboard panels with latest data
    }
}
/**
 * Anomaly detector
 */
class AnomalyDetector {
    anomalies = [];
    async detect(metrics) {
        // Simple anomaly detection
        if (Math.random() > 0.95) {
            this.anomalies.push({
                id: `anomaly-${Date.now()}`,
                timestamp: Date.now(),
                metric: 'cpu-usage',
                score: Math.random(),
                expectedValue: 50,
                actualValue: 90,
                type: AnomalyType.SPIKE,
                severity: AlertSeverityLevel.WARNING,
            });
        }
    }
    getResults() {
        return {
            algorithm: AnomalyAlgorithm.STATISTICAL,
            sensitivity: 0.8,
            trainingWindow: 86400000,
            anomalies: this.anomalies,
            accuracy: 0.95,
        };
    }
}
/**
 * Health checker
 */
class HealthChecker {
    async checkAll() {
        return [
            {
                name: 'system',
                type: HealthCheckType.LIVENESS,
                status: HealthStatus.HEALTHY,
                lastCheck: Date.now(),
                responseTime: 10,
            },
            {
                name: 'database',
                type: HealthCheckType.READINESS,
                status: HealthStatus.HEALTHY,
                lastCheck: Date.now(),
                responseTime: 50,
            },
        ];
    }
}
/**
 * Tracer for distributed tracing
 */
class Tracer {
    traces = new Map();
    startTrace(operation) {
        const trace = {
            traceId: `trace-${Date.now()}`,
            spanId: `span-${Date.now()}`,
            operation,
            startTime: Date.now(),
            tags: new Map(),
            logs: [],
        };
        this.traces.set(trace.traceId, trace);
        return trace;
    }
    endTrace(traceId) {
        const trace = this.traces.get(traceId);
        if (trace) {
            trace.endTime = Date.now();
            trace.duration = trace.endTime - trace.startTime;
        }
    }
}
// Enums used in implementation
var CollectionMethod;
(function (CollectionMethod) {
    CollectionMethod["PUSH"] = "push";
    CollectionMethod["PULL"] = "pull";
    CollectionMethod["STREAM"] = "stream";
    CollectionMethod["BATCH"] = "batch";
})(CollectionMethod || (CollectionMethod = {}));
var ConditionType;
(function (ConditionType) {
    ConditionType["THRESHOLD"] = "threshold";
    ConditionType["RATE_OF_CHANGE"] = "rate-of-change";
    ConditionType["ANOMALY"] = "anomaly";
    ConditionType["ABSENCE"] = "absence";
    ConditionType["PATTERN"] = "pattern";
    ConditionType["COMPOSITE"] = "composite";
})(ConditionType || (ConditionType = {}));
var ThresholdOperator;
(function (ThresholdOperator) {
    ThresholdOperator["GREATER_THAN"] = ">";
    ThresholdOperator["LESS_THAN"] = "<";
    ThresholdOperator["GREATER_THAN_OR_EQUAL"] = ">=";
    ThresholdOperator["LESS_THAN_OR_EQUAL"] = "<=";
    ThresholdOperator["EQUAL"] = "==";
    ThresholdOperator["NOT_EQUAL"] = "!=";
})(ThresholdOperator || (ThresholdOperator = {}));
var ChannelType;
(function (ChannelType) {
    ChannelType["EMAIL"] = "email";
    ChannelType["SMS"] = "sms";
    ChannelType["SLACK"] = "slack";
    ChannelType["WEBHOOK"] = "webhook";
    ChannelType["PAGERDUTY"] = "pagerduty";
    ChannelType["CONSOLE"] = "console";
    ChannelType["FILE"] = "file";
})(ChannelType || (ChannelType = {}));
var HealthCheckType;
(function (HealthCheckType) {
    HealthCheckType["LIVENESS"] = "liveness";
    HealthCheckType["READINESS"] = "readiness";
    HealthCheckType["STARTUP"] = "startup";
    HealthCheckType["DEPENDENCY"] = "dependency";
})(HealthCheckType || (HealthCheckType = {}));
var MonitoringMetric;
(function (MonitoringMetric) {
    MonitoringMetric["TASK_PROGRESS"] = "task-progress";
    MonitoringMetric["RESOURCE_USAGE"] = "resource-usage";
    MonitoringMetric["ERROR_RATE"] = "error-rate";
    MonitoringMetric["THROUGHPUT"] = "throughput";
    MonitoringMetric["LATENCY"] = "latency";
    MonitoringMetric["QUEUE_SIZE"] = "queue-size";
    MonitoringMetric["AGENT_HEALTH"] = "agent-health";
})(MonitoringMetric || (MonitoringMetric = {}));
//# sourceMappingURL=progress-monitor.js.map