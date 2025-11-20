/**
 * Patent Pending - USPTO Application #63/873,812
 * Filed: September 1, 2025
 * T-Code and USA Contract Systems
 * © 2025 Gary O'Leary. All rights reserved.
 */
export interface AIRequest {
    prompt: string;
    context?: Record<string, unknown>;
    model?: string;
    temperature?: number;
    maxTokens?: number;
    agentId?: string;
    requestId: string;
    timestamp: number;
}
export interface AIResponse {
    content: string;
    model: string;
    usage: {
        promptTokens: number;
        completionTokens: number;
        totalTokens: number;
    };
    cost: number;
    requestId: string;
    timestamp: number;
    tcodeHash?: string;
    jumpCodeUri?: string;
    jumpCodeHash?: string;
    signature?: string;
    publicKey?: string;
}
export interface USAContract {
    must_not: string[];
    must?: string[];
    limits?: {
        max_tokens?: number;
        max_temperature?: number;
        max_api_calls_per_hour?: number;
        max_cost_per_day?: number;
    };
}
export interface ValidationResult {
    passed: boolean;
    reason?: string;
    violations?: string[];
    timestamp: number;
    latency?: number;
    validationReport?: any;
}
export interface TCodeReceipt {
    hash: string;
    uri: string;
    timestamp: number;
    size: number;
}
export interface SafetyMetrics {
    rateLimitViolations: number;
    recursionDetections: number;
    circuitBreakerTrips: number;
    costAlertsTriggered: number;
    harmfulPromptsBlocked: number;
    totalRequests: number;
    successfulRequests: number;
    failedRequests: number;
}
export interface ConnectionPoolConfig {
    maxConnections: number;
    minConnections?: number;
    acquireTimeout?: number;
    idleTimeout?: number;
    provider: 'anthropic' | 'openai';
}
export interface CircuitBreakerState {
    state: 'closed' | 'open' | 'half-open';
    failures: number;
    lastFailureTime?: number;
    nextRetryTime?: number;
}
export interface RateLimitConfig {
    maxCallsPerHour: number;
    maxCallsPerMinute?: number;
    agentId?: string;
}
export interface CostConfig {
    alertThreshold: number;
    cutoffThreshold: number;
    dailyBudget?: number;
}
export interface RecursionGuardConfig {
    maxDepth: number;
    enableHashing?: boolean;
}
export declare class AIIntegrationError extends Error {
    code: string;
    details?: Record<string, unknown> | undefined;
    constructor(message: string, code: string, details?: Record<string, unknown> | undefined);
}
export declare class RateLimitError extends AIIntegrationError {
    constructor(message: string, details?: Record<string, unknown>);
}
export declare class RecursionError extends AIIntegrationError {
    constructor(message: string, details?: Record<string, unknown>);
}
export declare class CircuitBreakerError extends AIIntegrationError {
    constructor(message: string, details?: Record<string, unknown>);
}
export declare class CostLimitError extends AIIntegrationError {
    constructor(message: string, details?: Record<string, unknown>);
}
export declare class ContractViolationError extends AIIntegrationError {
    constructor(message: string, details?: Record<string, unknown>);
}
//# sourceMappingURL=index.d.ts.map