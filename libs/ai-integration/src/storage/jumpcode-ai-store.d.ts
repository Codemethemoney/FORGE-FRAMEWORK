/**
 * Patent Pending - USPTO Application #63/873,812
 * Filed: September 1, 2025
 * T-Code and USA Contract Systems
 * © 2025 Gary O'Leary. All rights reserved.
 */
/**
 * JumpCode AI Decision Storage
 *
 * Stores AI decisions with content-addressable retrieval and cryptographic signing.
 * Integrates with FORGE JumpCode system for <8ms retrieval guarantees.
 *
 * Features:
 * - Content-addressable storage via JumpCode
 * - Ed25519 cryptographic signing
 * - <8ms retrieval (p99 latency)
 * - Provenance chain tracking
 * - Deduplication via content hashing
 * - Query interface for audit trails
 */
import type { AIRequest, AIResponse } from '../types/index.js';
import type { SafetyCheckResult } from '../wrappers/base-wrapper.js';
export interface AIDecisionRecord {
    id: string;
    requestId: string;
    agentId: string;
    timestamp: number;
    prompt: string;
    context?: Record<string, unknown>;
    model: string;
    provider: string;
    response: string;
    usage: {
        promptTokens: number;
        completionTokens: number;
        totalTokens: number;
    };
    cost: number;
    safetyChecks?: SafetyCheckResult;
    jumpCodeUri?: string;
    jumpCodeHash?: string;
    signature?: string;
    publicKey?: string;
    contract?: {
        id: string;
        version: string;
        hash: string;
        signature: string;
        publicKey: string;
        validationResult: {
            passed: boolean;
            score?: number;
            violations?: string[];
            latency?: number;
        };
        enforcedAt: string;
    };
}
export interface JumpCodeStoreConfig {
    basePath?: string;
    enableSigning?: boolean;
    enableCache?: boolean;
    maxCacheSize?: number;
}
export interface QueryFilters {
    agentId?: string;
    model?: string;
    provider?: string;
    startTime?: number;
    endTime?: number;
    minCost?: number;
    maxCost?: number;
    limit?: number;
}
/**
 * JumpCode AI Decision Store
 *
 * Production-ready storage layer for AI decisions using JumpCode.
 * Replaces mock T-Code implementation with real content-addressable storage.
 */
export declare class JumpCodeAIStore {
    private signer?;
    private cache;
    private config;
    private keyPairReady;
    private storage;
    private storageReady;
    private index;
    constructor(config?: JumpCodeStoreConfig);
    /**
     * Initialize T-Code storage with disk backend
     */
    private initializeStorage;
    /**
     * Store an AI decision with JumpCode indexing and optional Ed25519 signing
     */
    store(request: AIRequest, response: AIResponse, safetyChecks?: SafetyCheckResult): Promise<{
        uri: string;
        hash: string;
        signature?: string;
        publicKey?: string;
    }>;
    /**
     * Retrieve a decision by URI or hash
     * Target: <8ms p99 latency
     */
    retrieve(uriOrHash: string, verifySignature?: boolean): Promise<AIDecisionRecord>;
    /**
     * Query decisions with filters (for audit trails)
     * Uses secondary index for efficient filtering, then loads from storage
     */
    query(filters: QueryFilters): Promise<AIDecisionRecord[]>;
    /**
     * Get provenance chain for an agent (all related decisions)
     */
    getProvenanceChain(agentId: string, limit?: number): Promise<AIDecisionRecord[]>;
    /**
     * Get statistics for monitoring
     * Uses secondary index for efficient aggregation
     */
    getStats(): Promise<{
        totalDecisions: number;
        totalCost: number;
        byProvider: Record<string, number>;
        byAgent: Record<string, number>;
    }>;
    /**
     * Clear cache (for testing or memory management)
     */
    clearCache(): void;
    /**
     * Generate content hash for decision (content-addressable)
     * Uses BLAKE3 for T-Code system compatibility and hardware acceleration
     */
    private generateContentHash;
}
//# sourceMappingURL=jumpcode-ai-store.d.ts.map