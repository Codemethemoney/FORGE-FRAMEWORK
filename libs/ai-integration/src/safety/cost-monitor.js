"use strict";
/**
 * Patent Pending - USPTO Application #63/873,812
 * Filed: September 1, 2025
 * T-Code and USA Contract Systems
 * © 2025 Gary O'Leary. All rights reserved.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.CostMonitor = void 0;
const index_js_1 = require("../types/index.js");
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
class CostMonitor {
    config;
    costHistory = [];
    alertsTriggered = 0;
    cutoffsTriggered = 0;
    defaultConfig = {
        alertThreshold: 100, // $100/day
        cutoffThreshold: 1000, // $1000/day
        dailyBudget: 1000,
    };
    constructor(config) {
        this.config = config;
        this.config = { ...this.defaultConfig, ...config };
    }
    /**
     * Record cost for an AI API call
     *
     * @param cost - Cost in USD
     * @param requestId - Unique request identifier
     * @param model - AI model used
     * @param tokens - Total tokens used
     * @param agentId - Optional agent identifier
     */
    async recordCost(cost, requestId, model, tokens, agentId) {
        // Check thresholds BEFORE recording the cost
        const currentDailyCost = this.getDailyCost();
        const projectedCost = currentDailyCost + cost;
        const alertThreshold = this.config?.alertThreshold || this.defaultConfig.alertThreshold;
        const cutoffThreshold = this.config?.cutoffThreshold || this.defaultConfig.cutoffThreshold;
        // Check cutoff (hard limit) - check BEFORE adding
        // Use > instead of >= to allow exactly reaching the threshold
        if (projectedCost > cutoffThreshold) {
            this.cutoffsTriggered++;
            const violation = {
                type: 'cost_cutoff_exceeded',
                currentCost: currentDailyCost,
                additionalCost: cost,
                projectedCost,
                threshold: cutoffThreshold,
                requestId,
                agentId,
                timestamp: Date.now(),
            };
            await this.logViolation(violation);
            throw new index_js_1.CostLimitError(`Daily cost cutoff would be exceeded: $${currentDailyCost.toFixed(2)} + $${cost.toFixed(2)} = $${projectedCost.toFixed(2)} > $${cutoffThreshold}`, violation);
        }
        // If we get here, it's safe to record the cost
        const entry = {
            timestamp: Date.now(),
            cost,
            agentId,
            requestId,
            model,
            tokens,
        };
        this.costHistory.push(entry);
        // Check alert (warning) - using actual cost now
        const dailyCost = this.getDailyCost();
        if (dailyCost >= alertThreshold && dailyCost < cutoffThreshold) {
            this.alertsTriggered++;
            await this.sendAlert({
                type: 'cost_alert',
                dailyCost,
                threshold: alertThreshold,
                requestId,
                agentId,
                timestamp: Date.now(),
            });
        }
    }
    /**
     * Check if a request with estimated cost would exceed limits
     */
    async checkCost(estimatedCost, agentId) {
        const dailyCost = this.getDailyCost(agentId);
        const projectedCost = dailyCost + estimatedCost;
        const cutoffThreshold = this.config?.cutoffThreshold || this.defaultConfig.cutoffThreshold;
        if (projectedCost >= cutoffThreshold) {
            throw new index_js_1.CostLimitError(`Projected cost would exceed cutoff: $${projectedCost.toFixed(2)}/$${cutoffThreshold}`, {
                type: 'projected_cost_exceeded',
                dailyCost,
                estimatedCost,
                projectedCost,
                threshold: cutoffThreshold,
                agentId,
            });
        }
        return true;
    }
    /**
     * Get cost statistics
     */
    getStats(agentId) {
        const filteredHistory = agentId
            ? this.costHistory.filter(e => e.agentId === agentId)
            : this.costHistory;
        const totalCost = filteredHistory.reduce((sum, e) => sum + e.cost, 0);
        const dailyCost = this.getDailyCost(agentId);
        const hourlyCost = this.getHourlyCost(agentId);
        return {
            totalCost,
            dailyCost,
            hourlyCost,
            requestCount: filteredHistory.length,
            averageCostPerRequest: filteredHistory.length > 0 ? totalCost / filteredHistory.length : 0,
            alertsTriggered: this.alertsTriggered,
            cutoffsTriggered: this.cutoffsTriggered,
        };
    }
    /**
     * Get daily cost
     */
    getDailyCost(agentId) {
        const now = Date.now();
        const oneDayAgo = now - 24 * 60 * 60 * 1000;
        const recentEntries = this.costHistory.filter(e => {
            const matchesAgent = !agentId || e.agentId === agentId;
            const matchesTimeframe = e.timestamp > oneDayAgo;
            return matchesAgent && matchesTimeframe;
        });
        return recentEntries.reduce((sum, e) => sum + e.cost, 0);
    }
    /**
     * Get hourly cost
     */
    getHourlyCost(agentId) {
        const now = Date.now();
        const oneHourAgo = now - 60 * 60 * 1000;
        const recentEntries = this.costHistory.filter(e => {
            const matchesAgent = !agentId || e.agentId === agentId;
            const matchesTimeframe = e.timestamp > oneHourAgo;
            return matchesAgent && matchesTimeframe;
        });
        return recentEntries.reduce((sum, e) => sum + e.cost, 0);
    }
    /**
     * Get cost breakdown by model
     */
    getCostByModel() {
        const costByModel = new Map();
        for (const entry of this.costHistory) {
            const current = costByModel.get(entry.model) || 0;
            costByModel.set(entry.model, current + entry.cost);
        }
        return costByModel;
    }
    /**
     * Get cost breakdown by agent
     */
    getCostByAgent() {
        const costByAgent = new Map();
        for (const entry of this.costHistory) {
            const agentId = entry.agentId || 'unknown';
            const current = costByAgent.get(agentId) || 0;
            costByAgent.set(agentId, current + entry.cost);
        }
        return costByAgent;
    }
    /**
     * Estimate cost for a request (for pre-validation)
     */
    estimateCost(model, estimatedTokens) {
        // Pricing as of 2025 (approximate)
        const pricing = {
            'claude-3-opus-20240229': { input: 0.015, output: 0.075 }, // per 1K tokens
            'claude-3-5-sonnet-20241022': { input: 0.003, output: 0.015 },
            'gpt-4': { input: 0.03, output: 0.06 },
            'gpt-4-turbo': { input: 0.01, output: 0.03 },
            'gpt-3.5-turbo': { input: 0.0005, output: 0.0015 },
        };
        const modelPricing = pricing[model] || { input: 0.01, output: 0.03 }; // Default
        const avgTokenCost = (modelPricing.input + modelPricing.output) / 2;
        return (estimatedTokens / 1000) * avgTokenCost;
    }
    /**
     * Reset cost tracking (for testing or new billing period)
     */
    reset(agentId) {
        if (agentId) {
            this.costHistory = this.costHistory.filter(e => e.agentId !== agentId);
        }
        else {
            this.costHistory = [];
            this.alertsTriggered = 0;
            this.cutoffsTriggered = 0;
        }
    }
    /**
     * Update configuration
     */
    updateConfig(config) {
        this.config = { ...this.config, ...config };
    }
    /**
     * Clean up old entries (memory management)
     */
    cleanup(maxAgeMs = 7 * 24 * 60 * 60 * 1000) {
        // Default: keep 7 days of history
        const now = Date.now();
        this.costHistory = this.costHistory.filter(e => now - e.timestamp < maxAgeMs);
    }
    /**
     * Send cost alert
     * TODO: Integrate with alerting system
     */
    async sendAlert(alert) {
        console.warn('[CostMonitor] Cost alert triggered:', alert);
        // Future integration:
        // await alertManager.send({
        //   severity: 'warning',
        //   ...alert
        // });
    }
    /**
     * Log violation to provenance system
     * TODO: Integrate with @forge/tcode-provenance
     */
    async logViolation(violation) {
        console.error('[CostMonitor] Cost cutoff triggered:', violation);
        // Future integration:
        // await provenance.addAlert({
        //   type: 'cost_violation',
        //   severity: 'critical',
        //   ...violation
        // });
    }
    /**
     * Export cost history for auditing
     */
    exportHistory() {
        return [...this.costHistory];
    }
}
exports.CostMonitor = CostMonitor;
//# sourceMappingURL=cost-monitor.js.map