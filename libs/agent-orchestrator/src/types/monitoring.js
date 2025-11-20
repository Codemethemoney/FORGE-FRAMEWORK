/**
 * @fileoverview Progress monitoring specific types
 * @module @forge/agent-orchestrator/types/monitoring
 * @version 1.0.0
 * @license MIT
 */
/**
 * Metric types
 */
export var MetricType;
(function (MetricType) {
    MetricType["GAUGE"] = "gauge";
    MetricType["COUNTER"] = "counter";
    MetricType["HISTOGRAM"] = "histogram";
    MetricType["SUMMARY"] = "summary";
    MetricType["RATE"] = "rate";
    MetricType["PERCENTILE"] = "percentile";
})(MetricType || (MetricType = {}));
/**
 * Collection methods
 */
export var CollectionMethod;
(function (CollectionMethod) {
    CollectionMethod["PUSH"] = "push";
    CollectionMethod["PULL"] = "pull";
    CollectionMethod["STREAM"] = "stream";
    CollectionMethod["BATCH"] = "batch";
})(CollectionMethod || (CollectionMethod = {}));
/**
 * Aggregation functions
 */
export var AggregationFunction;
(function (AggregationFunction) {
    AggregationFunction["SUM"] = "sum";
    AggregationFunction["AVG"] = "avg";
    AggregationFunction["MIN"] = "min";
    AggregationFunction["MAX"] = "max";
    AggregationFunction["COUNT"] = "count";
    AggregationFunction["RATE"] = "rate";
    AggregationFunction["P50"] = "p50";
    AggregationFunction["P95"] = "p95";
    AggregationFunction["P99"] = "p99";
})(AggregationFunction || (AggregationFunction = {}));
/**
 * Threshold operators
 */
export var ThresholdOperator;
(function (ThresholdOperator) {
    ThresholdOperator["GREATER_THAN"] = ">";
    ThresholdOperator["LESS_THAN"] = "<";
    ThresholdOperator["GREATER_THAN_OR_EQUAL"] = ">=";
    ThresholdOperator["LESS_THAN_OR_EQUAL"] = "<=";
    ThresholdOperator["EQUAL"] = "==";
    ThresholdOperator["NOT_EQUAL"] = "!=";
    ThresholdOperator["IN_RANGE"] = "in";
    ThresholdOperator["OUT_OF_RANGE"] = "out";
})(ThresholdOperator || (ThresholdOperator = {}));
/**
 * Alert severity levels
 */
export var AlertSeverityLevel;
(function (AlertSeverityLevel) {
    AlertSeverityLevel["DEBUG"] = "debug";
    AlertSeverityLevel["INFO"] = "info";
    AlertSeverityLevel["WARNING"] = "warning";
    AlertSeverityLevel["ERROR"] = "error";
    AlertSeverityLevel["CRITICAL"] = "critical";
    AlertSeverityLevel["EMERGENCY"] = "emergency";
})(AlertSeverityLevel || (AlertSeverityLevel = {}));
/**
 * Condition types
 */
export var ConditionType;
(function (ConditionType) {
    ConditionType["THRESHOLD"] = "threshold";
    ConditionType["RATE_OF_CHANGE"] = "rate-of-change";
    ConditionType["ANOMALY"] = "anomaly";
    ConditionType["ABSENCE"] = "absence";
    ConditionType["PATTERN"] = "pattern";
    ConditionType["COMPOSITE"] = "composite";
})(ConditionType || (ConditionType = {}));
/**
 * Channel types
 */
export var ChannelType;
(function (ChannelType) {
    ChannelType["EMAIL"] = "email";
    ChannelType["SMS"] = "sms";
    ChannelType["SLACK"] = "slack";
    ChannelType["WEBHOOK"] = "webhook";
    ChannelType["PAGERDUTY"] = "pagerduty";
    ChannelType["CONSOLE"] = "console";
    ChannelType["FILE"] = "file";
})(ChannelType || (ChannelType = {}));
/**
 * Panel types
 */
export var PanelType;
(function (PanelType) {
    PanelType["GRAPH"] = "graph";
    PanelType["STAT"] = "stat";
    PanelType["TABLE"] = "table";
    PanelType["HEATMAP"] = "heatmap";
    PanelType["GAUGE"] = "gauge";
    PanelType["LOG"] = "log";
    PanelType["TEXT"] = "text";
    PanelType["ALERT_LIST"] = "alert-list";
})(PanelType || (PanelType = {}));
/**
 * Time units
 */
export var TimeUnit;
(function (TimeUnit) {
    TimeUnit["SECOND"] = "second";
    TimeUnit["MINUTE"] = "minute";
    TimeUnit["HOUR"] = "hour";
    TimeUnit["DAY"] = "day";
    TimeUnit["WEEK"] = "week";
    TimeUnit["MONTH"] = "month";
    TimeUnit["YEAR"] = "year";
})(TimeUnit || (TimeUnit = {}));
/**
 * Alert states
 */
export var AlertState;
(function (AlertState) {
    AlertState["TRIGGERED"] = "triggered";
    AlertState["ACKNOWLEDGED"] = "acknowledged";
    AlertState["ESCALATED"] = "escalated";
    AlertState["RESOLVED"] = "resolved";
    AlertState["SUPPRESSED"] = "suppressed";
})(AlertState || (AlertState = {}));
/**
 * Anomaly algorithms
 */
export var AnomalyAlgorithm;
(function (AnomalyAlgorithm) {
    AnomalyAlgorithm["ISOLATION_FOREST"] = "isolation-forest";
    AnomalyAlgorithm["LOCAL_OUTLIER_FACTOR"] = "lof";
    AnomalyAlgorithm["ONE_CLASS_SVM"] = "one-class-svm";
    AnomalyAlgorithm["AUTOENCODER"] = "autoencoder";
    AnomalyAlgorithm["STATISTICAL"] = "statistical";
    AnomalyAlgorithm["PROPHET"] = "prophet";
})(AnomalyAlgorithm || (AnomalyAlgorithm = {}));
/**
 * Anomaly types
 */
export var AnomalyType;
(function (AnomalyType) {
    AnomalyType["SPIKE"] = "spike";
    AnomalyType["DROP"] = "drop";
    AnomalyType["TREND_CHANGE"] = "trend-change";
    AnomalyType["PATTERN_CHANGE"] = "pattern-change";
    AnomalyType["SEASONALITY_VIOLATION"] = "seasonality-violation";
    AnomalyType["LEVEL_SHIFT"] = "level-shift";
})(AnomalyType || (AnomalyType = {}));
/**
 * Health check types
 */
export var HealthCheckType;
(function (HealthCheckType) {
    HealthCheckType["LIVENESS"] = "liveness";
    HealthCheckType["READINESS"] = "readiness";
    HealthCheckType["STARTUP"] = "startup";
    HealthCheckType["DEPENDENCY"] = "dependency";
})(HealthCheckType || (HealthCheckType = {}));
/**
 * Health status
 */
export var HealthStatus;
(function (HealthStatus) {
    HealthStatus["HEALTHY"] = "healthy";
    HealthStatus["DEGRADED"] = "degraded";
    HealthStatus["UNHEALTHY"] = "unhealthy";
    HealthStatus["UNKNOWN"] = "unknown";
})(HealthStatus || (HealthStatus = {}));
//# sourceMappingURL=monitoring.js.map