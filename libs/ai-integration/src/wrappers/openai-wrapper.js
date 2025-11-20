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
exports.OpenAIWrapper = void 0;
const base_wrapper_js_1 = require("./base-wrapper.js");
const openai_1 = __importDefault(require("openai"));
/**
 * OpenAI Wrapper
 *
 * Integrates GPT-4/GPT-4 Turbo models with FORGE safety infrastructure.
 *
 * Supported Models:
 * - gpt-4-turbo (default, latest)
 * - gpt-4
 * - gpt-3.5-turbo
 *
 * Safety Features:
 * - All 7 safety mechanisms from Phase 1
 * - <100ms safety check latency
 * - T-Code storage for every decision
 * - Ed25519 cryptographic signing
 * - USA contract pre-validation
 *
 * OpenAI Pricing (2025):
 * - GPT-4 Turbo: $10/MTok input, $30/MTok output
 * - GPT-4: $30/MTok input, $60/MTok output
 * - GPT-3.5 Turbo: $0.50/MTok input, $1.50/MTok output
 */
const capabilities_js_1 = require("./openai/capabilities.js");
class OpenAIWrapper extends base_wrapper_js_1.BaseAIWrapper {
    advanced;
    reasoning;
    specialized;
    client = null;
    mockMode = false;
    constructor(config) {
        super({
            ...config,
            provider: 'openai',
            model: config.model || 'gpt-4-turbo',
            apiKey: config.apiKey || '',
        });
        // Try to initialize OpenAI client
        this.initializeClient();
        // Initialize capabilities
        if (this.client) {
            this.advanced = new capabilities_js_1.OpenAIAdvancedCapabilities(this.client);
            this.reasoning = new capabilities_js_1.OpenAIReasoningCapabilities(this.client);
            this.specialized = new capabilities_js_1.OpenAISpecializedCapabilities(this.client);
        }
        else {
            throw new Error('[OpenAIWrapper] Cannot initialize capabilities without client');
        }
    }
    /**
     * Initialize OpenAI SDK client (synchronous)
     */
    initializeClient() {
        if (!this.config.apiKey) {
            throw new Error('[OpenAIWrapper] OPENAI_API_KEY is required. Set it in .env file.');
        }
        try {
            // Direct import (no longer async)
            this.client = new openai_1.default({
                apiKey: this.config.apiKey,
            });
            console.log('[OpenAIWrapper] ✅ Connected to OpenAI API (GPT-4 Turbo)');
        }
        catch (error) {
            throw new Error(`[OpenAIWrapper] Failed to initialize OpenAI SDK: ${error instanceof Error ? error.message : error}`);
        }
    }
    /**
     * Execute AI call with error handling and retry logic
     */
    async executeAICall(request) {
        if (!this.client) {
            throw new Error('[OpenAIWrapper] Client not initialized. API key may be missing.');
        }
        const startTime = Date.now();
        let attempt = 0;
        const maxAttempts = 3;
        const baseDelay = 1000;
        while (attempt < maxAttempts) {
            try {
                const response = await this.client.chat.completions.create({
                    model: request.model || this.config.model || 'gpt-4-turbo',
                    messages: [
                        {
                            role: 'user',
                            content: request.prompt,
                        },
                    ],
                    max_tokens: request.maxTokens || 4000,
                    temperature: request.temperature || 0.7,
                });
                // Calculate cost based on model pricing
                const cost = this.calculateCost(response.model, response.usage.prompt_tokens, response.usage.completion_tokens);
                // Log telemetry
                console.info('[OpenAIWrapper] API call successful', {
                    model: response.model,
                    tokens: response.usage.total_tokens,
                    cost,
                    duration: Date.now() - startTime,
                });
                return {
                    content: response.choices[0]?.message?.content || '',
                    model: response.model,
                    usage: {
                        promptTokens: response.usage.prompt_tokens,
                        completionTokens: response.usage.completion_tokens,
                        totalTokens: response.usage.total_tokens,
                    },
                    cost,
                    requestId: request.requestId,
                    timestamp: Date.now(),
                };
            }
            catch (error) {
                attempt++;
                const isRetryable = this.isRetryableError(error);
                console.warn('[OpenAIWrapper] API call failed', {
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
        throw new Error('[OpenAIWrapper] Max retry attempts exceeded');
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
     * Calculate cost based on OpenAI pricing (2025)
     */
    calculateCost(model, inputTokens, outputTokens) {
        const pricing = {
            'gpt-4-turbo': { input: 0.01, output: 0.03 }, // $10/$30 per MTok
            'gpt-4': { input: 0.03, output: 0.06 }, // $30/$60 per MTok
            'gpt-3.5-turbo': { input: 0.0005, output: 0.0015 }, // $0.50/$1.50 per MTok
        };
        const modelPricing = pricing[model] || pricing['gpt-4-turbo'];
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
     * Get available GPT models
     */
    static getAvailableModels() {
        return [
            'gpt-4-turbo', // Latest, recommended
            'gpt-4', // Most capable
            'gpt-3.5-turbo', // Fast and economical
        ];
    }
    /**
     * Get model information
     */
    static getModelInfo(model) {
        const models = {
            'gpt-4-turbo': {
                name: 'GPT-4 Turbo',
                contextWindow: 128000,
                inputPricing: '$10/MTok',
                outputPricing: '$30/MTok',
                description: 'Latest GPT-4 model, best balance of performance and cost',
            },
            'gpt-4': {
                name: 'GPT-4',
                contextWindow: 8192,
                inputPricing: '$30/MTok',
                outputPricing: '$60/MTok',
                description: 'Original GPT-4, most capable for complex reasoning',
            },
            'gpt-3.5-turbo': {
                name: 'GPT-3.5 Turbo',
                contextWindow: 16385,
                inputPricing: '$0.50/MTok',
                outputPricing: '$1.50/MTok',
                description: 'Fast and economical for simpler tasks',
            },
        };
        return (models[model] || {
            name: 'Unknown Model',
            contextWindow: 8192,
            inputPricing: '$10/MTok',
            outputPricing: '$30/MTok',
            description: 'Model information not available',
        });
    }
}
exports.OpenAIWrapper = OpenAIWrapper;
//# sourceMappingURL=openai-wrapper.js.map