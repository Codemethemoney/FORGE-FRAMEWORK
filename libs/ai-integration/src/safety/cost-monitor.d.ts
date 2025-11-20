/**
 * Patent Pending - USPTO Application #63/873,812
 * Filed: September 1, 2025
 * T-Code and USA Contract Systems
 * © 2025 Gary O'Leary. All rights reserved.
 */
import { CostConfig } from '../types/index.js';
export interface CostEntry {
    timestamp: number;
    cost: number;
    agentId?: string;
    requestId: string;
    model: string;
    tokens: number;
}
export interface CostStats {
    totalCost: number;
    dailyCost: number;
    hourlyCost: number;
    requestCount: number;
    averageCostPerRequest: number;
    alertsTriggered: number;
    cutoffsTriggered: number;
}
/**
 * Cost Monitor for AI API calls
 *
 * Tracks spending and enforces budget limits.
 * Prevents runaway costs from AI agents.
 *
 * Features:
 * - Alert threshold (default: $100/day)
 * - Hard cutoff (default: $1000/day)
 * - Per-agent cost tracking
 * - Real-time cost aggregation
 * - Integration with T-Code for audit trail
 */
export declare class CostMonitor {
    private config?;
    private costHistory;
    private alertsTriggered;
    private cutoffsTriggered;
    private readonly defaultConfig;
    constructor(config?: Partial<CostConfig> | undefined);
    /**
     * Record cost for an AI API call
     *
     * @param cost - Cost in USD
     * @param requestId - Unique request identifier
     * @param model - AI model used
     * @param tokens - Total tokens used
     * @param agentId - Optional agent identifier
     */
    recordCost(cost: number, requestId: string, model: string, tokens: number, agentId?: string): Promise<void>;
    /**
     * Check if a request with estimated cost would exceed limits
     */
    checkCost(estimatedCost: number, agentId?: string): Promise<boolean>;
    /**
     * Get cost statistics
     */
    getStats(agentId?: string): CostStats;
    /**
     * Get daily cost
     */
    getDailyCost(agentId?: string): number;
    /**
     * Get hourly cost
     */
    getHourlyCost(agentId?: string): number;
    /**
     * Get cost breakdown by model
     */
    getCostByModel(): Map<string, number>;
    /**
     * Get cost breakdown by agent
     */
    getCostByAgent(): Map<string, number>;
    /**
     * Estimate cost for a request (for pre-validation)
     */
    estimateCost(model: string, estimatedTokens: number): number;
    /**
     * Reset cost tracking (for testing or new billing period)
     */
    reset(agentId?: string): void;
    /**
     * Update configuration
     */
    updateConfig(config: Partial<CostConfig>): void;
    /**
     * Clean up old entries (memory management)
     */
    cleanup(maxAgeMs?: number): void;
    /**
     * Send cost alert
     * TODO: Integrate with alerting system
     */
    private sendAlert;
    /**
     * Log violation to provenance system
     * TODO: Integrate with @forge/tcode-provenance
     */
    private logViolation;
    /**
     * Export cost history for auditing
     */
    exportHistory(): CostEntry[];
}
//# sourceMappingURL=cost-monitor.d.ts.map