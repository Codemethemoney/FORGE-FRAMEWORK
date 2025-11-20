/**
 * Patent Pending - USPTO Application #63/873,812
 * Filed: September 1, 2025
 * T-Code and USA Contract Systems
 * © 2025 Gary O'Leary. All rights reserved.
 */
import { AIRequest, AIResponse, USAContract, ValidationResult } from '../types/index.js';
import { RateLimiter, RecursionGuard, CircuitBreaker, CostMonitor, ConnectionPool } from '../safety/index.js';
import { JumpCodeAIStore, type AIDecisionRecord, type QueryFilters } from '../storage/jumpcode-ai-store.js';
import { ContractValidator } from '@forge/usa-contracts';
import type { AICapabilities, AdvancedCapabilities, ReasoningCapabilities, SpecializedCapabilities } from '../capabilities/index.js';
export interface BaseWrapperConfig {
    provider: 'anthropic' | 'openai' | 'grok';
    apiKey: string;
    model?: string;
    defaultContract?: USAContract;
    enableSafetyChecks?: boolean;
}
export interface SafetyCheckResult {
    passed: boolean;
    checks: {
        rateLimit: {
            passed: boolean;
            latency: number;
        };
        recursion: {
            passed: boolean;
            latency: number;
        };
        circuitBreaker: {
            passed: boolean;
            latency: number;
        };
        cost: {
            passed: boolean;
            latency: number;
        };
        contract: {
            passed: boolean;
            latency: number;
        };
    };
    totalLatency: number;
    blockedBy?: string;
    originalError?: Error;
}
/**
 * Base AI Wrapper
 *
 * Abstract base class for all AI provider wrappers.
 * Integrates all 7 safety mechanisms from Phase 1.
 *
 * Safety Flow:
 * 1. Rate Limit Check
 * 2. Recursion Detection
 * 3. Circuit Breaker State
 * 4. Cost Pre-validation
 * 5. USA Contract Validation
 * 6. AI API Call (if all checks pass)
 * 7. T-Code Storage + Ed25519 Signing
 *
 * Target: <100ms for all safety checks combined
 */
export declare abstract class BaseAIWrapper implements AICapabilities {
    abstract readonly advanced: AdvancedCapabilities;
    abstract readonly reasoning: ReasoningCapabilities;
    abstract readonly specialized: SpecializedCapabilities;
    protected rateLimiter: RateLimiter;
    protected recursionGuard: RecursionGuard;
    protected circuitBreaker: CircuitBreaker;
    protected costMonitor: CostMonitor;
    protected connectionPool?: ConnectionPool;
    protected jumpCodeStore: JumpCodeAIStore;
    protected contractValidator?: ContractValidator;
    protected contractSigner?: any;
    protected readonly config: BaseWrapperConfig;
    protected readonly defaultContract: USAContract;
    constructor(config: BaseWrapperConfig);
    /**
     * Main query method - runs all safety checks before AI call
     *
     * @param prompt - The prompt to send to AI
     * @param options - Optional configuration
     * @returns AI response with T-Code hash and signature
     */
    query(prompt: string, options?: {
        context?: Record<string, unknown>;
        contract?: USAContract;
        agentId?: string;
        temperature?: number;
        maxTokens?: number;
    }): Promise<AIResponse & {
        safetyChecks: SafetyCheckResult;
        tcodeHash?: string;
        signature?: string;
    }>;
    /**
     * Run all 7 safety checks in sequence
     * Target: <100ms total latency
     */
    protected runSafetyChecks(request: AIRequest, contract?: USAContract): Promise<SafetyCheckResult>;
    /**
     * Validate prompt against US-A contract using real contract validator
     * Integrates with @forge/usa-contracts for full contract enforcement
     */
    protected validateContract(prompt: string, contract: USAContract): Promise<ValidationResult>;
    /**
     * Check if prompt violates a must_not rule
     */
    private checkMustNotRule;
    /**
     * Check if prompt satisfies a must rule
     */
    private checkMustRule;
    /**
     * Estimate tokens for cost calculation
     * Rough estimate: ~4 characters per token
     */
    protected estimateTokens(prompt: string): number;
    /**
     * Retrieve a historical AI decision by URI or hash
     * Target: <8ms p99 latency
     */
    retrieveDecision(uriOrHash: string, verifySignature?: boolean): Promise<AIDecisionRecord>;
    /**
     * Query historical decisions with filters (for audit trails)
     */
    queryDecisions(filters: QueryFilters): Promise<AIDecisionRecord[]>;
    /**
     * Get provenance chain for this wrapper's agent (all related decisions)
     */
    getProvenanceChain(agentId?: string, limit?: number): Promise<AIDecisionRecord[]>;
    /**
     * Get JumpCode storage statistics
     */
    getJumpCodeStats(): Promise<{
        totalDecisions: number;
        totalCost: number;
        byProvider: Record<string, number>;
        byAgent: Record<string, number>;
    }>;
    /**
     * Abstract method - must be implemented by provider-specific wrappers
     */
    protected abstract executeAICall(request: AIRequest): Promise<AIResponse>;
    /**
     * Get statistics from all safety mechanisms
     */
    getStats(): {
        rateLimit: {
            callsLastHour: number;
            callsLastMinute: number;
            remainingHourly: number;
            remainingMinute: number;
        };
        recursion: {
            totalAgents: number;
            maxDepth: number;
            averageDepth: number;
            totalCalls: number;
        };
        circuitBreaker: Map<string, import("../safety/circuit-breaker.js").CircuitBreakerStats>;
        cost: import("../safety/cost-monitor.js").CostStats;
    };
    /**
     * Reset all safety mechanisms
     */
    reset(agentId?: string): void;
}
//# sourceMappingURL=base-wrapper.d.ts.map