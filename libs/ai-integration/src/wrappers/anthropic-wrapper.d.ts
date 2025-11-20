/**
 * Patent Pending - USPTO Application #63/873,812
 * Filed: September 1, 2025
 * T-Code and USA Contract Systems
 * © 2025 Gary O'Leary. All rights reserved.
 */
import { BaseAIWrapper, BaseWrapperConfig } from './base-wrapper.js';
import { AIRequest, AIResponse } from '../types/index.js';
import type { AdvancedCapabilities, ReasoningCapabilities, SpecializedCapabilities } from '../capabilities/index.js';
export declare class AnthropicWrapper extends BaseAIWrapper {
    readonly advanced: AdvancedCapabilities;
    readonly reasoning: ReasoningCapabilities;
    readonly specialized: SpecializedCapabilities;
    private client;
    private mockMode;
    constructor(config: Omit<BaseWrapperConfig, 'provider'> & {
        apiKey?: string;
    });
    /**
     * Initialize Anthropic SDK client
     */
    private initializeClient;
    /**
     * Execute AI call with error handling and retry logic
     */
    protected executeAICall(request: AIRequest): Promise<AIResponse>;
    /**
     * Check if error is retryable
     */
    private isRetryableError;
    /**
     * Calculate cost based on Anthropic pricing (2025)
     */
    private calculateCost;
    /**
     * Check if wrapper is in mock mode
     */
    isMockMode(): boolean;
    /**
     * Get available Claude models
     */
    static getAvailableModels(): string[];
    /**
     * Get model information
     */
    static getModelInfo(model: string): {
        name: string;
        contextWindow: number;
        inputPricing: string;
        outputPricing: string;
        description: string;
    };
}
//# sourceMappingURL=anthropic-wrapper.d.ts.map