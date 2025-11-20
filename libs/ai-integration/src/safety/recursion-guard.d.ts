/**
 * Patent Pending - USPTO Application #63/873,812
 * Filed: September 1, 2025
 * T-Code and USA Contract Systems
 * © 2025 Gary O'Leary. All rights reserved.
 */
import { RecursionGuardConfig } from '../types/index.js';
export interface CallStackEntry {
    callHash: string;
    timestamp: number;
    depth: number;
    agentId?: string;
    prompt?: string;
}
/**
 * Recursion Guard for AI API calls
 *
 * Prevents circular AI calls and infinite loops.
 * Tracks call stack depth and detects recursive patterns.
 *
 * Features:
 * - Max depth enforcement (default: 10)
 * - Hash-based cycle detection
 * - Per-agent call stack tracking
 * - Automatic stack cleanup
 * - Integration with provenance chain
 */
export declare class RecursionGuard {
    private config?;
    private callStacks;
    private recentHashes;
    private readonly defaultConfig;
    private readonly HASH_RETENTION_MS;
    constructor(config?: Partial<RecursionGuardConfig> | undefined);
    /**
     * Check if a call would create recursion
     *
     * @param prompt - The AI prompt to check
     * @param agentId - Optional agent identifier
     * @param requestId - Unique request identifier
     * @returns true if safe, throws RecursionError if recursion detected
     */
    checkRecursion(prompt: string, agentId: string | undefined, requestId: string): Promise<boolean>;
    /**
     * Pop a call from the stack (call this after AI response received)
     */
    popCall(agentId?: string): void;
    /**
     * Get current call stack depth for an agent
     */
    getDepth(agentId?: string): number;
    /**
     * Get current call stack for an agent
     */
    getStack(agentId?: string): CallStackEntry[];
    /**
     * Reset call stack for an agent
     */
    reset(agentId?: string): void;
    /**
     * Get statistics about all call stacks
     */
    getStats(): {
        totalAgents: number;
        maxDepth: number;
        averageDepth: number;
        totalCalls: number;
    };
    /**
     * Hash a call for cycle detection
     */
    private hashCall;
    /**
     * Log violation to provenance system
     * TODO: Integrate with @forge/tcode-provenance
     */
    private logViolation;
    /**
     * Clean up old stale stacks (for long-running processes)
     */
    cleanup(maxAgeMs?: number): void;
    /**
     * Update configuration
     */
    updateConfig(config: Partial<RecursionGuardConfig>): void;
}
//# sourceMappingURL=recursion-guard.d.ts.map