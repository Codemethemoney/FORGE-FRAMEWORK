"use strict";
/**
 * Validation Rules Engine
 * Manages validation rules with parallel execution and priority handling
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.ValidationRulesEngine = exports.RulePriority = void 0;
const events_1 = require("events");
/**
 * Rule priority levels
 */
var RulePriority;
(function (RulePriority) {
    RulePriority[RulePriority["CRITICAL"] = 0] = "CRITICAL";
    RulePriority[RulePriority["HIGH"] = 1] = "HIGH";
    RulePriority[RulePriority["MEDIUM"] = 2] = "MEDIUM";
    RulePriority[RulePriority["LOW"] = 3] = "LOW";
})(RulePriority || (exports.RulePriority = RulePriority = {}));
/**
 * Validation Rules Engine
 * Advanced rule management and execution
 */
class ValidationRulesEngine extends events_1.EventEmitter {
    rules = new Map();
    ruleSets = new Map();
    executionHistory = [];
    customValidators = new Map();
    constructor() {
        super();
        this.initializeDefaultRules();
        this.initializeDefaultRuleSets();
    }
    /**
     * Initialize default validation rules
     */
    initializeDefaultRules() {
        // Critical rules
        this.addRule({
            id: 'critical-structure',
            name: 'Critical Structure Validation',
            description: 'Ensures contract has valid structure',
            category: 'structure',
            severity: 'error',
            priority: RulePriority.CRITICAL,
            validate: (contract) => {
                const hasRequiredFields = !!(contract.metadata &&
                    contract.intent &&
                    contract.scope &&
                    contract.acceptanceCriteria);
                return {
                    passed: hasRequiredFields,
                    message: hasRequiredFields
                        ? 'Contract structure is valid'
                        : 'Contract missing critical fields',
                };
            },
        });
        // High priority rules
        this.addRule({
            id: 'high-security',
            name: 'Security Validation',
            description: 'Validates security requirements',
            category: 'compliance',
            severity: 'error',
            priority: RulePriority.HIGH,
            validate: (contract) => {
                if (!contract.compliance?.security) {
                    return {
                        passed: false,
                        message: 'No security compliance defined',
                        suggestions: ['Add security compliance configuration'],
                    };
                }
                const security = contract.compliance.security;
                const passed = security.auditEnabled === true &&
                    security.maxCritical === 0 &&
                    security.secretScanEnabled === true;
                return {
                    passed,
                    message: passed
                        ? 'Security requirements met'
                        : 'Security requirements not fully configured',
                };
            },
        });
        // Medium priority rules
        this.addRule({
            id: 'medium-performance',
            name: 'Performance Validation',
            description: 'Validates performance requirements',
            category: 'compliance',
            severity: 'warning',
            priority: RulePriority.MEDIUM,
            validate: (contract) => {
                if (!contract.compliance?.performance) {
                    return {
                        passed: true,
                        message: 'No performance requirements specified',
                    };
                }
                const perf = contract.compliance.performance;
                const issues = [];
                if (perf.maxLatency && perf.maxLatency > 1000) {
                    issues.push('Latency threshold may be too high');
                }
                if (perf.maxBuildTime && perf.maxBuildTime > 600) {
                    issues.push('Build time threshold may be too high');
                }
                return {
                    passed: issues.length === 0,
                    message: issues.length > 0
                        ? issues.join(', ')
                        : 'Performance requirements are reasonable',
                };
            },
        });
        // Low priority rules
        this.addRule({
            id: 'low-documentation',
            name: 'Documentation Check',
            description: 'Checks for documentation references',
            category: 'intent',
            severity: 'info',
            priority: RulePriority.LOW,
            validate: (contract) => {
                const hasExtensions = contract.extensions &&
                    contract.extensions.documentation;
                return {
                    passed: true,
                    message: hasExtensions
                        ? 'Documentation references found'
                        : 'Consider adding documentation references',
                };
            },
        });
    }
    /**
     * Initialize default rule sets
     */
    initializeDefaultRuleSets() {
        // Security rule set
        this.addRuleSet({
            id: 'security',
            name: 'Security Rules',
            description: 'Security-focused validation rules',
            enabled: true,
            rules: Array.from(this.rules.values()).filter(r => r.id.includes('security') || r.category === 'compliance'),
        });
        // Performance rule set
        this.addRuleSet({
            id: 'performance',
            name: 'Performance Rules',
            description: 'Performance-focused validation rules',
            enabled: true,
            rules: Array.from(this.rules.values()).filter(r => r.id.includes('performance')),
        });
        // Quick validation rule set
        this.addRuleSet({
            id: 'quick',
            name: 'Quick Validation',
            description: 'Fast validation for CI/CD',
            enabled: true,
            rules: Array.from(this.rules.values()).filter(r => r.priority === RulePriority.CRITICAL || r.priority === RulePriority.HIGH),
        });
    }
    /**
     * Add a validation rule
     */
    addRule(rule) {
        rule.enabled = rule.enabled ?? true;
        rule.priority = rule.priority ?? RulePriority.MEDIUM;
        rule.tags = rule.tags ?? [];
        rule.dependencies = rule.dependencies ?? [];
        rule.timeout = rule.timeout ?? 5000;
        this.rules.set(rule.id, rule);
        this.emit('ruleAdded', rule);
    }
    /**
     * Remove a validation rule
     */
    removeRule(ruleId) {
        const rule = this.rules.get(ruleId);
        if (!rule)
            return false;
        this.rules.delete(ruleId);
        this.emit('ruleRemoved', rule);
        return true;
    }
    /**
     * Add a rule set
     */
    addRuleSet(ruleSet) {
        this.ruleSets.set(ruleSet.id, ruleSet);
        this.emit('ruleSetAdded', ruleSet);
    }
    /**
     * Execute validation rules
     */
    async execute(contract, options = {}) {
        const startTime = Date.now();
        const results = [];
        // Filter rules based on options
        const rulesToExecute = this.filterRules(options);
        // Sort rules by priority
        const sortedRules = this.sortRulesByPriority(rulesToExecute);
        // Create execution context
        const context = {
            contract,
            previousResults: new Map(),
            metadata: {},
        };
        // Execute rules
        if (options.parallel) {
            await this.executeParallel(sortedRules, context, results, options);
        }
        else {
            await this.executeSequential(sortedRules, context, results, options);
        }
        // Generate report
        const report = this.generateReport(contract, results, Date.now() - startTime);
        // Store in history
        this.executionHistory.push(...results);
        // Emit completion event
        this.emit('validationComplete', report);
        return report;
    }
    /**
     * Execute rules in parallel
     */
    async executeParallel(rules, context, results, options) {
        const maxConcurrency = options.maxConcurrency ?? 10;
        const chunks = this.chunkArray(rules, maxConcurrency);
        for (const chunk of chunks) {
            const promises = chunk.map(rule => this.executeRule(rule, context, options));
            const chunkResults = await Promise.all(promises);
            results.push(...chunkResults);
            // Update context with results
            chunkResults.forEach(result => {
                context.previousResults.set(result.ruleId, result.result);
            });
            // Fail fast if needed
            if (options.failFast && chunkResults.some(r => !r.result.passed && r.error)) {
                break;
            }
        }
    }
    /**
     * Execute rules sequentially
     */
    async executeSequential(rules, context, results, options) {
        for (const rule of rules) {
            // Check dependencies
            if (!this.checkDependencies(rule, context)) {
                results.push({
                    ruleId: rule.id,
                    category: rule.category,
                    duration: 0,
                    result: {
                        passed: false,
                        message: 'Dependencies not met',
                    },
                });
                continue;
            }
            const result = await this.executeRule(rule, context, options);
            results.push(result);
            // Update context
            context.previousResults.set(result.ruleId, result.result);
            // Fail fast if needed
            if (options.failFast && !result.result.passed && rule.severity === 'error') {
                break;
            }
        }
    }
    /**
     * Execute a single rule
     */
    async executeRule(rule, context, options) {
        const startTime = Date.now();
        try {
            // Set timeout
            const timeout = options.timeout ?? rule.timeout ?? 5000;
            const timeoutPromise = new Promise((_, reject) => {
                setTimeout(() => reject(new Error('Rule execution timeout')), timeout);
            });
            // Execute rule
            const resultPromise = Promise.resolve(rule.validate(context.contract));
            const result = await Promise.race([resultPromise, timeoutPromise]);
            return {
                ruleId: rule.id,
                category: rule.category,
                duration: Date.now() - startTime,
                result,
            };
        }
        catch (error) {
            return {
                ruleId: rule.id,
                category: rule.category,
                duration: Date.now() - startTime,
                result: {
                    passed: false,
                    message: `Rule execution failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
                },
                error: error instanceof Error ? error : new Error('Unknown error'),
            };
        }
    }
    /**
     * Filter rules based on options
     */
    filterRules(options) {
        let rules = Array.from(this.rules.values()).filter(r => r.enabled !== false);
        // Filter by categories
        if (options.categories && options.categories.length > 0) {
            rules = rules.filter(r => options.categories.includes(r.category));
        }
        // Filter by severities
        if (options.severities && options.severities.length > 0) {
            rules = rules.filter(r => options.severities.includes(r.severity));
        }
        // Skip specific rules
        if (options.skipRules && options.skipRules.length > 0) {
            rules = rules.filter(r => !options.skipRules.includes(r.id));
        }
        // Only specific rules
        if (options.onlyRules && options.onlyRules.length > 0) {
            rules = rules.filter(r => options.onlyRules.includes(r.id));
        }
        return rules;
    }
    /**
     * Sort rules by priority
     */
    sortRulesByPriority(rules) {
        return rules.sort((a, b) => {
            const priorityDiff = (a.priority ?? RulePriority.MEDIUM) - (b.priority ?? RulePriority.MEDIUM);
            if (priorityDiff !== 0)
                return priorityDiff;
            // Secondary sort by severity
            const severityOrder = { error: 0, warning: 1, info: 2 };
            return severityOrder[a.severity] - severityOrder[b.severity];
        });
    }
    /**
     * Check rule dependencies
     */
    checkDependencies(rule, context) {
        if (!rule.dependencies || rule.dependencies.length === 0) {
            return true;
        }
        return rule.dependencies.every(depId => {
            const depResult = context.previousResults.get(depId);
            return depResult && depResult.passed;
        });
    }
    /**
     * Generate validation report
     */
    generateReport(contract, results, duration) {
        const summary = {
            totalRules: results.length,
            passed: results.filter(r => r.result.passed).length,
            failed: results.filter(r => !r.result.passed).length,
            errors: results.filter(r => !r.result.passed && this.rules.get(r.ruleId)?.severity === 'error').length,
            warnings: results.filter(r => !r.result.passed && this.rules.get(r.ruleId)?.severity === 'warning').length,
            info: results.filter(r => !r.result.passed && this.rules.get(r.ruleId)?.severity === 'info').length,
        };
        // Calculate categories
        const categories = {};
        results.forEach(result => {
            if (!categories[result.category]) {
                categories[result.category] = { total: 0, passed: 0, failed: 0 };
            }
            categories[result.category].total++;
            if (result.result.passed) {
                categories[result.category].passed++;
            }
            else {
                categories[result.category].failed++;
            }
        });
        // Collect suggestions
        const suggestions = new Set();
        results.forEach(result => {
            if (result.result.suggestions) {
                result.result.suggestions.forEach(s => suggestions.add(s));
            }
        });
        // Calculate score (0-100)
        const score = Math.round((summary.passed / summary.totalRules) * 100);
        return {
            contractId: contract.metadata.id,
            timestamp: new Date().toISOString(),
            summary,
            duration,
            categories,
            rules: results,
            suggestions: Array.from(suggestions),
            score,
        };
    }
    /**
     * Chunk array for parallel processing
     */
    chunkArray(array, size) {
        const chunks = [];
        for (let i = 0; i < array.length; i += size) {
            chunks.push(array.slice(i, i + size));
        }
        return chunks;
    }
    /**
     * Register custom validator function
     */
    registerCustomValidator(name, validator) {
        this.customValidators.set(name, validator);
        this.emit('customValidatorRegistered', name);
    }
    /**
     * Get custom validator
     */
    getCustomValidator(name) {
        return this.customValidators.get(name);
    }
    /**
     * Get execution history
     */
    getExecutionHistory(limit) {
        if (limit) {
            return this.executionHistory.slice(-limit);
        }
        return [...this.executionHistory];
    }
    /**
     * Clear execution history
     */
    clearHistory() {
        this.executionHistory = [];
        this.emit('historyClear');
    }
    /**
     * Get rule by ID
     */
    getRule(ruleId) {
        return this.rules.get(ruleId);
    }
    /**
     * Get all rules
     */
    getAllRules() {
        return Array.from(this.rules.values());
    }
    /**
     * Enable/disable rule
     */
    setRuleEnabled(ruleId, enabled) {
        const rule = this.rules.get(ruleId);
        if (!rule)
            return false;
        rule.enabled = enabled;
        this.emit('ruleToggled', { ruleId, enabled });
        return true;
    }
    /**
     * Get rule set
     */
    getRuleSet(setId) {
        return this.ruleSets.get(setId);
    }
    /**
     * Execute rule set
     */
    async executeRuleSet(contract, setId, options = {}) {
        const ruleSet = this.ruleSets.get(setId);
        if (!ruleSet || !ruleSet.enabled) {
            throw new Error(`Rule set '${setId}' not found or disabled`);
        }
        // Override rules with rule set rules
        options.onlyRules = ruleSet.rules.map(r => r.id);
        return this.execute(contract, options);
    }
    /**
     * Export rules to JSON
     */
    exportRules() {
        const rules = Array.from(this.rules.values()).map(rule => ({
            id: rule.id,
            name: rule.name,
            description: rule.description,
            category: rule.category,
            severity: rule.severity,
            priority: rule.priority,
            tags: rule.tags,
            enabled: rule.enabled,
            dependencies: rule.dependencies,
            timeout: rule.timeout,
        }));
        return JSON.stringify(rules, null, 2);
    }
    /**
     * Import rules from JSON
     */
    importRules(json) {
        const rules = JSON.parse(json);
        rules.forEach((rule) => {
            // Note: validate function needs to be re-created
            // This is a limitation of JSON serialization
            const existingRule = this.rules.get(rule.id);
            if (existingRule) {
                // Update existing rule properties
                Object.assign(existingRule, rule);
            }
        });
        this.emit('rulesImported', rules.length);
    }
}
exports.ValidationRulesEngine = ValidationRulesEngine;
//# sourceMappingURL=rules-engine.js.map