"use strict";
/**
 * Patent Pending - USPTO Application #63/873,812
 * Filed: September 1, 2025
 * T-Code and USA Contract Systems
 * © 2025 Gary O'Leary. All rights reserved.
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AnthropicWrapper = void 0;
const base_wrapper_js_1 = require("./base-wrapper.js");
const sdk_1 = __importDefault(require("@anthropic-ai/sdk"));
/**
 * Anthropic AI Wrapper
 *
 * Integrates Claude 3.5 Sonnet/Opus models with FORGE safety infrastructure.
 *
 * Supported Models:
 * - claude-3-5-sonnet-20241022 (default, latest)
 * - claude-3-opus-20240229
 * - claude-3-sonnet-20240229
 *
 * Safety Features:
 * - All 7 safety mechanisms from Phase 1
 * - <100ms safety check latency
 * - T-Code storage for every decision
 * - Ed25519 cryptographic signing
 * - USA contract pre-validation
 *
 * Anthropic Pricing (2025):
 * - Claude 3.5 Sonnet: $3/MTok input, $15/MTok output
 * - Claude 3 Opus: $15/MTok input, $75/MTok output
 */
const capabilities_js_1 = require("./anthropic/capabilities.js");
class AnthropicWrapper extends base_wrapper_js_1.BaseAIWrapper {
    advanced;
    reasoning;
    specialized;
    client = null;
    mockMode = false;
    constructor(config) {
        super({
            ...config,
            provider: 'anthropic',
            model: config.model || 'claude-3-5-sonnet-20241022',
            apiKey: config.apiKey || '',
        });
        // Try to initialize Anthropic client
        this.initializeClient();
        // Initialize capabilities
        if (this.client) {
            this.advanced = new capabilities_js_1.AnthropicAdvancedCapabilities(this.client);
            this.reasoning = new capabilities_js_1.AnthropicReasoningCapabilities(this.client);
            this.specialized = new capabilities_js_1.AnthropicSpecializedCapabilities(this.client);
        }
        else {
            throw new Error('[AnthropicWrapper] Cannot initialize capabilities without client');
        }
    }
    /**
     * Initialize Anthropic SDK client
     */
    initializeClient() {
        if (!this.config.apiKey) {
            throw new Error('[AnthropicWrapper] ANTHROPIC_API_KEY is required. Set it in .env file.');
        }
        try {
            this.client = new sdk_1.default({
                apiKey: this.config.apiKey,
            });
            console.log('[AnthropicWrapper] ✅ Connected to Anthropic API (Claude 3.5 Sonnet)');
        }
        catch (error) {
            throw new Error(`[AnthropicWrapper] Failed to initialize Anthropic SDK: ${error instanceof Error ? error.message : error}`);
        }
    }
    /**
     * Execute AI call with error handling and retry logic
     */
    async executeAICall(request) {
        if (!this.client) {
            throw new Error('[AnthropicWrapper] Client not initialized. API key may be missing.');
        }
        const startTime = Date.now();
        let attempt = 0;
        const maxAttempts = 3;
        const baseDelay = 1000;
        while (attempt < maxAttempts) {
            try {
                const response = await this.client.messages.create({
                    model: request.model || this.config.model || 'claude-3-5-sonnet-20241022',
                    max_tokens: request.maxTokens || 4000,
                    temperature: request.temperature || 0.7,
                    messages: [
                        {
                            role: 'user',
                            content: request.prompt,
                        },
                    ],
                });
                // Calculate cost based on model pricing
                const cost = this.calculateCost(response.model, response.usage.input_tokens, response.usage.output_tokens);
                // Log telemetry
                console.info('[AnthropicWrapper] API call successful', {
                    model: response.model,
                    tokens: response.usage.input_tokens + response.usage.output_tokens,
                    cost,
                    duration: Date.now() - startTime,
                });
                return {
                    content: response.content[0]?.text || '',
                    model: response.model,
                    usage: {
                        promptTokens: response.usage.input_tokens,
                        completionTokens: response.usage.output_tokens,
                        totalTokens: response.usage.input_tokens + response.usage.output_tokens,
                    },
                    cost,
                    requestId: request.requestId,
                    timestamp: Date.now(),
                };
            }
            catch (error) {
                attempt++;
                const isRetryable = this.isRetryableError(error);
                console.warn('[AnthropicWrapper] API call failed', {
                    attempt,
                    error: error instanceof Error ? error.message : String(error),
                    retryable: isRetryable,
                });
                if (!isRetryable || attempt >= maxAttempts) {
                    throw error;
                }
                // Exponential backoff with jitter
                const delay = Math.min(baseDelay * Math.pow(2, attempt - 1) + Math.random() * 1000, 10000);
                await new Promise(resolve => setTimeout(resolve, delay));
            }
        }
        throw new Error('[AnthropicWrapper] Max retry attempts exceeded');
    }
    /**
     * Check if error is retryable
     */
    isRetryableError(error) {
        if (!(error instanceof Error))
            return false;
        // Rate limits
        if (error.message.includes('rate_limit'))
            return true;
        if (error.message.includes('capacity'))
            return true;
        // Temporary server errors
        if (error.message.includes('server_error'))
            return true;
        if (error.message.includes('internal_error'))
            return true;
        // Network/timeout errors
        if (error.message.includes('timeout'))
            return true;
        if (error.message.includes('network'))
            return true;
        if (error.message.includes('econnreset'))
            return true;
        return false;
    }
    /**
     * Calculate cost based on Anthropic pricing (2025)
     */
    calculateCost(model, inputTokens, outputTokens) {
        const pricing = {
            'claude-3-5-sonnet-20241022': { input: 0.003, output: 0.015 }, // $3/$15 per MTok
            'claude-3-opus-20240229': { input: 0.015, output: 0.075 }, // $15/$75 per MTok
            'claude-3-sonnet-20240229': { input: 0.003, output: 0.015 },
        };
        const modelPricing = pricing[model] || pricing['claude-3-5-sonnet-20241022'];
        const inputCost = (inputTokens / 1000) * modelPricing.input;
        const outputCost = (outputTokens / 1000) * modelPricing.output;
        return inputCost + outputCost;
    }
    /**
     * Check if wrapper is in mock mode
     */
    isMockMode() {
        return this.mockMode;
    }
    /**
     * Get available Claude models
     */
    static getAvailableModels() {
        return [
            'claude-3-5-sonnet-20241022', // Latest, recommended
            'claude-3-opus-20240229', // Most capable
            'claude-3-sonnet-20240229', // Balanced
        ];
    }
    /**
     * Get model information
     */
    static getModelInfo(model) {
        const models = {
            'claude-3-5-sonnet-20241022': {
                name: 'Claude 3.5 Sonnet',
                contextWindow: 200000,
                inputPricing: '$3/MTok',
                outputPricing: '$15/MTok',
                description: 'Latest model, best balance of intelligence, speed, and cost',
            },
            'claude-3-opus-20240229': {
                name: 'Claude 3 Opus',
                contextWindow: 200000,
                inputPricing: '$15/MTok',
                outputPricing: '$75/MTok',
                description: 'Most capable model for complex tasks',
            },
            'claude-3-sonnet-20240229': {
                name: 'Claude 3 Sonnet',
                contextWindow: 200000,
                inputPricing: '$3/MTok',
                outputPricing: '$15/MTok',
                description: 'Balanced performance and cost',
            },
        };
        return (models[model] || {
            name: 'Unknown Model',
            contextWindow: 200000,
            inputPricing: '$3/MTok',
            outputPricing: '$15/MTok',
            description: 'Model information not available',
        });
    }
}
exports.AnthropicWrapper = AnthropicWrapper;
//# sourceMappingURL=anthropic-wrapper.js.map