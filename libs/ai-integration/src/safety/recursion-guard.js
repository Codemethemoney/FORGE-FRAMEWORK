"use strict";
/**
 * Patent Pending - USPTO Application #63/873,812
 * Filed: September 1, 2025
 * T-Code and USA Contract Systems
 * © 2025 Gary O'Leary. All rights reserved.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.RecursionGuard = void 0;
const index_js_1 = require("../types/index.js");
const crypto_1 = require("crypto");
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
class RecursionGuard {
    config;
    callStacks = new Map();
    recentHashes = new Map(); // agentId -> (hash -> timestamp)
    defaultConfig = {
        maxDepth: 10,
        enableHashing: true,
    };
    HASH_RETENTION_MS = 5000; // Keep hashes for 5 seconds to detect sequential recursion
    constructor(config) {
        this.config = config;
        this.config = { ...this.defaultConfig, ...config };
    }
    /**
     * Check if a call would create recursion
     *
     * @param prompt - The AI prompt to check
     * @param agentId - Optional agent identifier
     * @param requestId - Unique request identifier
     * @returns true if safe, throws RecursionError if recursion detected
     */
    async checkRecursion(prompt, agentId = 'default', requestId) {
        const stack = this.callStacks.get(agentId) || [];
        const currentDepth = stack.length;
        // Check depth limit
        const maxDepth = this.config?.maxDepth || this.defaultConfig.maxDepth;
        if (currentDepth >= maxDepth) {
            const violation = {
                type: 'max_depth_exceeded',
                agentId,
                requestId,
                currentDepth,
                maxDepth,
                timestamp: Date.now(),
            };
            await this.logViolation(violation);
            throw new index_js_1.RecursionError(`Maximum call depth exceeded: ${currentDepth}/${maxDepth}`, violation);
        }
        // Check for circular calls using hash-based detection
        if (this.config?.enableHashing) {
            const callHash = this.hashCall(prompt, agentId);
            const now = Date.now();
            // Clean up old recent hashes
            const agentRecentHashes = this.recentHashes.get(agentId) || new Map();
            for (const [hash, timestamp] of agentRecentHashes.entries()) {
                if (now - timestamp > this.HASH_RETENTION_MS) {
                    agentRecentHashes.delete(hash);
                }
            }
            // Check if this exact call is already in the stack (concurrent recursion)
            const existingCall = stack.find(entry => entry.callHash === callHash);
            if (existingCall) {
                const violation = {
                    type: 'circular_call_detected',
                    agentId,
                    requestId,
                    callHash,
                    originalDepth: existingCall.depth,
                    currentDepth,
                    timestamp: now,
                };
                await this.logViolation(violation);
                throw new index_js_1.RecursionError(`Circular call detected: identical prompt at depth ${existingCall.depth}`, violation);
            }
            // Check if this call was made recently (sequential recursion)
            if (agentRecentHashes.has(callHash)) {
                const previousTimestamp = agentRecentHashes.get(callHash);
                const violation = {
                    type: 'sequential_recursion_detected',
                    agentId,
                    requestId,
                    callHash,
                    timeSinceLastCall: now - previousTimestamp,
                    timestamp: now,
                };
                await this.logViolation(violation);
                throw new index_js_1.RecursionError(`Sequential recursion detected: identical prompt called ${Math.round((now - previousTimestamp) / 1000)}s ago`, violation);
            }
            // Record this hash for future detection
            agentRecentHashes.set(callHash, now);
            this.recentHashes.set(agentId, agentRecentHashes);
            // Add to stack
            stack.push({
                callHash,
                timestamp: now,
                depth: currentDepth,
                agentId,
                prompt: this.config?.enableHashing ? undefined : prompt, // Don't store prompt if hashing
            });
        }
        else {
            // Simple depth tracking without hashing
            stack.push({
                callHash: requestId,
                timestamp: Date.now(),
                depth: currentDepth,
                agentId,
                prompt,
            });
        }
        this.callStacks.set(agentId, stack);
        return true;
    }
    /**
     * Pop a call from the stack (call this after AI response received)
     */
    popCall(agentId = 'default') {
        const stack = this.callStacks.get(agentId) || [];
        if (stack.length > 0) {
            stack.pop();
            if (stack.length === 0) {
                this.callStacks.delete(agentId);
            }
            else {
                this.callStacks.set(agentId, stack);
            }
        }
    }
    /**
     * Get current call stack depth for an agent
     */
    getDepth(agentId = 'default') {
        const stack = this.callStacks.get(agentId) || [];
        return stack.length;
    }
    /**
     * Get current call stack for an agent
     */
    getStack(agentId = 'default') {
        return [...(this.callStacks.get(agentId) || [])];
    }
    /**
     * Reset call stack for an agent
     */
    reset(agentId) {
        if (agentId) {
            this.callStacks.delete(agentId);
            this.recentHashes.delete(agentId);
        }
        else {
            this.callStacks.clear();
            this.recentHashes.clear();
        }
    }
    /**
     * Get statistics about all call stacks
     */
    getStats() {
        const depths = [];
        let totalCalls = 0;
        for (const stack of this.callStacks.values()) {
            depths.push(stack.length);
            totalCalls += stack.length;
        }
        return {
            totalAgents: this.callStacks.size,
            maxDepth: depths.length > 0 ? Math.max(...depths) : 0,
            averageDepth: depths.length > 0 ? totalCalls / depths.length : 0,
            totalCalls,
        };
    }
    /**
     * Hash a call for cycle detection
     */
    hashCall(prompt, agentId) {
        // Create deterministic hash of prompt + agentId
        const hash = (0, crypto_1.createHash)('sha256');
        hash.update(prompt);
        hash.update(agentId);
        return hash.digest('hex');
    }
    /**
     * Log violation to provenance system
     * TODO: Integrate with @forge/tcode-provenance
     */
    async logViolation(violation) {
        console.error('[RecursionGuard] Violation detected:', violation);
        // Future integration:
        // await provenance.addAlert({
        //   type: 'recursion_violation',
        //   ...violation
        // });
    }
    /**
     * Clean up old stale stacks (for long-running processes)
     */
    cleanup(maxAgeMs = 60 * 60 * 1000) {
        const now = Date.now();
        for (const [agentId, stack] of this.callStacks.entries()) {
            // Remove entries older than maxAge
            const recentEntries = stack.filter(entry => now - entry.timestamp < maxAgeMs);
            if (recentEntries.length === 0) {
                this.callStacks.delete(agentId);
            }
            else if (recentEntries.length < stack.length) {
                this.callStacks.set(agentId, recentEntries);
            }
        }
    }
    /**
     * Update configuration
     */
    updateConfig(config) {
        this.config = { ...this.config, ...config };
    }
}
exports.RecursionGuard = RecursionGuard;
//# sourceMappingURL=recursion-guard.js.map