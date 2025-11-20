"use strict";
/**
 * Contract Validator
 * Comprehensive validation for US-A contracts with binary pass/fail results
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.ContractValidator = void 0;
const contract_types_1 = require("../types/contract.types");
const contract_parser_1 = require("../parser/contract-parser");
const hash_calculator_1 = require("../utils/hash-calculator");
const minimatch_1 = require("minimatch");
/**
 * Contract Validator Class
 * Provides comprehensive validation with deterministic pass/fail results
 */
class ContractValidator {
    config;
    parser;
    rules = new Map();
    ruleCategories = new Map();
    constructor(config = {}) {
        this.config = {
            schemaValidation: config.schemaValidation ?? true,
            intentValidation: config.intentValidation ?? true,
            scopeValidation: config.scopeValidation ?? true,
            complianceValidation: config.complianceValidation ?? true,
            acceptanceValidation: config.acceptanceValidation ?? true,
            timeout: config.timeout ?? 500,
            customRules: config.customRules ?? [],
            parallel: config.parallel ?? true,
            failFast: config.failFast ?? false,
        };
        this.parser = new contract_parser_1.ContractParser({ validate: this.config.schemaValidation });
        // Initialize built-in rules
        this.initializeBuiltInRules();
        // Add custom rules
        this.config.customRules.forEach(rule => this.addRule(rule));
    }
    /**
     * Validate a contract
     */
    async validate(contract) {
        const startTime = Date.now();
        const validations = [];
        const timings = {};
        try {
            // Type check
            if (!(0, contract_types_1.isUSAContract)(contract)) {
                return this.createFailureResult('Contract does not match expected type structure', startTime);
            }
            // Run validations by category
            const categories = ['structure', 'intent', 'scope', 'acceptance', 'compliance', 'execution'];
            for (const category of categories) {
                if (this.shouldValidateCategory(category)) {
                    const categoryStart = Date.now();
                    const categoryResults = await this.validateCategory(contract, category);
                    timings[category] = Date.now() - categoryStart;
                    validations.push(...categoryResults);
                    // Fail fast if configured and errors found
                    if (this.config.failFast && categoryResults.some(r => !r.passed && r.severity === 'error')) {
                        break;
                    }
                }
            }
            // Check timeout
            const duration = Date.now() - startTime;
            if (duration > this.config.timeout) {
                validations.push({
                    name: 'Timeout Check',
                    passed: false,
                    message: `Validation exceeded timeout of ${this.config.timeout}ms (took ${duration}ms)`,
                    severity: 'warning',
                });
            }
            // Determine overall validity (binary pass/fail)
            const hasErrors = validations.some(v => !v.passed && v.severity === 'error');
            // Generate suggestions
            const suggestions = this.generateSuggestions(validations);
            return {
                valid: !hasErrors,
                timestamp: new Date().toISOString(),
                validations,
                performance: {
                    duration,
                    timings,
                },
                suggestions,
            };
        }
        catch (error) {
            return this.createFailureResult(`Validation error: ${error instanceof Error ? error.message : 'Unknown error'}`, startTime);
        }
    }
    /**
     * Validate contract from file
     */
    async validateFile(filePath) {
        try {
            const parseResult = await this.parser.parseFile(filePath);
            const validationResult = await this.validate(parseResult.contract);
            // Add parse warnings to validation result
            if (parseResult.warnings.length > 0) {
                validationResult.validations.push(...parseResult.warnings.map(w => ({
                    name: 'Parse Warning',
                    passed: w.severity !== 'warning',
                    message: w.message,
                    severity: w.severity,
                })));
            }
            return validationResult;
        }
        catch (error) {
            return this.createFailureResult(`Failed to validate file: ${error instanceof Error ? error.message : 'Unknown error'}`, Date.now());
        }
    }
    /**
     * Initialize built-in validation rules
     */
    initializeBuiltInRules() {
        // Structure rules
        this.addRule({
            id: 'structure-required-fields',
            name: 'Required Fields Check',
            description: 'Validates all required fields are present',
            category: 'structure',
            severity: 'error',
            validate: (contract) => ({
                passed: !!(contract.metadata &&
                    contract.intent &&
                    contract.scope &&
                    contract.acceptanceCriteria &&
                    contract.acceptanceCriteria.length > 0),
                message: 'All required top-level fields must be present',
            }),
        });
        this.addRule({
            id: 'structure-metadata-complete',
            name: 'Metadata Completeness',
            description: 'Validates metadata has all required fields',
            category: 'structure',
            severity: 'error',
            validate: (contract) => {
                const meta = contract.metadata;
                const passed = !!(meta.id &&
                    meta.version &&
                    meta.timestamp &&
                    meta.author &&
                    meta.author.name &&
                    meta.status);
                return {
                    passed,
                    message: passed ? 'Metadata is complete' : 'Metadata missing required fields',
                };
            },
        });
        // Intent rules
        this.addRule({
            id: 'intent-problem-clarity',
            name: 'Problem Clarity',
            description: 'Validates problem statement is clear and specific',
            category: 'intent',
            severity: 'warning',
            validate: (contract) => {
                const problem = contract.intent.problem;
                const summaryWords = problem.summary.split(' ').length;
                const descWords = problem.description.split(' ').length;
                const issues = [];
                if (summaryWords < 5) {
                    issues.push('Problem summary too brief');
                }
                if (descWords < 10) {
                    issues.push('Problem description lacks detail');
                }
                if (!problem.impact) {
                    issues.push('Impact not specified');
                }
                return {
                    passed: issues.length === 0,
                    message: issues.length > 0 ? issues.join(', ') : 'Problem statement is clear',
                    suggestions: issues.length > 0 ? [
                        'Provide more detail in problem description',
                        'Specify the impact of not solving this problem',
                    ] : undefined,
                };
            },
        });
        this.addRule({
            id: 'intent-solution-completeness',
            name: 'Solution Completeness',
            description: 'Validates solution is well-defined',
            category: 'intent',
            severity: 'warning',
            validate: (contract) => {
                const solution = contract.intent.solution;
                const issues = [];
                if (!solution.approach || solution.approach.length < 50) {
                    issues.push('Solution approach needs more detail');
                }
                if (!solution.rationale) {
                    issues.push('Rationale for solution not provided');
                }
                if (!solution.alternatives || solution.alternatives.length === 0) {
                    issues.push('No alternatives considered');
                }
                return {
                    passed: issues.length === 0,
                    message: issues.length > 0 ? issues.join(', ') : 'Solution is complete',
                    suggestions: issues.length > 0 ? [
                        'Explain why this solution was chosen',
                        'List alternative approaches considered',
                    ] : undefined,
                };
            },
        });
        this.addRule({
            id: 'intent-metrics-measurable',
            name: 'Metrics Measurability',
            description: 'Validates metrics are measurable and have clear targets',
            category: 'intent',
            severity: 'info',
            validate: (contract) => {
                if (!contract.intent.metrics || contract.intent.metrics.length === 0) {
                    return {
                        passed: false,
                        message: 'No success metrics defined',
                        suggestions: ['Define measurable success metrics'],
                    };
                }
                const issues = [];
                contract.intent.metrics.forEach(metric => {
                    if (!metric.measurement) {
                        issues.push(`Metric '${metric.name}' lacks measurement method`);
                    }
                    if (metric.target === undefined || metric.target === null) {
                        issues.push(`Metric '${metric.name}' has no target`);
                    }
                });
                return {
                    passed: issues.length === 0,
                    message: issues.length > 0 ? issues.join(', ') : 'All metrics are measurable',
                };
            },
        });
        // Scope rules
        this.addRule({
            id: 'scope-boundaries-defined',
            name: 'Scope Boundaries',
            description: 'Validates scope boundaries are clearly defined',
            category: 'scope',
            severity: 'error',
            validate: (contract) => {
                const scope = contract.scope;
                const hasInclusions = !!((scope.included.files && scope.included.files.length > 0) ||
                    (scope.included.directories && scope.included.directories.length > 0) ||
                    (scope.included.patterns && scope.included.patterns.length > 0));
                return {
                    passed: hasInclusions,
                    message: hasInclusions ? 'Scope boundaries defined' : 'No scope inclusions specified',
                };
            },
        });
        this.addRule({
            id: 'scope-pattern-validity',
            name: 'Pattern Validity',
            description: 'Validates glob patterns are valid',
            category: 'scope',
            severity: 'warning',
            validate: (contract) => {
                const invalidPatterns = [];
                ['included', 'excluded'].forEach(key => {
                    const scopePart = contract.scope[key];
                    if (scopePart && 'patterns' in scopePart && scopePart.patterns) {
                        scopePart.patterns.forEach(pattern => {
                            try {
                                // Test pattern compilation
                                (0, minimatch_1.minimatch)('test.ts', pattern);
                            }
                            catch {
                                invalidPatterns.push(pattern);
                            }
                        });
                    }
                });
                return {
                    passed: invalidPatterns.length === 0,
                    message: invalidPatterns.length > 0
                        ? `Invalid patterns: ${invalidPatterns.join(', ')}`
                        : 'All patterns are valid',
                };
            },
        });
        // Acceptance criteria rules
        this.addRule({
            id: 'acceptance-criteria-testable',
            name: 'Criteria Testability',
            description: 'Validates acceptance criteria are testable',
            category: 'acceptance',
            severity: 'error',
            validate: (contract) => {
                const untestable = [];
                contract.acceptanceCriteria.forEach(criterion => {
                    if (criterion.type === 'automated' && !criterion.validation.command) {
                        untestable.push(criterion.id);
                    }
                });
                return {
                    passed: untestable.length === 0,
                    message: untestable.length > 0
                        ? `Untestable criteria: ${untestable.join(', ')}`
                        : 'All criteria are testable',
                };
            },
        });
        this.addRule({
            id: 'acceptance-dependencies-valid',
            name: 'Dependency Validation',
            description: 'Validates criterion dependencies exist',
            category: 'acceptance',
            severity: 'error',
            validate: (contract) => {
                const criteriaIds = new Set(contract.acceptanceCriteria.map(c => c.id));
                const invalidDeps = [];
                contract.acceptanceCriteria.forEach(criterion => {
                    if (criterion.dependsOn) {
                        criterion.dependsOn.forEach(depId => {
                            if (!criteriaIds.has(depId)) {
                                invalidDeps.push(`${criterion.id} -> ${depId}`);
                            }
                        });
                    }
                });
                return {
                    passed: invalidDeps.length === 0,
                    message: invalidDeps.length > 0
                        ? `Invalid dependencies: ${invalidDeps.join(', ')}`
                        : 'All dependencies are valid',
                };
            },
        });
        this.addRule({
            id: 'acceptance-weights-valid',
            name: 'Weight Validation',
            description: 'Validates criterion weights sum to 100',
            category: 'acceptance',
            severity: 'info',
            validate: (contract) => {
                const weights = contract.acceptanceCriteria
                    .filter(c => c.weight !== undefined)
                    .map(c => c.weight || 0);
                if (weights.length === 0) {
                    return { passed: true, message: 'No weights specified' };
                }
                const total = weights.reduce((sum, w) => sum + w, 0);
                const passed = total === 100;
                return {
                    passed,
                    message: passed
                        ? 'Weights sum to 100'
                        : `Weights sum to ${total} (expected 100)`,
                    suggestions: passed ? undefined : ['Adjust criterion weights to sum to 100'],
                };
            },
        });
        // Compliance rules
        this.addRule({
            id: 'compliance-coverage-realistic',
            name: 'Coverage Realism',
            description: 'Validates coverage thresholds are realistic',
            category: 'compliance',
            severity: 'warning',
            validate: (contract) => {
                if (!contract.compliance?.coverage) {
                    return { passed: true, message: 'No coverage requirements' };
                }
                const coverage = contract.compliance.coverage;
                const warnings = [];
                if (coverage.branches && coverage.branches > 95) {
                    warnings.push('Branch coverage > 95% may be unrealistic');
                }
                if (coverage.statements && coverage.statements < 70) {
                    warnings.push('Statement coverage < 70% may be too low');
                }
                return {
                    passed: warnings.length === 0,
                    message: warnings.length > 0
                        ? warnings.join(', ')
                        : 'Coverage thresholds are realistic',
                };
            },
        });
        this.addRule({
            id: 'compliance-security-configured',
            name: 'Security Configuration',
            description: 'Validates security settings are configured',
            category: 'compliance',
            severity: 'warning',
            validate: (contract) => {
                if (!contract.compliance?.security) {
                    return {
                        passed: false,
                        message: 'No security configuration',
                        suggestions: ['Add security compliance settings'],
                    };
                }
                const security = contract.compliance.security;
                const issues = [];
                if (!security.auditEnabled) {
                    issues.push('Security audit not enabled');
                }
                if (security.maxCritical === undefined || security.maxCritical > 0) {
                    issues.push('Critical vulnerabilities allowed');
                }
                return {
                    passed: issues.length === 0,
                    message: issues.length > 0
                        ? issues.join(', ')
                        : 'Security properly configured',
                };
            },
        });
        // Execution rules
        this.addRule({
            id: 'execution-rollback-configured',
            name: 'Rollback Configuration',
            description: 'Validates rollback is properly configured',
            category: 'execution',
            severity: 'info',
            validate: (contract) => {
                if (!contract.execution?.rollback) {
                    return {
                        passed: false,
                        message: 'No rollback configuration',
                        suggestions: ['Configure rollback strategy for safety'],
                    };
                }
                const rollback = contract.execution.rollback;
                if (rollback.enabled && !rollback.strategy) {
                    return {
                        passed: false,
                        message: 'Rollback enabled but no strategy defined',
                    };
                }
                return {
                    passed: true,
                    message: 'Rollback properly configured',
                };
            },
        });
        this.addRule({
            id: 'execution-timeout-reasonable',
            name: 'Timeout Configuration',
            description: 'Validates timeout values are reasonable',
            category: 'execution',
            severity: 'warning',
            validate: (contract) => {
                if (!contract.execution?.timeout) {
                    return { passed: true, message: 'No timeout configuration' };
                }
                const timeout = contract.execution.timeout;
                const issues = [];
                if (timeout.total && timeout.total > 3600) {
                    issues.push('Total timeout > 1 hour may be excessive');
                }
                if (timeout.test && timeout.test < 1) {
                    issues.push('Test timeout < 1s may be too short');
                }
                return {
                    passed: issues.length === 0,
                    message: issues.length > 0
                        ? issues.join(', ')
                        : 'Timeouts are reasonable',
                };
            },
        });
    }
    /**
     * Add a validation rule
     */
    addRule(rule) {
        this.rules.set(rule.id, rule);
        if (!this.ruleCategories.has(rule.category)) {
            this.ruleCategories.set(rule.category, []);
        }
        this.ruleCategories.get(rule.category).push(rule);
    }
    /**
     * Remove a validation rule
     */
    removeRule(ruleId) {
        const rule = this.rules.get(ruleId);
        if (!rule)
            return false;
        this.rules.delete(ruleId);
        const categoryRules = this.ruleCategories.get(rule.category);
        if (categoryRules) {
            const index = categoryRules.findIndex(r => r.id === ruleId);
            if (index !== -1) {
                categoryRules.splice(index, 1);
            }
        }
        return true;
    }
    /**
     * Validate a specific category
     */
    async validateCategory(contract, category) {
        const rules = this.ruleCategories.get(category) || [];
        const results = [];
        if (this.config.parallel) {
            // Parallel execution
            const promises = rules.map(async (rule) => {
                try {
                    const result = await Promise.resolve(rule.validate(contract));
                    return {
                        name: rule.name,
                        passed: result.passed,
                        message: result.message,
                        severity: rule.severity,
                        details: result.details,
                    };
                }
                catch (error) {
                    return {
                        name: rule.name,
                        passed: false,
                        message: `Rule execution failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
                        severity: 'error',
                    };
                }
            });
            const categoryResults = await Promise.all(promises);
            results.push(...categoryResults);
        }
        else {
            // Sequential execution
            for (const rule of rules) {
                try {
                    const result = await Promise.resolve(rule.validate(contract));
                    results.push({
                        name: rule.name,
                        passed: result.passed,
                        message: result.message,
                        severity: rule.severity,
                        details: result.details,
                    });
                    if (this.config.failFast && !result.passed && rule.severity === 'error') {
                        break;
                    }
                }
                catch (error) {
                    results.push({
                        name: rule.name,
                        passed: false,
                        message: `Rule execution failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
                        severity: 'error',
                    });
                    if (this.config.failFast) {
                        break;
                    }
                }
            }
        }
        return results;
    }
    /**
     * Check if category should be validated
     */
    shouldValidateCategory(category) {
        switch (category) {
            case 'structure':
                return this.config.schemaValidation;
            case 'intent':
                return this.config.intentValidation;
            case 'scope':
                return this.config.scopeValidation;
            case 'compliance':
                return this.config.complianceValidation;
            case 'acceptance':
                return this.config.acceptanceValidation;
            default:
                return true;
        }
    }
    /**
     * Generate suggestions based on validation results
     */
    generateSuggestions(validations) {
        const suggestions = [];
        // Collect all suggestions from validation results
        validations.forEach(validation => {
            if (!validation.passed && validation.details?.suggestions) {
                validation.details.suggestions.forEach((suggestion) => {
                    suggestions.push({
                        issue: validation.message || 'Validation failed',
                        fix: suggestion,
                        autoFixable: false,
                    });
                });
            }
        });
        // Add general suggestions based on patterns
        const errorCount = validations.filter(v => !v.passed && v.severity === 'error').length;
        const warningCount = validations.filter(v => !v.passed && v.severity === 'warning').length;
        if (errorCount > 5) {
            suggestions.push({
                issue: 'Many validation errors',
                fix: 'Review contract structure and ensure all required fields are present',
                autoFixable: false,
            });
        }
        if (warningCount > 10) {
            suggestions.push({
                issue: 'Many validation warnings',
                fix: 'Consider addressing warnings to improve contract quality',
                autoFixable: false,
            });
        }
        return suggestions.length > 0 ? suggestions : undefined;
    }
    /**
     * Create a failure result
     */
    createFailureResult(message, startTime) {
        return {
            valid: false,
            timestamp: new Date().toISOString(),
            validations: [
                {
                    name: 'Validation',
                    passed: false,
                    message,
                    severity: 'error',
                },
            ],
            performance: {
                duration: Date.now() - startTime,
            },
        };
    }
    /**
     * Get all registered rules
     */
    getRules() {
        return Array.from(this.rules.values());
    }
    /**
     * Get rules by category
     */
    getRulesByCategory(category) {
        return this.ruleCategories.get(category) || [];
    }
    /**
     * Validate contract integrity
     */
    async validateIntegrity(contract) {
        const hash = (0, hash_calculator_1.calculateContractHash)(contract);
        if (contract.metadata.contentHash) {
            return {
                valid: hash === contract.metadata.contentHash,
                hash,
                expectedHash: contract.metadata.contentHash,
            };
        }
        return {
            valid: true,
            hash,
        };
    }
}
exports.ContractValidator = ContractValidator;
//# sourceMappingURL=contract-validator.js.map