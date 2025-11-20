/**
 * Patent Pending - USPTO Application #63/873,812
 * Filed: September 1, 2025
 * T-Code and USA Contract Systems
 * © 2025 Gary O'Leary. All rights reserved.
 */
import { RateLimitConfig } from '../types/index.js';
export interface RateLimitEntry {
    timestamp: number;
    agentId?: string;
    requestId: string;
}
/**
 * Rate Limiter for AI API calls
 *
 * Prevents runaway AI calls and enforces per-agent quotas.
 * Default: 1000 calls/hour, configurable per agent.
 *
 * Features:
 * - Sliding window rate limiting
 * - Per-agent quotas
 * - Violation logging to T-Code
 * - Sub-millisecond check latency
 */
export declare class RateLimiter {
    private config?;
    private callHistory;
    private readonly defaultConfig;
    constructor(config?: Partial<RateLimitConfig> | undefined);
    /**
     * Check if a call is within rate limits
     *
     * @param agentId - Optional agent identifier for per-agent limits
     * @param requestId - Unique request identifier
     * @returns true if within limits, throws RateLimitError otherwise
     */
    checkLimit(agentId: string | undefined, requestId: string): Promise<boolean>;
    /**
     * Get current rate limit statistics for an agent
     */
    getStats(agentId?: string): {
        callsLastHour: number;
        callsLastMinute: number;
        remainingHourly: number;
        remainingMinute: number;
    };
    /**
     * Reset rate limit history for an agent
     */
    reset(agentId?: string): void;
    /**
     * Update rate limit configuration
     */
    updateConfig(config: Partial<RateLimitConfig>): void;
    /**
     * Log violation to provenance system
     * TODO: Integrate with @forge/tcode-provenance
     */
    private logViolation;
    /**
     * Get total number of tracked agents
     */
    getTrackedAgentCount(): number;
    /**
     * Clean up old entries (run periodically for memory management)
     */
    cleanup(): void;
}
//# sourceMappingURL=rate-limiter.d.ts.map