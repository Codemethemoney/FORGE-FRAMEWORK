"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PerformanceMonitor = exports.MetricType = void 0;
const events_1 = require("events");
const bmad_types_1 = require("../types/bmad.types");
const bmad_interfaces_1 = require("@forge/bmad-interfaces");
var bmad_interfaces_2 = require("@forge/bmad-interfaces");
Object.defineProperty(exports, "MetricType", { enumerable: true, get: function () { return bmad_interfaces_2.MetricType; } });
class PerformanceMonitor extends events_1.EventEmitter {
    static instance;
    metrics = new Map();
    thresholds = new Map();
    eventBus = null;
    maxMetricsPerName = 10000;
    aggregationInterval = 60000;
    aggregationTimer = null;
    startTime;
    defaultThresholds = [
        { metric: 'task_creation_ms', threshold: 10, comparison: 'gt', action: 'warn' },
        { metric: 'state_transition_ms', threshold: 5, comparison: 'gt', action: 'warn' },
        { metric: 'event_propagation_ms', threshold: 2, comparison: 'gt', action: 'warn' },
        { metric: 'memory_usage_mb', threshold: 50, comparison: 'gt', action: 'error' },
        { metric: 'recursion_depth', threshold: 10, comparison: 'gt', action: 'error' },
        { metric: 'circular_dependencies', threshold: 0, comparison: 'gt', action: 'error' }
    ];
    constructor() {
        super();
        this.startTime = Date.now();
        this.setupDefaultThresholds();
        this.startAggregation();
    }
    setEventBus(eventBus) {
        this.eventBus = eventBus;
    }
    static getInstance() {
        if (!PerformanceMonitor.instance) {
            PerformanceMonitor.instance = new PerformanceMonitor();
        }
        return PerformanceMonitor.instance;
    }
    recordMetric(name, value, type = bmad_interfaces_1.MetricType.GAUGE, tags) {
        const metric = {
            name,
            type,
            value,
            timestamp: Date.now(),
            tags
        };
        if (!this.metrics.has(name)) {
            this.metrics.set(name, []);
        }
        const metricArray = this.metrics.get(name);
        metricArray.push(metric);
        if (metricArray.length > this.maxMetricsPerName) {
            metricArray.shift();
        }
        this.checkThreshold(metric);
        this.emit('metric', metric);
    }
    startTimer(operationName, tags) {
        const startTime = performance.now();
        return () => {
            const duration = performance.now() - startTime;
            this.recordMetric(`${operationName}_ms`, duration, bmad_interfaces_1.MetricType.HISTOGRAM, tags);
        };
    }
    incrementCounter(name, value = 1, tags) {
        this.recordMetric(name, value, bmad_interfaces_1.MetricType.COUNTER, tags);
    }
    setGauge(name, value, tags) {
        this.recordMetric(name, value, bmad_interfaces_1.MetricType.GAUGE, tags);
    }
    getMetrics(name, since) {
        const metrics = this.metrics.get(name) || [];
        if (since) {
            return metrics.filter(m => m.timestamp >= since);
        }
        return [...metrics];
    }
    getMetricNames() {
        return Array.from(this.metrics.keys());
    }
    getAggregatedMetrics(name, windowMs = 60000) {
        const since = Date.now() - windowMs;
        const metrics = this.getMetrics(name, since);
        if (metrics.length === 0) {
            return null;
        }
        const values = metrics.map(m => m.value).sort((a, b) => a - b);
        const sum = values.reduce((a, b) => a + b, 0);
        const avg = sum / values.length;
        const squareDiffs = values.map(v => Math.pow(v - avg, 2));
        const avgSquareDiff = squareDiffs.reduce((a, b) => a + b, 0) / values.length;
        const stdDev = Math.sqrt(avgSquareDiff);
        const percentile = (p) => {
            const index = Math.ceil((p / 100) * values.length) - 1;
            return values[Math.max(0, index)];
        };
        return {
            metric: name,
            count: values.length,
            sum,
            min: values[0],
            max: values[values.length - 1],
            avg,
            p50: percentile(50),
            p95: percentile(95),
            p99: percentile(99),
            stdDev
        };
    }
    getSystemMetrics() {
        const memUsage = process.memoryUsage();
        const uptime = Date.now() - this.startTime;
        return {
            uptimeMs: uptime,
            memoryUsageMB: {
                rss: memUsage.rss / 1024 / 1024,
                heapTotal: memUsage.heapTotal / 1024 / 1024,
                heapUsed: memUsage.heapUsed / 1024 / 1024,
                external: memUsage.external / 1024 / 1024
            },
            cpuUsage: process.cpuUsage(),
            eventLoopLag: 0
        };
    }
    generateReport(windowMs = 300000) {
        const metricNames = this.getMetricNames();
        const aggregatedMetrics = [];
        const violations = [];
        metricNames.forEach(name => {
            const agg = this.getAggregatedMetrics(name, windowMs);
            if (agg) {
                aggregatedMetrics.push(agg);
                const threshold = this.thresholds.get(name);
                if (threshold && this.isThresholdViolated(agg.avg, threshold)) {
                    violations.push({
                        metric: name,
                        value: agg.avg,
                        threshold: threshold.threshold,
                        comparison: threshold.comparison,
                        severity: threshold.action === 'error' ? 'high' : 'medium'
                    });
                }
            }
        });
        return {
            timestamp: Date.now(),
            windowMs,
            systemMetrics: this.getSystemMetrics(),
            aggregatedMetrics,
            violations,
            summary: {
                totalMetrics: metricNames.length,
                totalDataPoints: Array.from(this.metrics.values()).reduce((sum, arr) => sum + arr.length, 0),
                violations: violations.length,
                health: violations.length === 0 ? 'healthy' :
                    violations.some(v => v.severity === 'high') ? 'critical' : 'warning'
            }
        };
    }
    clearMetrics(name) {
        if (name) {
            this.metrics.delete(name);
        }
        else {
            this.metrics.clear();
        }
    }
    setThreshold(threshold) {
        this.thresholds.set(threshold.metric, threshold);
    }
    removeThreshold(metric) {
        this.thresholds.delete(metric);
    }
    setupDefaultThresholds() {
        this.defaultThresholds.forEach(threshold => {
            this.setThreshold(threshold);
        });
    }
    checkThreshold(metric) {
        const threshold = this.thresholds.get(metric.name);
        if (!threshold) {
            return;
        }
        if (this.isThresholdViolated(metric.value, threshold)) {
            this.handleThresholdViolation(metric, threshold);
        }
    }
    isThresholdViolated(value, threshold) {
        switch (threshold.comparison) {
            case 'gt': return value > threshold.threshold;
            case 'lt': return value < threshold.threshold;
            case 'gte': return value >= threshold.threshold;
            case 'lte': return value <= threshold.threshold;
            case 'eq': return value === threshold.threshold;
            default: return false;
        }
    }
    handleThresholdViolation(metric, threshold) {
        const message = `Performance threshold violated: ${metric.name} = ${metric.value} ${threshold.comparison} ${threshold.threshold}`;
        switch (threshold.action) {
            case 'warn':
                console.warn(message);
                break;
            case 'error':
                console.error(message);
                break;
            case 'event':
                this.eventBus?.emitEvent(bmad_types_1.BMadEventType.PERFORMANCE_DEGRADED, 'PerformanceMonitor', {
                    metric: metric.name,
                    value: metric.value,
                    threshold: threshold.threshold,
                    comparison: threshold.comparison
                });
                break;
        }
        this.emit('threshold-violation', { metric, threshold });
    }
    startAggregation() {
        this.aggregationTimer = setInterval(() => {
            const report = this.generateReport(this.aggregationInterval);
            this.emit('aggregation', report);
            const cutoff = Date.now() - this.aggregationInterval * 10;
            this.metrics.forEach((metricArray, name) => {
                const filtered = metricArray.filter(m => m.timestamp > cutoff);
                if (filtered.length !== metricArray.length) {
                    this.metrics.set(name, filtered);
                }
            });
        }, this.aggregationInterval);
    }
    stopAggregation() {
        if (this.aggregationTimer) {
            clearInterval(this.aggregationTimer);
            this.aggregationTimer = null;
        }
    }
}
exports.PerformanceMonitor = PerformanceMonitor;
