/**
 * @fileoverview Audit Agent for compliance and quality checks
 * @module @forge/agent-core/agents/audit
 * @version 1.0.0
 * @license MIT
 */
import { BaseAgent } from '../base/base-agent';
import { AgentConfig, AgentContext, AgentMessage, AgentResult, AgentTask } from '../types';
/**
 * Audit Agent for code compliance and quality checks
 */
export declare class AuditAgent extends BaseAgent {
    private readonly securityRules;
    private readonly qualityRules;
    private readonly complianceRules;
    private readonly knownVulnerabilities;
    constructor(config?: Partial<AgentConfig>);
    /**
     * Initialize audit rules
     */
    private initializeRules;
    /**
     * Initialize the audit agent
     */
    protected onInitialize(context: AgentContext): Promise<void>;
    /**
     * Load vulnerability database
     */
    private loadVulnerabilityDatabase;
    /**
     * Start the audit agent
     */
    protected onStart(): Promise<void>;
    /**
     * Pause the audit agent
     */
    protected onPause(): Promise<void>;
    /**
     * Resume the audit agent
     */
    protected onResume(): Promise<void>;
    /**
     * Shutdown the audit agent
     */
    protected onShutdown(): Promise<void>;
    /**
     * Check if audit agent can handle a task
     */
    protected onCanHandle(task: AgentTask): boolean;
    /**
     * Plan audit tasks
     */
    protected onPlan(task: AgentTask): Promise<AgentTask[]>;
    /**
     * Execute audit task
     */
    protected onExecute(task: AgentTask): Promise<AgentResult>;
    /**
     * Validate audit results
     */
    protected onValidate(result: AgentResult): Promise<boolean>;
    /**
     * Send a message
     */
    protected onSend(message: AgentMessage): Promise<void>;
    /**
     * Receive a message
     */
    protected onReceive(message: AgentMessage): Promise<void>;
    /**
     * Perform full audit
     */
    private performFullAudit;
    /**
     * Perform security audit
     */
    private performSecurityAudit;
    /**
     * Perform quality audit
     */
    private performQualityAudit;
    /**
     * Perform compliance audit
     */
    private performComplianceAudit;
    /**
     * Validate specification
     */
    private validateSpecification;
    /**
     * Calculate cyclomatic complexity
     */
    private calculateComplexity;
    /**
     * Detect code duplication
     */
    private detectDuplication;
    /**
     * Calculate code metrics
     */
    private calculateMetrics;
    /**
     * Check for vulnerabilities
     */
    private checkVulnerabilities;
    /**
     * Check licenses
     */
    private checkLicenses;
    /**
     * Check dependencies
     */
    private checkDependencies;
    /**
     * Calculate security score
     */
    private calculateSecurityScore;
    /**
     * Calculate quality score
     */
    private calculateQualityScore;
    /**
     * Generate security recommendations
     */
    private generateSecurityRecommendations;
    /**
     * Generate quality recommendations
     */
    private generateQualityRecommendations;
    /**
     * Generate compliance recommendations
     */
    private generateComplianceRecommendations;
}
//# sourceMappingURL=audit-agent.d.ts.map