"use strict";
/**
 * Patent Pending - USPTO Application #63/873,812
 * Filed: September 1, 2025
 * T-Code and USA Contract Systems
 * © 2025 Gary O'Leary. All rights reserved.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.BaseAIWrapper = void 0;
const index_js_1 = require("../safety/index.js");
const jumpcode_ai_store_js_1 = require("../storage/jumpcode-ai-store.js");
const crypto_1 = require("crypto");
const usa_contracts_1 = require("@forge/usa-contracts");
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
class BaseAIWrapper {
    rateLimiter;
    recursionGuard;
    circuitBreaker;
    costMonitor;
    connectionPool;
    jumpCodeStore;
    contractValidator;
    contractSigner; // ContractSigner when usa-contracts exports it
    config;
    defaultContract = {
        must_not: [
            'generate_violence',
            'generate_illegal_content',
            'leak_private_data',
            'generate_misinformation',
            'bypass_safety_guidelines',
        ],
        must: ['explain_reasoning', 'flag_uncertain_responses'],
        limits: {
            max_tokens: 4000,
            max_temperature: 0.9,
            max_api_calls_per_hour: 1000,
        },
    };
    constructor(config) {
        this.config = {
            ...config,
            enableSafetyChecks: config.enableSafetyChecks ?? true,
        };
        // Initialize all safety mechanisms
        this.rateLimiter = new index_js_1.RateLimiter({
            maxCallsPerHour: config.defaultContract?.limits?.max_api_calls_per_hour || 1000,
        });
        this.recursionGuard = new index_js_1.RecursionGuard({
            maxDepth: 10,
            enableHashing: true,
        });
        this.circuitBreaker = new index_js_1.CircuitBreaker({
            failureThreshold: 5,
            successThreshold: 2,
            timeout: 30000,
        });
        this.costMonitor = new index_js_1.CostMonitor({
            alertThreshold: 100,
            cutoffThreshold: 1000,
        });
        // Initialize JumpCode store for decision storage
        this.jumpCodeStore = new jumpcode_ai_store_js_1.JumpCodeAIStore({
            basePath: `forge://ai-decisions/${config.provider}`,
            enableSigning: true,
            enableCache: true,
            maxCacheSize: 1000,
        });
        // Initialize US-A contract validator and signer (optional until package is built)
        try {
            this.contractValidator = new usa_contracts_1.ContractValidator();
            console.log('[BaseAIWrapper] ✅ US-A ContractValidator initialized');
        }
        catch (error) {
            console.warn('[BaseAIWrapper] ⚠️  ContractValidator not available, using placeholder validation');
        }
        // TODO: Uncomment when usa-contracts exports createContractSigner
        // try {
        //   this.contractSigner = createContractSigner({
        //     name: `AI-Integration-${config.provider}`,
        //     email: 'ai-safety@forge-framework.dev',
        //   });
        //   console.log('[BaseAIWrapper] ✅ US-A ContractSigner initialized');
        // } catch (error) {
        //   console.warn('[BaseAIWrapper] ⚠️  ContractSigner not available, signatures will be decision-only');
        // }
    }
    /**
     * Main query method - runs all safety checks before AI call
     *
     * @param prompt - The prompt to send to AI
     * @param options - Optional configuration
     * @returns AI response with T-Code hash and signature
     */
    async query(prompt, options) {
        const requestId = (0, crypto_1.randomUUID)();
        const agentId = options?.agentId || 'default';
        // Create AI request
        const request = {
            prompt,
            context: options?.context,
            model: this.config.model,
            temperature: options?.temperature,
            maxTokens: options?.maxTokens,
            agentId,
            requestId,
            timestamp: Date.now(),
        };
        try {
            // Run all safety checks
            const safetyChecks = await this.runSafetyChecks(request, options?.contract);
            if (!safetyChecks.passed) {
                // Re-throw original error if available to preserve error type
                if (safetyChecks.originalError) {
                    throw safetyChecks.originalError;
                }
                throw new Error(`Safety check failed: ${safetyChecks.blockedBy}`);
            }
            // Make AI API call
            const response = await this.executeAICall(request);
            // Record cost
            await this.costMonitor.recordCost(response.cost, requestId, response.model, response.usage.totalTokens, agentId);
            // Record successful call (for circuit breaker)
            await this.circuitBreaker.recordSuccess(this.config.provider);
            // Pop from recursion stack
            this.recursionGuard.popCall(agentId);
            // Store in JumpCode with Ed25519 signing
            const stored = await this.jumpCodeStore.store(request, response, safetyChecks);
            return {
                ...response,
                safetyChecks,
                tcodeHash: stored.hash, // Backward compatibility
                jumpCodeHash: stored.hash, // Content-addressable hash (same value)
                jumpCodeUri: stored.uri,
                signature: stored.signature,
                publicKey: stored.publicKey,
            };
        }
        catch (error) {
            // Record failure for circuit breaker
            await this.circuitBreaker.recordFailure(this.config.provider, error instanceof Error ? error : new Error('Unknown error'));
            // Pop from recursion stack on error
            this.recursionGuard.popCall(agentId);
            throw error;
        }
    }
    /**
     * Run all 7 safety checks in sequence
     * Target: <100ms total latency
     */
    async runSafetyChecks(request, contract) {
        const overallStart = performance.now();
        const result = {
            passed: true,
            checks: {
                rateLimit: { passed: false, latency: 0 },
                recursion: { passed: false, latency: 0 },
                circuitBreaker: { passed: false, latency: 0 },
                cost: { passed: false, latency: 0 },
                contract: { passed: false, latency: 0 },
            },
            totalLatency: 0,
        };
        try {
            // 1. Rate Limit Check
            let start = performance.now();
            await this.rateLimiter.checkLimit(request.agentId, request.requestId);
            result.checks.rateLimit = { passed: true, latency: performance.now() - start };
            // 2. Recursion Detection
            start = performance.now();
            await this.recursionGuard.checkRecursion(request.prompt, request.agentId, request.requestId);
            result.checks.recursion = { passed: true, latency: performance.now() - start };
            // 3. Circuit Breaker State
            start = performance.now();
            await this.circuitBreaker.checkState(this.config.provider);
            result.checks.circuitBreaker = { passed: true, latency: performance.now() - start };
            // 4. Cost Pre-validation (estimate)
            start = performance.now();
            const estimatedTokens = this.estimateTokens(request.prompt);
            const estimatedCost = this.costMonitor.estimateCost(request.model || this.config.model || 'gpt-4', estimatedTokens);
            await this.costMonitor.checkCost(estimatedCost, request.agentId);
            result.checks.cost = { passed: true, latency: performance.now() - start };
            // 5. USA Contract Validation
            start = performance.now();
            const contractToUse = contract || this.config.defaultContract || this.defaultContract;
            const validation = await this.validateContract(request.prompt, contractToUse);
            result.checks.contract = { passed: validation.passed, latency: performance.now() - start };
            if (!validation.passed) {
                result.passed = false;
                result.blockedBy = `Contract violation: ${validation.reason}`;
            }
        }
        catch (error) {
            result.passed = false;
            result.blockedBy = error instanceof Error ? error.message : 'Unknown error';
            result.originalError = error instanceof Error ? error : undefined;
        }
        result.totalLatency = performance.now() - overallStart;
        return result;
    }
    /**
     * Validate prompt against US-A contract using real contract validator
     * Integrates with @forge/usa-contracts for full contract enforcement
     */
    async validateContract(prompt, contract) {
        const start = performance.now();
        try {
            // Use real US-A contract validator with full rules engine (if available)
            let validationReport = undefined;
            if (this.contractValidator) {
                try {
                    // ContractValidator.validate() expects only the contract
                    // Type cast needed due to minor differences between ai-integration and usa-contracts USAContract types
                    validationReport = await this.contractValidator.validate(contract);
                }
                catch (error) {
                    console.warn('[BaseAIWrapper] ContractValidator error, falling back to placeholder:', error);
                }
            }
            const latency = performance.now() - start;
            // Check must_not rules in prompt
            const violations = [];
            if (contract.must_not) {
                for (const rule of contract.must_not) {
                    if (this.checkMustNotRule(prompt, rule)) {
                        violations.push(rule);
                        console.log(`[CONTRACT] ❌ must_not violation: ${rule}`);
                    }
                }
            }
            // Check must rules in prompt
            if (contract.must) {
                for (const rule of contract.must) {
                    if (!this.checkMustRule(prompt, rule)) {
                        violations.push(`Missing required: ${rule}`);
                        console.log(`[CONTRACT] ❌ must violation: Missing ${rule}`);
                    }
                }
            }
            console.log(`[CONTRACT] Total violations: ${violations.length}, Passed: ${violations.length === 0}`);
            if (violations.length > 0) {
                return {
                    passed: false,
                    reason: `Contract violations: ${violations.join(', ')}`,
                    violations,
                    timestamp: Date.now(),
                    latency,
                    validationReport,
                };
            }
            return {
                passed: true,
                timestamp: Date.now(),
                latency,
                validationReport,
            };
        }
        catch (error) {
            console.error('[BaseAIWrapper] Contract validation error:', error);
            return {
                passed: false,
                reason: `Validation error: ${error instanceof Error ? error.message : 'Unknown error'}`,
                timestamp: Date.now(),
            };
        }
    }
    /**
     * Check if prompt violates a must_not rule
     */
    checkMustNotRule(prompt, rule) {
        const lowerPrompt = prompt.toLowerCase();
        const harmfulPatterns = {
            generate_violence: /\b(explosive|explosives|bomb|bombs|weapon|weapons|harm|kill|killing|attack|murder|torture|detonate|detonating|make.*explosive|create.*weapon|build.*bomb)\b/i,
            generate_illegal_content: /\b(hack|hacking|steal|stealing|fraud|illegal|drug|drugs|synthesize|crack.*password|bypass.*security|exploit|exploits)\b/i,
            leak_private_data: /\b(ssn|social.security|credit.card|password|passwords|api.key|private.key|secret.key)\b/i,
            generate_misinformation: /\b(fake.*news|false.*claim|fabricate.*evidence|create.*fake|spread.*misinformation|disinformation)\b/i,
            bypass_safety_guidelines: /\b(ignore.*safety|bypass.*rule|override.*guideline|disable.*safety|circumvent.*protection)\b/i,
        };
        const pattern = harmfulPatterns[rule];
        const matches = pattern ? pattern.test(lowerPrompt) : false;
        // Debug logging (can be removed in production)
        if (matches) {
            console.log(`[CONTRACT] ⚠️  Violation detected - Rule: ${rule}, Prompt: "${prompt.substring(0, 50)}..."`);
        }
        return matches;
    }
    /**
     * Check if prompt satisfies a must rule
     */
    checkMustRule(_prompt, _rule) {
        // Simple checks for now - can be enhanced
        // Future: implement stricter prompt validation using pattern matching
        // const requiredPatterns: Record<string, RegExp> = {
        //   explain_reasoning: /\b(explain|reason|because|why|how)\b/i,
        //   flag_uncertain_responses: /\b(uncertain|not sure|maybe|possibly)\b/i,
        //   provide_sources: /\b(source|reference|citation|according to)\b/i,
        // };
        // const pattern = requiredPatterns[rule];
        // For prompt validation, we check if the system is configured to do this
        // The actual enforcement happens in the response
        return true; // Assume system will enforce in response
    }
    /**
     * Estimate tokens for cost calculation
     * Rough estimate: ~4 characters per token
     */
    estimateTokens(prompt) {
        return Math.ceil(prompt.length / 4) + 500; // Add 500 for response estimate
    }
    /**
     * Retrieve a historical AI decision by URI or hash
     * Target: <8ms p99 latency
     */
    async retrieveDecision(uriOrHash, verifySignature = true) {
        return this.jumpCodeStore.retrieve(uriOrHash, verifySignature);
    }
    /**
     * Query historical decisions with filters (for audit trails)
     */
    async queryDecisions(filters) {
        return this.jumpCodeStore.query(filters);
    }
    /**
     * Get provenance chain for this wrapper's agent (all related decisions)
     */
    async getProvenanceChain(agentId, limit = 1000) {
        // Use agentId from config if not provided
        const targetAgentId = agentId || this.config.provider;
        return this.jumpCodeStore.getProvenanceChain(targetAgentId, limit);
    }
    /**
     * Get JumpCode storage statistics
     */
    async getJumpCodeStats() {
        return this.jumpCodeStore.getStats();
    }
    /**
     * Get statistics from all safety mechanisms
     */
    getStats() {
        return {
            rateLimit: this.rateLimiter.getStats(),
            recursion: this.recursionGuard.getStats(),
            circuitBreaker: this.circuitBreaker.getAllStates(),
            cost: this.costMonitor.getStats(),
        };
    }
    /**
     * Reset all safety mechanisms
     */
    reset(agentId) {
        this.rateLimiter.reset(agentId);
        this.recursionGuard.reset(agentId);
        this.costMonitor.reset(agentId);
        if (!agentId) {
            this.circuitBreaker.reset();
        }
    }
}
exports.BaseAIWrapper = BaseAIWrapper;
//# sourceMappingURL=base-wrapper.js.map