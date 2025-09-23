/**
 * @fileoverview Example custom agents demonstrating framework extensibility
 * @module @forge/agent-core/examples
 * @version 1.0.0
 * @license MIT
 */

import { CustomAgent } from '../base/base-agent';
import {
  AgentConfig,
  AgentContext,
  AgentMessage,
  AgentResult,
  AgentTask,
  IAgentPlugin,
  LogLevel,
  MessageType,
  Priority,
} from '../types';
import { messageBroker } from '../communication/message-broker';
import { agentRegistry } from '../registry/agent-registry';

/**
 * Example: Database Migration Agent
 * Demonstrates how to create a custom agent for specific tasks
 */
export class DatabaseMigrationAgent extends CustomAgent {
  private migrations: Map<string, () => Promise<void>> = new Map();
  private appliedMigrations: Set<string> = new Set();

  constructor(config?: Partial<AgentConfig>) {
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
  protected async customInitialize(context: AgentContext): Promise<void> {
    this.log(LogLevel.INFO, 'Initializing Database Migration Agent');
    await this.loadMigrationHistory();
    await this.discoverMigrations();
  }

  /**
   * Load migration history from database
   */
  private async loadMigrationHistory(): Promise<void> {
    // In a real implementation, load from database
    const history = this.getMemory('migration-history') as string[];
    if (history) {
      history.forEach(id => this.appliedMigrations.add(id));
    }
  }

  /**
   * Discover available migrations
   */
  private async discoverMigrations(): Promise<void> {
    // Register migrations
    this.registerMigration('001-create-users-table', async () => {
      this.log(LogLevel.INFO, 'Creating users table');
      // SQL execution would go here
    });

    this.registerMigration('002-add-email-index', async () => {
      this.log(LogLevel.INFO, 'Adding email index');
      // SQL execution would go here
    });
  }

  /**
   * Register a migration
   */
  public registerMigration(id: string, migration: () => Promise<void>): void {
    this.migrations.set(id, migration);
  }

  /**
   * Check if can handle task
   */
  protected onCanHandle(task: AgentTask): boolean {
    return ['migrate', 'rollback', 'migration-status'].includes(task.type);
  }

  /**
   * Plan migration tasks
   */
  protected async onPlan(task: AgentTask): Promise<AgentTask[]> {
    const pendingMigrations = this.getPendingMigrations();
    
    return pendingMigrations.map((id, index) => ({
      ...task,
      id: `${task.id}-migration-${id}`,
      type: 'apply-migration',
      payload: { migrationId: id },
      priority: Priority.HIGH,
      dependencies: index > 0 ? [`${task.id}-migration-${pendingMigrations[index - 1]}`] : [],
      createdAt: Date.now(),
    }));
  }

  /**
   * Execute migration
   */
  protected async onExecute(task: AgentTask): Promise<AgentResult> {
    try {
      switch (task.type) {
        case 'migrate':
          return await this.runMigrations();
        case 'rollback':
          return await this.rollbackMigration(task.payload as string);
        case 'migration-status':
          return await this.getMigrationStatus();
        default:
          throw new Error(`Unsupported task type: ${task.type}`);
      }
    } catch (error) {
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
  protected async onValidate(result: AgentResult): Promise<boolean> {
    return result.success;
  }

  /**
   * Run pending migrations
   */
  private async runMigrations(): Promise<AgentResult> {
    const pending = this.getPendingMigrations();
    const results: any[] = [];

    for (const id of pending) {
      const migration = this.migrations.get(id);
      if (migration) {
        this.log(LogLevel.INFO, `Running migration: ${id}`);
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
  private async rollbackMigration(migrationId: string): Promise<AgentResult> {
    this.log(LogLevel.WARN, `Rolling back migration: ${migrationId}`);
    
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
  private async getMigrationStatus(): Promise<AgentResult> {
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
  private getPendingMigrations(): string[] {
    return Array.from(this.migrations.keys()).filter(
      id => !this.appliedMigrations.has(id)
    );
  }
}

/**
 * Example: API Integration Agent
 * Shows how to integrate with external APIs
 */
export class APIIntegrationAgent extends CustomAgent {
  private endpoints: Map<string, string> = new Map();
  private rateLimits: Map<string, { limit: number; remaining: number; reset: number }> = new Map();

  constructor(config?: Partial<AgentConfig>) {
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
  private initializeEndpoints(): void {
    this.endpoints.set('github', 'https://api.github.com');
    this.endpoints.set('slack', 'https://slack.com/api');
    this.endpoints.set('jira', 'https://your-domain.atlassian.net/rest/api/2');
  }

  /**
   * Custom initialization
   */
  protected async customInitialize(context: AgentContext): Promise<void> {
    this.log(LogLevel.INFO, 'Initializing API Integration Agent');
    
    // Set up webhook listener
    this.on('webhook', async (event) => {
      await this.handleWebhook(event);
    });
  }

  /**
   * Check if can handle task
   */
  protected onCanHandle(task: AgentTask): boolean {
    return ['api-call', 'webhook', 'sync-data'].includes(task.type);
  }

  /**
   * Plan API tasks
   */
  protected async onPlan(task: AgentTask): Promise<AgentTask[]> {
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
  protected async onExecute(task: AgentTask): Promise<AgentResult> {
    try {
      const { service, method, endpoint, data } = task.payload as any;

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
    } catch (error) {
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
  protected async onValidate(result: AgentResult): Promise<boolean> {
    return result.success && result.data !== undefined;
  }

  /**
   * Make API call
   */
  private async callAPI(
    service: string,
    method: string,
    endpoint: string,
    data?: any
  ): Promise<any> {
    const baseUrl = this.endpoints.get(service);
    if (!baseUrl) {
      throw new Error(`Unknown service: ${service}`);
    }

    this.log(LogLevel.DEBUG, `Calling API: ${method} ${baseUrl}${endpoint}`);

    // Simulated API call - in reality would use fetch/axios
    return {
      status: 200,
      data: { message: 'API call successful' },
    };
  }

  /**
   * Check if rate limited
   */
  private async isRateLimited(service: string): Promise<boolean> {
    const limit = this.rateLimits.get(service);
    if (!limit) return false;

    if (limit.remaining <= 0 && Date.now() < limit.reset) {
      return true;
    }

    return false;
  }

  /**
   * Handle webhook event
   */
  private async handleWebhook(event: any): Promise<void> {
    this.log(LogLevel.INFO, 'Handling webhook', { event });
    
    // Process webhook based on source
    switch (event.source) {
      case 'github':
        await this.handleGitHubWebhook(event);
        break;
      case 'slack':
        await this.handleSlackWebhook(event);
        break;
      default:
        this.log(LogLevel.WARN, `Unknown webhook source: ${event.source}`);
    }
  }

  /**
   * Handle GitHub webhook
   */
  private async handleGitHubWebhook(event: any): Promise<void> {
    if (event.type === 'push') {
      // Trigger CI/CD pipeline
      const task: AgentTask = {
        id: `gh-webhook-${Date.now()}`,
        type: 'trigger-pipeline',
        priority: Priority.HIGH,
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
  private async handleSlackWebhook(event: any): Promise<void> {
    if (event.type === 'message') {
      // Process Slack message
      this.log(LogLevel.INFO, 'Slack message received', { message: event.payload });
    }
  }
}

/**
 * Example: Performance Monitoring Agent
 * Demonstrates monitoring and alerting capabilities
 */
export class PerformanceMonitoringAgent extends CustomAgent {
  private metrics: Map<string, number[]> = new Map();
  private thresholds: Map<string, number> = new Map();
  private alerts: any[] = [];

  constructor(config?: Partial<AgentConfig>) {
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
  private initializeThresholds(): void {
    this.thresholds.set('cpu', 80); // 80% CPU usage
    this.thresholds.set('memory', 90); // 90% memory usage
    this.thresholds.set('latency', 1000); // 1 second latency
    this.thresholds.set('error-rate', 5); // 5% error rate
  }

  /**
   * Custom initialization
   */
  protected async customInitialize(context: AgentContext): Promise<void> {
    this.log(LogLevel.INFO, 'Initializing Performance Monitoring Agent');
    
    // Start monitoring
    setInterval(() => this.collectMetrics(), 10000); // Every 10 seconds
  }

  /**
   * Check if can handle task
   */
  protected onCanHandle(task: AgentTask): boolean {
    return ['monitor', 'analyze-performance', 'generate-report'].includes(task.type);
  }

  /**
   * Plan monitoring tasks
   */
  protected async onPlan(task: AgentTask): Promise<AgentTask[]> {
    return [task];
  }

  /**
   * Execute monitoring task
   */
  protected async onExecute(task: AgentTask): Promise<AgentResult> {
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
    } catch (error) {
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
  protected async onValidate(result: AgentResult): Promise<boolean> {
    return result.success;
  }

  /**
   * Collect performance metrics
   */
  private async collectMetrics(): Promise<void> {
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
  private addMetric(name: string, value: number): void {
    if (!this.metrics.has(name)) {
      this.metrics.set(name, []);
    }
    
    const values = this.metrics.get(name)!;
    values.push(value);
    
    // Keep only last 100 values
    if (values.length > 100) {
      values.shift();
    }
  }

  /**
   * Check thresholds and generate alerts
   */
  private async checkThresholds(): Promise<void> {
    for (const [metric, threshold] of this.thresholds) {
      const values = this.metrics.get(metric);
      if (!values || values.length === 0) continue;
      
      const current = values[values.length - 1];
      
      if (current > threshold) {
        await this.generateAlert(metric, current, threshold);
      }
    }
  }

  /**
   * Generate alert
   */
  private async generateAlert(metric: string, value: number, threshold: number): Promise<void> {
    const alert = {
      timestamp: Date.now(),
      metric,
      value,
      threshold,
      severity: value > threshold * 1.5 ? 'critical' : 'warning',
      message: `${metric} exceeded threshold: ${value.toFixed(2)} > ${threshold}`,
    };

    this.alerts.push(alert);
    this.log(LogLevel.WARN, 'Performance alert generated', alert);
    
    // Send alert message
    const message: AgentMessage = {
      id: `alert-${Date.now()}`,
      from: this.id,
      to: 'orchestrator',
      type: MessageType.EVENT,
      priority: Priority.HIGH,
      payload: alert,
      context: this.context,
      timestamp: Date.now(),
    };

    await messageBroker.send(message);
  }

  /**
   * Monitor performance
   */
  private async monitorPerformance(): Promise<AgentResult> {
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
  private async analyzePerformance(): Promise<AgentResult> {
    const analysis: any = {};
    
    for (const [metric, values] of this.metrics) {
      if (values.length === 0) continue;
      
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
  private async generatePerformanceReport(): Promise<AgentResult> {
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
  private calculateTrend(values: number[]): 'increasing' | 'decreasing' | 'stable' {
    if (values.length < 2) return 'stable';
    
    const recent = values.slice(-10);
    const firstHalf = recent.slice(0, 5).reduce((a, b) => a + b, 0) / 5;
    const secondHalf = recent.slice(5).reduce((a, b) => a + b, 0) / 5;
    
    if (secondHalf > firstHalf * 1.1) return 'increasing';
    if (secondHalf < firstHalf * 0.9) return 'decreasing';
    return 'stable';
  }

  /**
   * Generate recommendations
   */
  private generateRecommendations(analysis: any): string[] {
    const recommendations: string[] = [];
    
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

/**
 * Agent Plugin Definition Example
 */
export const databaseMigrationPlugin: IAgentPlugin = {
  name: 'database-migration-agent',
  version: '1.0.0',
  description: 'Database migration management agent',
  author: 'FORGE Framework',
  license: 'MIT',
  agent: DatabaseMigrationAgent as any,
  config: {
    name: 'DatabaseMigrationAgent',
    role: 'CUSTOM' as any,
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
export async function registerCustomAgents(): Promise<void> {
  // Create and register database migration agent
  const dbAgent = new DatabaseMigrationAgent();
  await dbAgent.initialize(dbAgent.context);
  await agentRegistry.register(dbAgent);

  // Create and register API integration agent
  const apiAgent = new APIIntegrationAgent();
  await apiAgent.initialize(apiAgent.context);
  await agentRegistry.register(apiAgent);

  // Create and register performance monitoring agent
  const perfAgent = new PerformanceMonitoringAgent();
  await perfAgent.initialize(perfAgent.context);
  await agentRegistry.register(perfAgent);

  console.log('Custom agents registered successfully');
}