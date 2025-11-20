"use strict";
/**
 * @fileoverview Compliance mapper for regulatory requirements
 * @module @forge/bmad-mapper/transformers
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.ComplianceMapper = void 0;
const logger_1 = require("../utils/logger");
/**
 * Maps compliance requirements from metadata
 */
class ComplianceMapper {
    constructor() {
        this.logger = (0, logger_1.createLogger)('ComplianceMapper');
        this.standards = this.initializeStandards();
    }
    /**
     * Map compliance requirements from metadata
     */
    map(metadata) {
        this.logger.debug('Mapping compliance requirements');
        const mapping = {
            standards: [],
            regulations: [],
            policies: [],
            requirements: [],
            validations: []
        };
        // Extract from metadata
        if (metadata) {
            mapping.standards = this.extractStandards(metadata);
            mapping.regulations = this.extractRegulations(metadata);
            mapping.policies = this.extractPolicies(metadata);
        }
        // Generate requirements
        mapping.requirements = this.generateRequirements(mapping.standards, mapping.regulations, mapping.policies);
        // Generate validations
        mapping.validations = this.generateValidations(mapping.requirements);
        return mapping;
    }
    /**
     * Extract standards from metadata
     */
    extractStandards(metadata) {
        const standards = [];
        // Check explicit standards
        if (metadata.standards) {
            const metaStandards = Array.isArray(metadata.standards)
                ? metadata.standards
                : [metadata.standards];
            standards.push(...metaStandards);
        }
        // Check for implicit standards based on domain
        if (metadata.domain) {
            const domainStandards = this.standards.get(metadata.domain.toLowerCase());
            if (domainStandards) {
                standards.push(...domainStandards);
            }
        }
        // Check for security requirements
        if (metadata.security || metadata.requiresSecurity) {
            standards.push('OWASP Top 10');
            standards.push('ISO 27001');
        }
        // Check for data privacy
        if (metadata.privacy || metadata.personalData) {
            standards.push('GDPR');
            standards.push('CCPA');
        }
        // Check for accessibility
        if (metadata.accessibility) {
            standards.push('WCAG 2.1 AA');
            standards.push('Section 508');
        }
        return [...new Set(standards)]; // Remove duplicates
    }
    /**
     * Extract regulations from metadata
     */
    extractRegulations(metadata) {
        const regulations = [];
        // Check explicit regulations
        if (metadata.regulations) {
            const metaRegs = Array.isArray(metadata.regulations)
                ? metadata.regulations
                : [metadata.regulations];
            regulations.push(...metaRegs);
        }
        // Industry-specific regulations
        if (metadata.industry) {
            switch (metadata.industry.toLowerCase()) {
                case 'healthcare':
                    regulations.push('HIPAA');
                    regulations.push('HITECH');
                    break;
                case 'finance':
                    regulations.push('SOX');
                    regulations.push('PCI DSS');
                    regulations.push('GLBA');
                    break;
                case 'education':
                    regulations.push('FERPA');
                    regulations.push('COPPA');
                    break;
                case 'government':
                    regulations.push('FISMA');
                    regulations.push('FedRAMP');
                    break;
            }
        }
        return [...new Set(regulations)];
    }
    /**
     * Extract policies from metadata
     */
    extractPolicies(metadata) {
        const policies = [];
        // Check explicit policies
        if (metadata.policies) {
            const metaPolicies = Array.isArray(metadata.policies)
                ? metadata.policies
                : [metadata.policies];
            policies.push(...metaPolicies);
        }
        // Standard policies
        if (metadata.requiresReview) {
            policies.push('Code Review Policy');
        }
        if (metadata.requiresApproval) {
            policies.push('Change Approval Policy');
        }
        if (metadata.requiresTesting) {
            policies.push('Testing Standards Policy');
        }
        // Security policies
        if (metadata.security) {
            policies.push('Security Development Lifecycle');
            policies.push('Vulnerability Management Policy');
        }
        return [...new Set(policies)];
    }
    /**
     * Generate compliance requirements
     */
    generateRequirements(standards, regulations, policies) {
        const requirements = [];
        // Generate from standards
        for (const standard of standards) {
            const stdRequirements = this.getStandardRequirements(standard);
            requirements.push(...stdRequirements);
        }
        // Generate from regulations
        for (const regulation of regulations) {
            const regRequirements = this.getRegulationRequirements(regulation);
            requirements.push(...regRequirements);
        }
        // Generate from policies
        for (const policy of policies) {
            requirements.push({
                id: `policy-${this.generateId()}`,
                standard: policy,
                requirement: `Comply with ${policy}`,
                implementation: `Follow organizational ${policy} guidelines`,
                evidence: [`${policy} compliance documentation`]
            });
        }
        return requirements;
    }
    /**
     * Get standard-specific requirements
     */
    getStandardRequirements(standard) {
        const requirements = [];
        switch (standard) {
            case 'OWASP Top 10':
                requirements.push({
                    id: `owasp-${this.generateId()}`,
                    standard: 'OWASP Top 10',
                    requirement: 'Prevent injection attacks',
                    implementation: 'Use parameterized queries and input validation',
                    evidence: ['Security scan results', 'Code review notes']
                });
                requirements.push({
                    id: `owasp-${this.generateId()}`,
                    standard: 'OWASP Top 10',
                    requirement: 'Implement proper authentication',
                    implementation: 'Use secure authentication mechanisms',
                    evidence: ['Authentication test results', 'Security audit']
                });
                break;
            case 'ISO 27001':
                requirements.push({
                    id: `iso27001-${this.generateId()}`,
                    standard: 'ISO 27001',
                    requirement: 'Information security management',
                    implementation: 'Implement ISMS controls',
                    evidence: ['ISMS documentation', 'Control implementation records']
                });
                break;
            case 'WCAG 2.1 AA':
                requirements.push({
                    id: `wcag-${this.generateId()}`,
                    standard: 'WCAG 2.1 AA',
                    requirement: 'Ensure accessibility compliance',
                    implementation: 'Meet Level AA success criteria',
                    evidence: ['Accessibility audit report', 'VPAT']
                });
                break;
            case 'GDPR':
                requirements.push({
                    id: `gdpr-${this.generateId()}`,
                    standard: 'GDPR',
                    requirement: 'Protect personal data',
                    implementation: 'Implement data protection measures',
                    evidence: ['Privacy impact assessment', 'Data flow diagram']
                });
                requirements.push({
                    id: `gdpr-${this.generateId()}`,
                    standard: 'GDPR',
                    requirement: 'Enable data subject rights',
                    implementation: 'Provide data access and deletion capabilities',
                    evidence: ['User rights implementation', 'Process documentation']
                });
                break;
        }
        return requirements;
    }
    /**
     * Get regulation-specific requirements
     */
    getRegulationRequirements(regulation) {
        const requirements = [];
        switch (regulation) {
            case 'HIPAA':
                requirements.push({
                    id: `hipaa-${this.generateId()}`,
                    standard: 'HIPAA',
                    requirement: 'Protect PHI',
                    implementation: 'Implement administrative, physical, and technical safeguards',
                    evidence: ['HIPAA compliance audit', 'Risk assessment']
                });
                break;
            case 'PCI DSS':
                requirements.push({
                    id: `pci-${this.generateId()}`,
                    standard: 'PCI DSS',
                    requirement: 'Secure cardholder data',
                    implementation: 'Meet PCI DSS requirements for data protection',
                    evidence: ['PCI compliance scan', 'SAQ documentation']
                });
                break;
            case 'SOX':
                requirements.push({
                    id: `sox-${this.generateId()}`,
                    standard: 'SOX',
                    requirement: 'Financial reporting controls',
                    implementation: 'Implement internal controls for financial reporting',
                    evidence: ['Control testing results', 'Audit reports']
                });
                break;
        }
        return requirements;
    }
    /**
     * Generate compliance validations
     */
    generateValidations(requirements) {
        const validations = [];
        for (const requirement of requirements) {
            validations.push({
                requirement: requirement.requirement,
                validator: `validate_${requirement.standard.toLowerCase().replace(/\s+/g, '_')}`,
                frequency: this.determineFrequency(requirement.standard),
                status: 'pending'
            });
        }
        return validations;
    }
    /**
     * Determine validation frequency
     */
    determineFrequency(standard) {
        const frequencies = {
            'OWASP Top 10': 'on_commit',
            'ISO 27001': 'quarterly',
            'WCAG 2.1 AA': 'on_release',
            'GDPR': 'monthly',
            'HIPAA': 'continuous',
            'PCI DSS': 'quarterly',
            'SOX': 'annual'
        };
        return frequencies[standard] || 'on_change';
    }
    /**
     * Initialize standards mapping
     */
    initializeStandards() {
        const standards = new Map();
        // Domain-specific standards
        standards.set('web', ['OWASP Top 10', 'WCAG 2.1 AA']);
        standards.set('api', ['OWASP API Security Top 10', 'REST API Standards']);
        standards.set('mobile', ['OWASP Mobile Top 10', 'Platform Guidelines']);
        standards.set('cloud', ['CSA CCM', 'Well-Architected Framework']);
        standards.set('iot', ['IoT Security Foundation', 'ETSI EN 303 645']);
        standards.set('ai', ['AI Ethics Guidelines', 'Fairness Standards']);
        return standards;
    }
    /**
     * Generate unique ID
     */
    generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
    }
}
exports.ComplianceMapper = ComplianceMapper;
//# sourceMappingURL=compliance-mapper.js.map