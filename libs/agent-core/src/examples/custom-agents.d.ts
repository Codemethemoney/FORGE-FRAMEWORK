/**
 * @fileoverview Example custom agents demonstrating framework extensibility
 * @module @forge/agent-core/examples
 * @version 1.0.0
 * @license MIT
 */
import { CustomAgent } from '../base/base-agent';
import { AgentConfig, AgentContext, AgentResult, AgentTask, IAgentPlugin } from '../types';
/**
 * Example: Database Migration Agent
 * Demonstrates how to create a custom agent for specific tasks
 */
export declare class DatabaseMigrationAgent extends CustomAgent {
    private migrations;
    private appliedMigrations;
    constructor(config?: Partial<AgentConfig>);
    /**
     * Custom initialization
     */
    protected customInitialize(context: AgentContext): Promise<void>;
    /**
     * Load migration history from database
     */
    private loadMigrationHistory;
    /**
     * Discover available migrations
     */
    private discoverMigrations;
    /**
     * Register a migration
     */
    registerMigration(id: string, migration: () => Promise<void>): void;
    /**
     * Check if can handle task
     */
    protected onCanHandle(task: AgentTask): boolean;
    /**
     * Plan migration tasks
     */
    protected onPlan(task: AgentTask): Promise<AgentTask[]>;
    /**
     * Execute migration
     */
    protected onExecute(task: AgentTask): Promise<AgentResult>;
    /**
     * Validate migration result
     */
    protected onValidate(result: AgentResult): Promise<boolean>;
    /**
     * Run pending migrations
     */
    private runMigrations;
    /**
     * Rollback a migration
     */
    private rollbackMigration;
    /**
     * Get migration status
     */
    private getMigrationStatus;
    /**
     * Get pending migrations
     */
    private getPendingMigrations;
}
/**
 * Example: API Integration Agent
 * Shows how to integrate with external APIs
 */
export declare class APIIntegrationAgent extends CustomAgent {
    private endpoints;
    private rateLimits;
    constructor(config?: Partial<AgentConfig>);
    /**
     * Initialize API endpoints
     */
    private initializeEndpoints;
    /**
     * Custom initialization
     */
    protected customInitialize(context: AgentContext): Promise<void>;
    /**
     * Check if can handle task
     */
    protected onCanHandle(task: AgentTask): boolean;
    /**
     * Plan API tasks
     */
    protected onPlan(task: AgentTask): Promise<AgentTask[]>;
    /**
     * Execute API task
     */
    protected onExecute(task: AgentTask): Promise<AgentResult>;
    /**
     * Validate API result
     */
    protected onValidate(result: AgentResult): Promise<boolean>;
    /**
     * Make API call
     */
    private callAPI;
    /**
     * Check if rate limited
     */
    private isRateLimited;
    /**
     * Handle webhook event
     */
    private handleWebhook;
    /**
     * Handle GitHub webhook
     */
    private handleGitHubWebhook;
    /**
     * Handle Slack webhook
     */
    private handleSlackWebhook;
}
/**
 * Example: Performance Monitoring Agent
 * Demonstrates monitoring and alerting capabilities
 */
export declare class PerformanceMonitoringAgent extends CustomAgent {
    private metrics;
    private thresholds;
    private alerts;
    constructor(config?: Partial<AgentConfig>);
    /**
     * Initialize performance thresholds
     */
    private initializeThresholds;
    /**
     * Custom initialization
     */
    protected customInitialize(context: AgentContext): Promise<void>;
    /**
     * Check if can handle task
     */
    protected onCanHandle(task: AgentTask): boolean;
    /**
     * Plan monitoring tasks
     */
    protected onPlan(task: AgentTask): Promise<AgentTask[]>;
    /**
     * Execute monitoring task
     */
    protected onExecute(task: AgentTask): Promise<AgentResult>;
    /**
     * Validate monitoring result
     */
    protected onValidate(result: AgentResult): Promise<boolean>;
    /**
     * Collect performance metrics
     */
    private collectMetrics;
    /**
     * Add a metric value
     */
    private addMetric;
    /**
     * Check thresholds and generate alerts
     */
    private checkThresholds;
    /**
     * Generate alert
     */
    private generateAlert;
    /**
     * Monitor performance
     */
    private monitorPerformance;
    /**
     * Analyze performance
     */
    private analyzePerformance;
    /**
     * Generate performance report
     */
    private generatePerformanceReport;
    /**
     * Calculate trend
     */
    private calculateTrend;
    /**
     * Generate recommendations
     */
    private generateRecommendations;
}
/**
 * Agent Plugin Definition Example
 */
export declare const databaseMigrationPlugin: IAgentPlugin;
/**
 * Example: How to register custom agents
 */
export declare function registerCustomAgents(): Promise<void>;
//# sourceMappingURL=custom-agents.d.ts.map