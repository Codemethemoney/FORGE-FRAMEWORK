"use strict";
/**
 * @fileoverview Example custom agents demonstrating framework extensibility
 * @module @forge/agent-core/examples
 * @version 1.0.0
 * @license MIT
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.databaseMigrationPlugin = exports.PerformanceMonitoringAgent = exports.APIIntegrationAgent = exports.DatabaseMigrationAgent = void 0;
exports.registerCustomAgents = registerCustomAgents;
const base_agent_1 = require("../base/base-agent");
const types_1 = require("../types");
const message_broker_1 = require("../communication/message-broker");
const agent_registry_1 = require("../registry/agent-registry");
/**
 * Example: Database Migration Agent
 * Demonstrates how to create a custom agent for specific tasks
 */
class DatabaseMigrationAgent extends base_agent_1.CustomAgent {
    migrations = new Map();
    appliedMigrations = new Set();
    constructor(config) {
        super({
            name: 'DatabaseMigrationAgent',
            version: '1.0.0',
            capabilities: [
                {
                    name: 'database-migration',
                    version: '1.0.0',
                    description: 'Manage database schema migrations',
                },
                {
                    name: 'rollback',
                    version: '1.0.0',
                    description: 'Rollback database changes',
                },
            ],
            ...config,
        });
    }
    /**
     * Custom initialization
     */
    async customInitialize(context) {
        this.log(types_1.LogLevel.INFO, 'Initializing Database Migration Agent');
        await this.loadMigrationHistory();
        await this.discoverMigrations();
    }
    /**
     * Load migration history from database
     */
    async loadMigrationHistory() {
        // In a real implementation, load from database
        const history = this.getMemory('migration-history');
        if (history) {
            history.forEach(id => this.appliedMigrations.add(id));
        }
    }
    /**
     * Discover available migrations
     */
    async discoverMigrations() {
        // Register migrations
        this.registerMigration('001-create-users-table', async () => {
            this.log(types_1.LogLevel.INFO, 'Creating users table');
            // SQL execution would go here
        });
        this.registerMigration('002-add-email-index', async () => {
            this.log(types_1.LogLevel.INFO, 'Adding email index');
            // SQL execution would go here
        });
    }
    /**
     * Register a migration
     */
    registerMigration(id, migration) {
        this.migrations.set(id, migration);
    }
    /**
     * Check if can handle task
     */
    onCanHandle(task) {
        return ['migrate', 'rollback', 'migration-status'].includes(task.type);
    }
    /**
     * Plan migration tasks
     */
    async onPlan(task) {
        const pendingMigrations = this.getPendingMigrations();
        return pendingMigrations.map((id, index) => ({
            ...task,
            id: `${task.id}-migration-${id}`,
            type: 'apply-migration',
            payload: { migrationId: id },
            priority: types_1.Priority.HIGH,
            dependencies: index > 0 ? [`${task.id}-migration-${pendingMigrations[index - 1]}`] : [],
            createdAt: Date.now(),
        }));
    }
    /**
     * Execute migration
     */
    async onExecute(task) {
        try {
            switch (task.type) {
                case 'migrate':
                    return await this.runMigrations();
                case 'rollback':
                    return await this.rollbackMigration(task.payload);
                case 'migration-status':
                    return await this.getMigrationStatus();
                default:
                    throw new Error(`Unsupported task type: ${task.type}`);
            }
        }
        catch (error) {
            return {
                taskId: task.id,
                success: false,
                error: {
                    code: 'MIGRATION_ERROR',
                    message: error instanceof Error ? error.message : String(error),
                    timestamp: Date.now(),
                    agentId: this.id,
                    taskId: task.id,
                    retryable: false,
                },
                duration: 0,
                metrics: this.getMetrics(),
            };
        }
    }
    /**
     * Validate migration result
     */
    async onValidate(result) {
        return result.success;
    }
    /**
     * Run pending migrations
     */
    async runMigrations() {
        const pending = this.getPendingMigrations();
        const results = [];
        for (const id of pending) {
            const migration = this.migrations.get(id);
            if (migration) {
                this.log(types_1.LogLevel.INFO, `Running migration: ${id}`);
                await migration();
                this.appliedMigrations.add(id);
                results.push({ id, status: 'applied' });
            }
        }
        // Save migration history
        this.saveMemory('migration-history', Array.from(this.appliedMigrations));
        return {
            taskId: 'migrate',
            success: true,
            data: {
                migrationsApplied: results,
                totalMigrations: this.migrations.size,
                pendingMigrations: this.getPendingMigrations().length,
            },
            duration: 0,
            metrics: this.getMetrics(),
        };
    }
    /**
     * Rollback a migration
     */
    async rollbackMigration(migrationId) {
        this.log(types_1.LogLevel.WARN, `Rolling back migration: ${migrationId}`);
        // In a real implementation, would execute rollback logic
        this.appliedMigrations.delete(migrationId);
        return {
            taskId: 'rollback',
            success: true,
            data: { rolledBack: migrationId },
            duration: 0,
            metrics: this.getMetrics(),
        };
    }
    /**
     * Get migration status
     */
    async getMigrationStatus() {
        return {
            taskId: 'status',
            success: true,
            data: {
                total: this.migrations.size,
                applied: this.appliedMigrations.size,
                pending: this.getPendingMigrations(),
            },
            duration: 0,
            metrics: this.getMetrics(),
        };
    }
    /**
     * Get pending migrations
     */
    getPendingMigrations() {
        return Array.from(this.migrations.keys()).filter(id => !this.appliedMigrations.has(id));
    }
}
exports.DatabaseMigrationAgent = DatabaseMigrationAgent;
/**
 * Example: API Integration Agent
 * Shows how to integrate with external APIs
 */
class APIIntegrationAgent extends base_agent_1.CustomAgent {
    endpoints = new Map();
    rateLimits = new Map();
    constructor(config) {
        super({
            name: 'APIIntegrationAgent',
            version: '1.0.0',
            capabilities: [
                {
                    name: 'api-call',
                    version: '1.0.0',
                    description: 'Make API calls to external services',
                },
                {
                    name: 'webhook',
                    version: '1.0.0',
                    description: 'Handle webhook events',
                },
            ],
            ...config,
        });
        this.initializeEndpoints();
    }
    /**
     * Initialize API endpoints
     */
    initializeEndpoints() {
        this.endpoints.set('github', 'https://api.github.com');
        this.endpoints.set('slack', 'https://slack.com/api');
        this.endpoints.set('jira', 'https://your-domain.atlassian.net/rest/api/2');
    }
    /**
     * Custom initialization
     */
    async customInitialize(context) {
        this.log(types_1.LogLevel.INFO, 'Initializing API Integration Agent');
        // Set up webhook listener
        this.on('webhook', async (event) => {
            await this.handleWebhook(event);
        });
    }
    /**
     * Check if can handle task
     */
    onCanHandle(task) {
        return ['api-call', 'webhook', 'sync-data'].includes(task.type);
    }
    /**
     * Plan API tasks
     */
    async onPlan(task) {
        if (task.type === 'sync-data') {
            // Break into multiple API calls
            return [
                { ...task, id: `${task.id}-fetch`, type: 'api-call', payload: { method: 'GET' } },
                { ...task, id: `${task.id}-transform`, type: 'transform-data' },
                { ...task, id: `${task.id}-push`, type: 'api-call', payload: { method: 'POST' } },
            ];
        }
        return [task];
    }
    /**
     * Execute API task
     */
    async onExecute(task) {
        try {
            const { service, method, endpoint, data } = task.payload;
            // Check rate limits
            if (await this.isRateLimited(service)) {
                throw new Error(`Rate limited for service: ${service}`);
            }
            // Make API call
            const response = await this.callAPI(service, method, endpoint, data);
            return {
                taskId: task.id,
                success: true,
                data: response,
                duration: 0,
                metrics: this.getMetrics(),
            };
        }
        catch (error) {
            return {
                taskId: task.id,
                success: false,
                error: {
                    code: 'API_ERROR',
                    message: error instanceof Error ? error.message : String(error),
                    timestamp: Date.now(),
                    agentId: this.id,
                    taskId: task.id,
                    retryable: true,
                },
                duration: 0,
                metrics: this.getMetrics(),
            };
        }
    }
    /**
     * Validate API result
     */
    async onValidate(result) {
        return result.success && result.data !== undefined;
    }
    /**
     * Make API call
     */
    async callAPI(service, method, endpoint, data) {
        const baseUrl = this.endpoints.get(service);
        if (!baseUrl) {
            throw new Error(`Unknown service: ${service}`);
        }
        this.log(types_1.LogLevel.DEBUG, `Calling API: ${method} ${baseUrl}${endpoint}`);
        // Simulated API call - in reality would use fetch/axios
        return {
            status: 200,
            data: { message: 'API call successful' },
        };
    }
    /**
     * Check if rate limited
     */
    async isRateLimited(service) {
        const limit = this.rateLimits.get(service);
        if (!limit)
            return false;
        if (limit.remaining <= 0 && Date.now() < limit.reset) {
            return true;
        }
        return false;
    }
    /**
     * Handle webhook event
     */
    async handleWebhook(event) {
        this.log(types_1.LogLevel.INFO, 'Handling webhook', { event });
        // Process webhook based on source
        switch (event.source) {
            case 'github':
                await this.handleGitHubWebhook(event);
                break;
            case 'slack':
                await this.handleSlackWebhook(event);
                break;
            default:
                this.log(types_1.LogLevel.WARN, `Unknown webhook source: ${event.source}`);
        }
    }
    /**
     * Handle GitHub webhook
     */
    async handleGitHubWebhook(event) {
        if (event.type === 'push') {
            // Trigger CI/CD pipeline
            const task = {
                id: `gh-webhook-${Date.now()}`,
                type: 'trigger-pipeline',
                priority: types_1.Priority.HIGH,
                payload: event.payload,
                context: this.context,
                createdAt: Date.now(),
            };
            await this.execute(task);
        }
    }
    /**
     * Handle Slack webhook
     */
    async handleSlackWebhook(event) {
        if (event.type === 'message') {
            // Process Slack message
            this.log(types_1.LogLevel.INFO, 'Slack message received', { message: event.payload });
        }
    }
}
exports.APIIntegrationAgent = APIIntegrationAgent;
/**
 * Example: Performance Monitoring Agent
 * Demonstrates monitoring and alerting capabilities
 */
class PerformanceMonitoringAgent extends base_agent_1.CustomAgent {
    metrics = new Map();
    thresholds = new Map();
    alerts = [];
    constructor(config) {
        super({
            name: 'PerformanceMonitoringAgent',
            version: '1.0.0',
            capabilities: [
                {
                    name: 'performance-monitoring',
                    version: '1.0.0',
                    description: 'Monitor system performance metrics',
                },
                {
                    name: 'alerting',
                    version: '1.0.0',
                    description: 'Generate alerts based on thresholds',
                },
            ],
            ...config,
        });
        this.initializeThresholds();
    }
    /**
     * Initialize performance thresholds
     */
    initializeThresholds() {
        this.thresholds.set('cpu', 80); // 80% CPU usage
        this.thresholds.set('memory', 90); // 90% memory usage
        this.thresholds.set('latency', 1000); // 1 second latency
        this.thresholds.set('error-rate', 5); // 5% error rate
    }
    /**
     * Custom initialization
     */
    async customInitialize(context) {
        this.log(types_1.LogLevel.INFO, 'Initializing Performance Monitoring Agent');
        // Start monitoring
        setInterval(() => this.collectMetrics(), 10000); // Every 10 seconds
    }
    /**
     * Check if can handle task
     */
    onCanHandle(task) {
        return ['monitor', 'analyze-performance', 'generate-report'].includes(task.type);
    }
    /**
     * Plan monitoring tasks
     */
    async onPlan(task) {
        return [task];
    }
    /**
     * Execute monitoring task
     */
    async onExecute(task) {
        try {
            switch (task.type) {
                case 'monitor':
                    return await this.monitorPerformance();
                case 'analyze-performance':
                    return await this.analyzePerformance();
                case 'generate-report':
                    return await this.generatePerformanceReport();
                default:
                    throw new Error(`Unsupported task type: ${task.type}`);
            }
        }
        catch (error) {
            return {
                taskId: task.id,
                success: false,
                error: {
                    code: 'MONITORING_ERROR',
                    message: error instanceof Error ? error.message : String(error),
                    timestamp: Date.now(),
                    agentId: this.id,
                    taskId: task.id,
                    retryable: true,
                },
                duration: 0,
                metrics: this.getMetrics(),
            };
        }
    }
    /**
     * Validate monitoring result
     */
    async onValidate(result) {
        return result.success;
    }
    /**
     * Collect performance metrics
     */
    async collectMetrics() {
        const memoryUsage = process.memoryUsage();
        const cpuUsage = process.cpuUsage();
        // Store metrics
        this.addMetric('memory', (memoryUsage.heapUsed / memoryUsage.heapTotal) * 100);
        this.addMetric('cpu', (cpuUsage.user + cpuUsage.system) / 1000000);
        // Check thresholds
        await this.checkThresholds();
    }
    /**
     * Add a metric value
     */
    addMetric(name, value) {
        if (!this.metrics.has(name)) {
            this.metrics.set(name, []);
        }
        const values = this.metrics.get(name);
        values.push(value);
        // Keep only last 100 values
        if (values.length > 100) {
            values.shift();
        }
    }
    /**
     * Check thresholds and generate alerts
     */
    async checkThresholds() {
        for (const [metric, threshold] of this.thresholds) {
            const values = this.metrics.get(metric);
            if (!values || values.length === 0)
                continue;
            const current = values[values.length - 1];
            if (current > threshold) {
                await this.generateAlert(metric, current, threshold);
            }
        }
    }
    /**
     * Generate alert
     */
    async generateAlert(metric, value, threshold) {
        const alert = {
            timestamp: Date.now(),
            metric,
            value,
            threshold,
            severity: value > threshold * 1.5 ? 'critical' : 'warning',
            message: `${metric} exceeded threshold: ${value.toFixed(2)} > ${threshold}`,
        };
        this.alerts.push(alert);
        this.log(types_1.LogLevel.WARN, 'Performance alert generated', alert);
        // Send alert message
        const message = {
            id: `alert-${Date.now()}`,
            from: this.id,
            to: 'orchestrator',
            type: types_1.MessageType.EVENT,
            priority: types_1.Priority.HIGH,
            payload: alert,
            context: this.context,
            timestamp: Date.now(),
        };
        await message_broker_1.messageBroker.send(message);
    }
    /**
     * Monitor performance
     */
    async monitorPerformance() {
        await this.collectMetrics();
        return {
            taskId: 'monitor',
            success: true,
            data: {
                metrics: Object.fromEntries(this.metrics),
                alerts: this.alerts,
            },
            duration: 0,
            metrics: this.getMetrics(),
        };
    }
    /**
     * Analyze performance
     */
    async analyzePerformance() {
        const analysis = {};
        for (const [metric, values] of this.metrics) {
            if (values.length === 0)
                continue;
            analysis[metric] = {
                current: values[values.length - 1],
                average: values.reduce((a, b) => a + b, 0) / values.length,
                min: Math.min(...values),
                max: Math.max(...values),
                trend: this.calculateTrend(values),
            };
        }
        return {
            taskId: 'analyze',
            success: true,
            data: analysis,
            duration: 0,
            metrics: this.getMetrics(),
        };
    }
    /**
     * Generate performance report
     */
    async generatePerformanceReport() {
        const analysis = await this.analyzePerformance();
        const report = {
            timestamp: Date.now(),
            period: '1 hour',
            metrics: analysis.data,
            alerts: this.alerts,
            recommendations: this.generateRecommendations(analysis.data),
        };
        return {
            taskId: 'report',
            success: true,
            data: report,
            duration: 0,
            metrics: this.getMetrics(),
        };
    }
    /**
     * Calculate trend
     */
    calculateTrend(values) {
        if (values.length < 2)
            return 'stable';
        const recent = values.slice(-10);
        const firstHalf = recent.slice(0, 5).reduce((a, b) => a + b, 0) / 5;
        const secondHalf = recent.slice(5).reduce((a, b) => a + b, 0) / 5;
        if (secondHalf > firstHalf * 1.1)
            return 'increasing';
        if (secondHalf < firstHalf * 0.9)
            return 'decreasing';
        return 'stable';
    }
    /**
     * Generate recommendations
     */
    generateRecommendations(analysis) {
        const recommendations = [];
        if (analysis.cpu?.average > 70) {
            recommendations.push('Consider scaling up CPU resources');
        }
        if (analysis.memory?.average > 80) {
            recommendations.push('Memory usage is high - investigate memory leaks');
        }
        if (analysis.latency?.trend === 'increasing') {
            recommendations.push('Latency is increasing - optimize performance');
        }
        return recommendations;
    }
}
exports.PerformanceMonitoringAgent = PerformanceMonitoringAgent;
/**
 * Agent Plugin Definition Example
 */
exports.databaseMigrationPlugin = {
    name: 'database-migration-agent',
    version: '1.0.0',
    description: 'Database migration management agent',
    author: 'FORGE Framework',
    license: 'MIT',
    agent: DatabaseMigrationAgent,
    config: {
        name: 'DatabaseMigrationAgent',
        role: 'CUSTOM',
        version: '1.0.0',
    },
    dependencies: ['pg', 'mysql2'],
    capabilities: [
        {
            name: 'database-migration',
            version: '1.0.0',
            description: 'Manage database schema migrations',
        },
    ],
};
/**
 * Example: How to register custom agents
 */
async function registerCustomAgents() {
    // Create and register database migration agent
    const dbAgent = new DatabaseMigrationAgent();
    await dbAgent.initialize(dbAgent.context);
    await agent_registry_1.agentRegistry.register(dbAgent);
    // Create and register API integration agent
    const apiAgent = new APIIntegrationAgent();
    await apiAgent.initialize(apiAgent.context);
    await agent_registry_1.agentRegistry.register(apiAgent);
    // Create and register performance monitoring agent
    const perfAgent = new PerformanceMonitoringAgent();
    await perfAgent.initialize(perfAgent.context);
    await agent_registry_1.agentRegistry.register(perfAgent);
    console.log('Custom agents registered successfully');
}
//# sourceMappingURL=custom-agents.js.map