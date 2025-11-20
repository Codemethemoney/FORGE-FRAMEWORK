"use strict";
/**
 * @fileoverview Audit Agent for compliance and quality checks
 * @module @forge/agent-core/agents/audit
 * @version 1.0.0
 * @license MIT
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuditAgent = void 0;
const base_agent_1 = require("../base/base-agent");
const types_1 = require("../types");
const message_broker_1 = require("../communication/message-broker");
/**
 * Audit Agent for code compliance and quality checks
 */
class AuditAgent extends base_agent_1.BaseAgent {
    securityRules = new Map();
    qualityRules = new Map();
    complianceRules = new Map();
    knownVulnerabilities = new Map();
    constructor(config) {
        super({
            name: config?.name || 'AuditAgent',
            role: types_1.AgentRole.AUDIT,
            version: config?.version || '1.0.0',
            capabilities: [
                {
                    name: 'security-audit',
                    version: '1.0.0',
                    description: 'Security vulnerability scanning',
                },
                {
                    name: 'quality-audit',
                    version: '1.0.0',
                    description: 'Code quality analysis',
                },
                {
                    name: 'compliance-audit',
                    version: '1.0.0',
                    description: 'License and compliance checking',
                },
                {
                    name: 'performance-audit',
                    version: '1.0.0',
                    description: 'Performance analysis',
                },
            ],
            ...config,
        });
        this.initializeRules();
    }
    /**
     * Initialize audit rules
     */
    initializeRules() {
        // Security rules
        this.securityRules.set('sql-injection', (code) => {
            const issues = [];
            // Check for potential SQL injection
            if (code.includes('SELECT * FROM') && code.includes('+')) {
                issues.push({
                    severity: 'critical',
                    category: 'security',
                    message: 'Potential SQL injection vulnerability detected',
                    rule: 'sql-injection',
                    fix: 'Use parameterized queries or prepared statements',
                });
            }
            return issues;
        });
        this.securityRules.set('xss', (code) => {
            const issues = [];
            // Check for potential XSS
            if (code.includes('innerHTML') || code.includes('document.write')) {
                issues.push({
                    severity: 'high',
                    category: 'security',
                    message: 'Potential XSS vulnerability detected',
                    rule: 'xss',
                    fix: 'Sanitize user input and use textContent instead of innerHTML',
                });
            }
            return issues;
        });
        this.securityRules.set('hardcoded-secrets', (code) => {
            const issues = [];
            // Check for hardcoded secrets
            const secretPatterns = [
                /api[_-]?key\s*=\s*["'][^"']+["']/gi,
                /password\s*=\s*["'][^"']+["']/gi,
                /secret\s*=\s*["'][^"']+["']/gi,
            ];
            for (const pattern of secretPatterns) {
                if (pattern.test(code)) {
                    issues.push({
                        severity: 'critical',
                        category: 'security',
                        message: 'Hardcoded secrets detected',
                        rule: 'hardcoded-secrets',
                        fix: 'Use environment variables or secure key management',
                    });
                }
            }
            return issues;
        });
        // Quality rules
        this.qualityRules.set('complexity', (code) => {
            const issues = [];
            const complexity = this.calculateComplexity(code);
            if (complexity > 10) {
                issues.push({
                    severity: 'medium',
                    category: 'quality',
                    message: `High cyclomatic complexity: ${complexity}`,
                    rule: 'complexity',
                    fix: 'Refactor complex functions into smaller, simpler ones',
                });
            }
            return issues;
        });
        this.qualityRules.set('duplication', (code) => {
            const issues = [];
            const duplication = this.detectDuplication(code);
            if (duplication > 0.2) {
                issues.push({
                    severity: 'medium',
                    category: 'quality',
                    message: `Code duplication detected: ${Math.round(duplication * 100)}%`,
                    rule: 'duplication',
                    fix: 'Extract common code into reusable functions or modules',
                });
            }
            return issues;
        });
        // Compliance rules
        this.complianceRules.set('spdx-header', (code) => {
            return code.includes('SPDX-License-Identifier');
        });
        this.complianceRules.set('copyright', (code) => {
            return code.includes('Copyright') || code.includes('©');
        });
    }
    /**
     * Initialize the audit agent
     */
    async onInitialize(context) {
        this.log(types_1.LogLevel.INFO, 'Initializing Audit Agent', {
            agentId: this.id,
            context,
        });
        // Subscribe to message broker
        message_broker_1.messageBroker.subscribe(this.id, async (message) => {
            await this.receive(message);
        });
        // Load known vulnerabilities database (simplified)
        this.loadVulnerabilityDatabase();
    }
    /**
     * Load vulnerability database
     */
    loadVulnerabilityDatabase() {
        // Simplified vulnerability database
        this.knownVulnerabilities.set('CVE-2021-44228', {
            id: 'CVE-2021-44228',
            severity: 'critical',
            description: 'Log4j Remote Code Execution Vulnerability',
            cve: 'CVE-2021-44228',
            fix: 'Update Log4j to version 2.17.0 or later',
        });
        // Add more known vulnerabilities here
    }
    /**
     * Start the audit agent
     */
    async onStart() {
        this.log(types_1.LogLevel.INFO, 'Audit Agent started');
    }
    /**
     * Pause the audit agent
     */
    async onPause() {
        this.log(types_1.LogLevel.INFO, 'Audit Agent paused');
    }
    /**
     * Resume the audit agent
     */
    async onResume() {
        this.log(types_1.LogLevel.INFO, 'Audit Agent resumed');
    }
    /**
     * Shutdown the audit agent
     */
    async onShutdown() {
        this.log(types_1.LogLevel.INFO, 'Audit Agent shutting down');
        this.securityRules.clear();
        this.qualityRules.clear();
        this.complianceRules.clear();
        this.knownVulnerabilities.clear();
        message_broker_1.messageBroker.unsubscribe(this.id);
    }
    /**
     * Check if audit agent can handle a task
     */
    onCanHandle(task) {
        const supportedTypes = [
            'audit-code',
            'security-scan',
            'quality-check',
            'compliance-check',
            'validate-spec',
            'review-code',
        ];
        return supportedTypes.includes(task.type);
    }
    /**
     * Plan audit tasks
     */
    async onPlan(task) {
        const subtasks = [];
        if (task.type === 'audit-code') {
            // Create subtasks for different audit types
            subtasks.push({ ...task, id: `${task.id}-security`, type: 'security-scan' }, { ...task, id: `${task.id}-quality`, type: 'quality-check' }, { ...task, id: `${task.id}-compliance`, type: 'compliance-check' });
        }
        else {
            subtasks.push(task);
        }
        return subtasks;
    }
    /**
     * Execute audit task
     */
    async onExecute(task) {
        this.log(types_1.LogLevel.INFO, 'Executing audit task', {
            taskId: task.id,
            taskType: task.type,
        });
        try {
            const request = task.payload;
            let result;
            switch (task.type) {
                case 'audit-code':
                    result = await this.performFullAudit(request);
                    break;
                case 'security-scan':
                    result = await this.performSecurityAudit(request);
                    break;
                case 'quality-check':
                    result = await this.performQualityAudit(request);
                    break;
                case 'compliance-check':
                    result = await this.performComplianceAudit(request);
                    break;
                case 'validate-spec':
                    result = await this.validateSpecification(request);
                    break;
                default:
                    throw new Error(`Unsupported task type: ${task.type}`);
            }
            return {
                taskId: task.id,
                success: result.passed,
                data: result,
                duration: Date.now() - task.createdAt,
                metrics: this.getMetrics(),
            };
        }
        catch (error) {
            this.log(types_1.LogLevel.ERROR, 'Audit failed', {
                taskId: task.id,
                error: error instanceof Error ? error.message : String(error),
            });
            return {
                taskId: task.id,
                success: false,
                error: {
                    code: 'AUDIT_ERROR',
                    message: error instanceof Error ? error.message : String(error),
                    timestamp: Date.now(),
                    taskId: task.id,
                    agentId: this.id,
                    retryable: true,
                },
                duration: Date.now() - task.createdAt,
                metrics: this.getMetrics(),
            };
        }
    }
    /**
     * Validate audit results
     */
    async onValidate(result) {
        if (!result.data) {
            return false;
        }
        const auditResult = result.data;
        // Check if critical issues were found
        const criticalIssues = auditResult.issues.filter(i => i.severity === 'critical');
        if (criticalIssues.length > 0) {
            this.log(types_1.LogLevel.ERROR, 'Critical issues found', {
                count: criticalIssues.length,
                issues: criticalIssues,
            });
        }
        return auditResult.passed;
    }
    /**
     * Send a message
     */
    async onSend(message) {
        await message_broker_1.messageBroker.send(message);
    }
    /**
     * Receive a message
     */
    async onReceive(message) {
        this.log(types_1.LogLevel.DEBUG, 'Received message', {
            messageId: message.id,
            from: message.from,
            type: message.type,
        });
    }
    /**
     * Perform full audit
     */
    async performFullAudit(request) {
        const securityResult = await this.performSecurityAudit(request);
        const qualityResult = await this.performQualityAudit(request);
        const complianceResult = await this.performComplianceAudit(request);
        // Combine results
        const allIssues = [
            ...securityResult.issues,
            ...qualityResult.issues,
            ...complianceResult.issues,
        ];
        const averageScore = (securityResult.score +
            qualityResult.score +
            complianceResult.score) / 3;
        return {
            passed: allIssues.filter(i => i.severity === 'critical').length === 0,
            score: averageScore,
            issues: allIssues,
            metrics: qualityResult.metrics,
            recommendations: [
                ...securityResult.recommendations,
                ...qualityResult.recommendations,
                ...complianceResult.recommendations,
            ],
            compliance: complianceResult.compliance,
        };
    }
    /**
     * Perform security audit
     */
    async performSecurityAudit(request) {
        const issues = [];
        // Run security rules
        for (const [name, rule] of this.securityRules) {
            const ruleIssues = rule(request.code);
            issues.push(...ruleIssues);
        }
        // Check for known vulnerabilities
        const vulnerabilities = await this.checkVulnerabilities(request.code);
        const score = this.calculateSecurityScore(issues);
        return {
            passed: issues.filter(i => i.severity === 'critical').length === 0,
            score,
            issues,
            metrics: this.calculateMetrics(request.code),
            recommendations: this.generateSecurityRecommendations(issues),
            compliance: {
                licenses: [],
                vulnerabilities,
                dependencies: [],
                spdxCompliant: false,
            },
        };
    }
    /**
     * Perform quality audit
     */
    async performQualityAudit(request) {
        const issues = [];
        // Run quality rules
        for (const [name, rule] of this.qualityRules) {
            const ruleIssues = rule(request.code);
            issues.push(...ruleIssues);
        }
        // Additional quality checks
        const metrics = this.calculateMetrics(request.code);
        if (metrics.maintainabilityIndex < 50) {
            issues.push({
                severity: 'medium',
                category: 'quality',
                message: `Low maintainability index: ${metrics.maintainabilityIndex}`,
                rule: 'maintainability',
                fix: 'Improve code structure and reduce complexity',
            });
        }
        const score = this.calculateQualityScore(metrics, issues);
        return {
            passed: issues.filter(i => i.severity === 'high' || i.severity === 'critical').length === 0,
            score,
            issues,
            metrics,
            recommendations: this.generateQualityRecommendations(issues, metrics),
            compliance: {
                licenses: [],
                vulnerabilities: [],
                dependencies: [],
                spdxCompliant: false,
            },
        };
    }
    /**
     * Perform compliance audit
     */
    async performComplianceAudit(request) {
        const issues = [];
        const licenses = await this.checkLicenses(request.code);
        const dependencies = await this.checkDependencies(request.code);
        // Check compliance rules
        let spdxCompliant = true;
        for (const [name, rule] of this.complianceRules) {
            if (!rule(request.code)) {
                spdxCompliant = false;
                issues.push({
                    severity: 'medium',
                    category: 'compliance',
                    message: `Missing ${name}`,
                    rule: name,
                    fix: `Add ${name} to your code`,
                });
            }
        }
        // Check for incompatible licenses
        const incompatibleLicenses = licenses.filter(l => !l.compatible);
        if (incompatibleLicenses.length > 0) {
            issues.push({
                severity: 'high',
                category: 'compliance',
                message: 'Incompatible licenses detected',
                rule: 'license-compatibility',
                fix: 'Review and update license dependencies',
            });
        }
        const score = spdxCompliant && incompatibleLicenses.length === 0 ? 100 : 50;
        return {
            passed: issues.filter(i => i.severity === 'high' || i.severity === 'critical').length === 0,
            score,
            issues,
            metrics: this.calculateMetrics(request.code),
            recommendations: this.generateComplianceRecommendations(issues),
            compliance: {
                licenses,
                vulnerabilities: [],
                dependencies,
                spdxCompliant,
            },
        };
    }
    /**
     * Validate specification
     */
    async validateSpecification(request) {
        const issues = [];
        // Validate specification format
        if (!request.code || request.code.trim().length === 0) {
            issues.push({
                severity: 'critical',
                category: 'validation',
                message: 'Empty specification',
                rule: 'spec-validation',
            });
        }
        return {
            passed: issues.length === 0,
            score: issues.length === 0 ? 100 : 0,
            issues,
            metrics: this.calculateMetrics(request.code),
            recommendations: [],
            compliance: {
                licenses: [],
                vulnerabilities: [],
                dependencies: [],
                spdxCompliant: false,
            },
        };
    }
    /**
     * Calculate cyclomatic complexity
     */
    calculateComplexity(code) {
        const conditionals = (code.match(/if|else|switch|case|for|while|catch|\?/g) || []).length;
        return conditionals + 1;
    }
    /**
     * Detect code duplication
     */
    detectDuplication(code) {
        // Simplified duplication detection
        const lines = code.split('\n');
        const lineCount = new Map();
        lines.forEach(line => {
            const trimmed = line.trim();
            if (trimmed.length > 10) {
                lineCount.set(trimmed, (lineCount.get(trimmed) || 0) + 1);
            }
        });
        let duplicatedLines = 0;
        lineCount.forEach(count => {
            if (count > 1) {
                duplicatedLines += count - 1;
            }
        });
        return duplicatedLines / lines.length;
    }
    /**
     * Calculate code metrics
     */
    calculateMetrics(code) {
        const lines = code.split('\n');
        const linesOfCode = lines.filter(l => l.trim().length > 0).length;
        const complexity = this.calculateComplexity(code);
        const duplication = this.detectDuplication(code);
        // Simplified maintainability index calculation
        const volume = Math.log2(code.length + 1);
        const maintainabilityIndex = Math.max(0, Math.min(100, 171 - 5.2 * Math.log(volume) - 0.23 * complexity - 16.2 * Math.log(linesOfCode)));
        return {
            linesOfCode,
            cyclomaticComplexity: complexity,
            maintainabilityIndex: Math.round(maintainabilityIndex),
            technicalDebt: Math.round(complexity * 10 + duplication * 100),
            duplicatedLines: Math.round(duplication * linesOfCode),
            codeSmells: Math.floor(complexity / 10) + Math.floor(duplication * 10),
        };
    }
    /**
     * Check for vulnerabilities
     */
    async checkVulnerabilities(code) {
        const vulnerabilities = [];
        // Check for known vulnerable patterns
        for (const [id, vuln] of this.knownVulnerabilities) {
            // Simplified check - would be more sophisticated in reality
            if (code.includes('log4j') && id === 'CVE-2021-44228') {
                vulnerabilities.push(vuln);
            }
        }
        return vulnerabilities;
    }
    /**
     * Check licenses
     */
    async checkLicenses(code) {
        const licenses = [];
        // Check for common license identifiers
        if (code.includes('MIT')) {
            licenses.push({
                name: 'MIT License',
                spdxId: 'MIT',
                compatible: true,
            });
        }
        if (code.includes('GPL')) {
            licenses.push({
                name: 'GNU General Public License',
                spdxId: 'GPL-3.0',
                compatible: false, // Depends on project requirements
            });
        }
        return licenses;
    }
    /**
     * Check dependencies
     */
    async checkDependencies(code) {
        const dependencies = [];
        // Parse package.json or similar (simplified)
        const importMatches = code.match(/import .+ from ['"]([^'"]+)['"]/g) || [];
        importMatches.forEach(match => {
            const dep = match.match(/from ['"]([^'"]+)['"]/)?.[1];
            if (dep) {
                dependencies.push({
                    name: dep,
                    version: 'unknown',
                    license: 'unknown',
                    outdated: false,
                    vulnerable: false,
                });
            }
        });
        return dependencies;
    }
    /**
     * Calculate security score
     */
    calculateSecurityScore(issues) {
        let score = 100;
        issues.forEach(issue => {
            switch (issue.severity) {
                case 'critical':
                    score -= 30;
                    break;
                case 'high':
                    score -= 20;
                    break;
                case 'medium':
                    score -= 10;
                    break;
                case 'low':
                    score -= 5;
                    break;
            }
        });
        return Math.max(0, score);
    }
    /**
     * Calculate quality score
     */
    calculateQualityScore(metrics, issues) {
        let score = metrics.maintainabilityIndex;
        // Adjust based on issues
        issues.forEach(issue => {
            if (issue.severity === 'high' || issue.severity === 'critical') {
                score -= 10;
            }
            else {
                score -= 5;
            }
        });
        return Math.max(0, Math.min(100, score));
    }
    /**
     * Generate security recommendations
     */
    generateSecurityRecommendations(issues) {
        const recommendations = [];
        if (issues.some(i => i.rule === 'sql-injection')) {
            recommendations.push('Implement parameterized queries for all database operations');
        }
        if (issues.some(i => i.rule === 'xss')) {
            recommendations.push('Sanitize all user inputs and use Content Security Policy');
        }
        if (issues.some(i => i.rule === 'hardcoded-secrets')) {
            recommendations.push('Use environment variables or secret management service');
        }
        recommendations.push('Perform regular security audits and penetration testing');
        return recommendations;
    }
    /**
     * Generate quality recommendations
     */
    generateQualityRecommendations(issues, metrics) {
        const recommendations = [];
        if (metrics.cyclomaticComplexity > 10) {
            recommendations.push('Refactor complex functions to reduce cyclomatic complexity');
        }
        if (metrics.duplicatedLines > 0) {
            recommendations.push('Extract duplicated code into reusable functions');
        }
        if (metrics.maintainabilityIndex < 50) {
            recommendations.push('Improve code structure and add documentation');
        }
        recommendations.push('Implement code review process and automated quality checks');
        return recommendations;
    }
    /**
     * Generate compliance recommendations
     */
    generateComplianceRecommendations(issues) {
        const recommendations = [];
        if (issues.some(i => i.rule === 'spdx-header')) {
            recommendations.push('Add SPDX license identifier to all source files');
        }
        if (issues.some(i => i.rule === 'license-compatibility')) {
            recommendations.push('Review and ensure all dependencies have compatible licenses');
        }
        recommendations.push('Maintain a Software Bill of Materials (SBOM)');
        recommendations.push('Regular license compliance scanning');
        return recommendations;
    }
}
exports.AuditAgent = AuditAgent;
//# sourceMappingURL=audit-agent.js.map