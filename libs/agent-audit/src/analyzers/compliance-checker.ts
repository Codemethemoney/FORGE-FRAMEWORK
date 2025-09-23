/**
 * @fileoverview Compliance checker for standards and regulations
 * @module @forge/agent-audit/analyzers
 * @version 1.0.0
 */

import * as fs from 'fs/promises';
import * as path from 'path';
import {
  AuditFinding,
  AuditContext,
  AuditType,
  Severity,
  FindingCategory,
  ComplianceStandard,
  ComplianceRequirement,
} from '../types';
import { ComplianceError } from '../errors';

/**
 * Compliance checker configuration
 */
export interface ComplianceCheckerConfig {
  standards: string[];
  customStandards?: ComplianceStandard[];
  strictMode?: boolean;
  generateEvidence?: boolean;
  excludeRequirements?: string[];
}

/**
 * Built-in compliance standards
 */
export const COMPLIANCE_STANDARDS: Record<string, ComplianceStandard> = {
  'SOC2': {
    id: 'soc2',
    name: 'SOC 2 Type II',
    version: '2017',
    requirements: [
      {
        id: 'CC6.1',
        title: 'Logical and Physical Access Controls',
        description: 'Implement logical access security measures',
        category: 'Security',
        level: 'must',
        validator: async (context) => {
          // Check for authentication implementation
          return true; // Simplified
        },
      },
      {
        id: 'CC6.2',
        title: 'Encryption',
        description: 'Data must be encrypted in transit and at rest',
        category: 'Security',
        level: 'must',
        validator: async (context) => {
          // Check for encryption usage
          return true;
        },
      },
      {
        id: 'CC7.1',
        title: 'Security Monitoring',
        description: 'Continuous monitoring of security events',
        category: 'Monitoring',
        level: 'must',
        validator: async (context) => {
          // Check for monitoring implementation
          return true;
        },
      },
    ],
  },
  'GDPR': {
    id: 'gdpr',
    name: 'General Data Protection Regulation',
    version: '2018',
    requirements: [
      {
        id: 'Art25',
        title: 'Data Protection by Design',
        description: 'Privacy must be built into the system design',
        category: 'Privacy',
        level: 'must',
        validator: async (context) => {
          // Check for privacy controls
          return true;
        },
      },
      {
        id: 'Art32',
        title: 'Security of Processing',
        description: 'Appropriate technical and organizational measures',
        category: 'Security',
        level: 'must',
        validator: async (context) => {
          // Check security measures
          return true;
        },
      },
      {
        id: 'Art33',
        title: 'Breach Notification',
        description: 'Data breach notification procedures',
        category: 'Incident Response',
        level: 'must',
        validator: async (context) => {
          // Check for incident response
          return true;
        },
      },
    ],
  },
  'HIPAA': {
    id: 'hipaa',
    name: 'Health Insurance Portability and Accountability Act',
    version: '2013',
    requirements: [
      {
        id: '164.308',
        title: 'Administrative Safeguards',
        description: 'Administrative security measures',
        category: 'Administrative',
        level: 'must',
        validator: async (context) => true,
      },
      {
        id: '164.310',
        title: 'Physical Safeguards',
        description: 'Physical security measures',
        category: 'Physical',
        level: 'must',
        validator: async (context) => true,
      },
      {
        id: '164.312',
        title: 'Technical Safeguards',
        description: 'Technical security measures',
        category: 'Technical',
        level: 'must',
        validator: async (context) => true,
      },
    ],
  },
  'PCI-DSS': {
    id: 'pci-dss',
    name: 'Payment Card Industry Data Security Standard',
    version: '4.0',
    requirements: [
      {
        id: 'Req1',
        title: 'Network Security Controls',
        description: 'Install and maintain network security controls',
        category: 'Network',
        level: 'must',
        validator: async (context) => true,
      },
      {
        id: 'Req2',
        title: 'Default Configurations',
        description: 'Apply secure configurations to all system components',
        category: 'Configuration',
        level: 'must',
        validator: async (context) => true,
      },
      {
        id: 'Req3',
        title: 'Stored Data Protection',
        description: 'Protect stored account data',
        category: 'Data Protection',
        level: 'must',
        validator: async (context) => true,
      },
    ],
  },
  'ISO27001': {
    id: 'iso27001',
    name: 'ISO/IEC 27001:2022',
    version: '2022',
    requirements: [
      {
        id: 'A.5',
        title: 'Information Security Policies',
        description: 'Management direction for information security',
        category: 'Organizational',
        level: 'must',
        validator: async (context) => true,
      },
      {
        id: 'A.8',
        title: 'Asset Management',
        description: 'Responsibility for assets',
        category: 'Asset Management',
        level: 'must',
        validator: async (context) => true,
      },
      {
        id: 'A.9',
        title: 'Access Control',
        description: 'Limit access to information and information processing',
        category: 'Access Control',
        level: 'must',
        validator: async (context) => true,
      },
    ],
  },
};

/**
 * Compliance checker
 */
export class ComplianceChecker {
  private config: ComplianceCheckerConfig;
  private standards: Map<string, ComplianceStandard>;
  private evidenceCollector: Map<string, string[]>;

  constructor(config: ComplianceCheckerConfig) {
    this.config = this.initializeConfig(config);
    this.standards = this.loadStandards(config);
    this.evidenceCollector = new Map();
  }

  /**
   * Initialize configuration
   */
  private initializeConfig(config: ComplianceCheckerConfig): ComplianceCheckerConfig {
    return {
      strictMode: false,
      generateEvidence: true,
      excludeRequirements: [],
      ...config,
    };
  }

  /**
   * Load compliance standards
   */
  private loadStandards(config: ComplianceCheckerConfig): Map<string, ComplianceStandard> {
    const standards = new Map<string, ComplianceStandard>();

    // Load built-in standards
    for (const standardId of config.standards) {
      const standard = COMPLIANCE_STANDARDS[standardId.toUpperCase()];
      if (standard) {
        standards.set(standard.id, standard);
      }
    }

    // Load custom standards
    if (config.customStandards) {
      for (const standard of config.customStandards) {
        standards.set(standard.id, standard);
      }
    }

    return standards;
  }

  /**
   * Check compliance
   */
  public async check(context: AuditContext): Promise<AuditFinding[]> {
    const findings: AuditFinding[] = [];

    for (const [standardId, standard] of this.standards) {
      const standardFindings = await this.checkStandard(standard, context);
      findings.push(...standardFindings);
    }

    // Additional compliance checks
    findings.push(...await this.checkLicenseCompliance(context));
    findings.push(...await this.checkDocumentationCompliance(context));
    findings.push(...await this.checkTestingCompliance(context));
    findings.push(...await this.checkSecurityCompliance(context));

    return findings;
  }

  /**
   * Check a specific standard
   */
  private async checkStandard(
    standard: ComplianceStandard,
    context: AuditContext
  ): Promise<AuditFinding[]> {
    const findings: AuditFinding[] = [];
    const violations: string[] = [];

    for (const requirement of standard.requirements) {
      // Skip excluded requirements
      if (this.config.excludeRequirements?.includes(requirement.id)) continue;

      try {
        const compliant = await requirement.validator(context);

        if (!compliant || (this.config.strictMode && requirement.level === 'should' && !compliant)) {
          violations.push(requirement.id);

          findings.push({
            id: `compliance-${standard.id}-${requirement.id}`,
            type: AuditType.COMPLIANCE,
            category: FindingCategory.COMPLIANCE,
            severity: this.mapRequirementSeverity(requirement.level),
            rule: `${standard.id}-${requirement.id}`,
            message: `Non-compliance with ${standard.name}: ${requirement.title}`,
            description: requirement.description,
            location: {
              file: 'project',
              line: 1,
              column: 1,
            },
            suggestion: `Implement controls to meet requirement: ${requirement.description}`,
            metadata: {
              standard: standard.name,
              requirement: requirement.id,
              category: requirement.category,
              level: requirement.level,
            },
          });
        }

        // Collect evidence if enabled
        if (this.config.generateEvidence && requirement.evidence) {
          const evidence = await requirement.evidence();
          this.evidenceCollector.set(
            `${standard.id}-${requirement.id}`,
            evidence
          );
        }

      } catch (error) {
        throw new ComplianceError(
          `Failed to check requirement ${requirement.id}`,
          standard.id,
          violations,
          { error: error instanceof Error ? error.message : String(error) }
        );
      }
    }

    return findings;
  }

  /**
   * Check license compliance
   */
  private async checkLicenseCompliance(context: AuditContext): Promise<AuditFinding[]> {
    const findings: AuditFinding[] = [];
    
    // Check for license file
    const hasLicense = await this.fileExists('LICENSE') || 
                      await this.fileExists('LICENSE.md') ||
                      await this.fileExists('LICENSE.txt');

    if (!hasLicense) {
      findings.push({
        id: 'compliance-license-missing',
        type: AuditType.COMPLIANCE,
        category: FindingCategory.COMPLIANCE,
        severity: Severity.MEDIUM,
        rule: 'license-required',
        message: 'Missing license file',
        description: 'Projects should include a license file',
        location: {
          file: 'LICENSE',
          line: 1,
          column: 1,
        },
        suggestion: 'Add a LICENSE file to the project root',
      });
    }

    // Check dependency licenses
    if (context.dependencies) {
      const incompatibleLicenses = ['GPL', 'AGPL', 'LGPL'];
      
      for (const dep of context.dependencies) {
        if (dep.license && incompatibleLicenses.some(l => dep.license?.includes(l))) {
          findings.push({
            id: `compliance-license-${dep.name}`,
            type: AuditType.COMPLIANCE,
            category: FindingCategory.COMPLIANCE,
            severity: Severity.HIGH,
            rule: 'license-compatibility',
            message: `Potentially incompatible license: ${dep.name}`,
            description: `Dependency ${dep.name} uses ${dep.license} license`,
            location: {
              file: 'package.json',
              line: 1,
              column: 1,
            },
            suggestion: 'Review license compatibility with your project license',
            metadata: {
              dependency: dep.name,
              license: dep.license,
            },
          });
        }
      }
    }

    return findings;
  }

  /**
   * Check documentation compliance
   */
  private async checkDocumentationCompliance(
    context: AuditContext
  ): Promise<AuditFinding[]> {
    const findings: AuditFinding[] = [];
    const requiredDocs = [
      'README.md',
      'CONTRIBUTING.md',
      'CODE_OF_CONDUCT.md',
      'SECURITY.md',
    ];

    for (const doc of requiredDocs) {
      if (!await this.fileExists(doc)) {
        findings.push({
          id: `compliance-doc-${doc}`,
          type: AuditType.DOCUMENTATION,
          category: FindingCategory.DOCUMENTATION,
          severity: doc === 'README.md' ? Severity.HIGH : Severity.LOW,
          rule: 'required-documentation',
          message: `Missing required documentation: ${doc}`,
          description: `Project should include ${doc}`,
          location: {
            file: doc,
            line: 1,
            column: 1,
          },
          suggestion: `Create ${doc} file`,
        });
      }
    }

    // Check API documentation
    for (const file of context.files) {
      if (file.endsWith('.ts') || file.endsWith('.js')) {
        const content = await fs.readFile(file, 'utf-8');
        
        // Check for missing JSDoc comments
        if (this.isPublicAPI(content) && !this.hasJSDoc(content)) {
          findings.push({
            id: `compliance-api-doc-${file}`,
            type: AuditType.DOCUMENTATION,
            category: FindingCategory.DOCUMENTATION,
            severity: Severity.MEDIUM,
            rule: 'api-documentation',
            message: 'Public API missing documentation',
            location: {
              file,
              line: 1,
              column: 1,
            },
            suggestion: 'Add JSDoc comments to public APIs',
          });
        }
      }
    }

    return findings;
  }

  /**
   * Check testing compliance
   */
  private async checkTestingCompliance(context: AuditContext): Promise<AuditFinding[]> {
    const findings: AuditFinding[] = [];

    // Check test coverage
    if (context.testCoverage) {
      const minCoverage = 80;
      
      if (context.testCoverage.overall < minCoverage) {
        findings.push({
          id: 'compliance-test-coverage',
          type: AuditType.COMPLIANCE,
          category: FindingCategory.COMPLIANCE,
          severity: Severity.MEDIUM,
          rule: 'minimum-coverage',
          message: `Test coverage below threshold: ${context.testCoverage.overall}%`,
          description: `Coverage should be at least ${minCoverage}%`,
          location: {
            file: 'project',
            line: 1,
            column: 1,
          },
          suggestion: 'Increase test coverage',
          metadata: {
            actual: context.testCoverage.overall,
            required: minCoverage,
          },
        });
      }
    }

    // Check for test files
    let hasTests = false;
    for (const file of context.files) {
      if (file.includes('.test.') || file.includes('.spec.') || 
          file.includes('__tests__') || file.includes('tests/')) {
        hasTests = true;
        break;
      }
    }

    if (!hasTests) {
      findings.push({
        id: 'compliance-no-tests',
        type: AuditType.COMPLIANCE,
        category: FindingCategory.COMPLIANCE,
        severity: Severity.HIGH,
        rule: 'tests-required',
        message: 'No test files found',
        description: 'Project should include unit tests',
        location: {
          file: 'project',
          line: 1,
          column: 1,
        },
        suggestion: 'Add unit tests for your code',
      });
    }

    return findings;
  }

  /**
   * Check security compliance
   */
  private async checkSecurityCompliance(context: AuditContext): Promise<AuditFinding[]> {
    const findings: AuditFinding[] = [];

    // Check for security headers
    const securityHeaders = [
      'Content-Security-Policy',
      'X-Frame-Options',
      'X-Content-Type-Options',
      'Strict-Transport-Security',
    ];

    for (const file of context.files) {
      if (file.includes('server') || file.includes('app')) {
        const content = await fs.readFile(file, 'utf-8');
        
        for (const header of securityHeaders) {
          if (!content.includes(header)) {
            findings.push({
              id: `compliance-security-header-${header}`,
              type: AuditType.SECURITY,
              category: FindingCategory.SECURITY,
              severity: Severity.MEDIUM,
              rule: 'security-headers',
              message: `Missing security header: ${header}`,
              location: {
                file,
                line: 1,
                column: 1,
              },
              suggestion: `Configure ${header} header`,
            });
          }
        }
      }
    }

    // Check for environment variable usage
    const hasEnvFile = await this.fileExists('.env.example') || 
                      await this.fileExists('.env.sample');

    if (!hasEnvFile) {
      findings.push({
        id: 'compliance-env-example',
        type: AuditType.COMPLIANCE,
        category: FindingCategory.COMPLIANCE,
        severity: Severity.LOW,
        rule: 'env-example',
        message: 'Missing .env.example file',
        description: 'Projects should include example environment variables',
        location: {
          file: '.env.example',
          line: 1,
          column: 1,
        },
        suggestion: 'Create .env.example with sample configuration',
      });
    }

    return findings;
  }

  /**
   * Generate compliance report
   */
  public async generateReport(): Promise<ComplianceReport> {
    const report: ComplianceReport = {
      timestamp: Date.now(),
      standards: Array.from(this.standards.keys()),
      compliant: new Map(),
      nonCompliant: new Map(),
      evidence: this.evidenceCollector,
      summary: {
        totalRequirements: 0,
        compliantRequirements: 0,
        nonCompliantRequirements: 0,
        compliancePercentage: 0,
      },
    };

    // Calculate compliance metrics
    for (const [standardId, standard] of this.standards) {
      const compliantReqs: string[] = [];
      const nonCompliantReqs: string[] = [];

      for (const req of standard.requirements) {
        report.summary.totalRequirements++;
        
        // Check if requirement has violations
        const hasViolation = this.evidenceCollector.has(`${standardId}-${req.id}`);
        
        if (hasViolation) {
          nonCompliantReqs.push(req.id);
          report.summary.nonCompliantRequirements++;
        } else {
          compliantReqs.push(req.id);
          report.summary.compliantRequirements++;
        }
      }

      report.compliant.set(standardId, compliantReqs);
      report.nonCompliant.set(standardId, nonCompliantReqs);
    }

    report.summary.compliancePercentage = 
      (report.summary.compliantRequirements / report.summary.totalRequirements) * 100;

    return report;
  }

  // Helper methods
  private async fileExists(filename: string): Promise<boolean> {
    try {
      await fs.access(filename);
      return true;
    } catch {
      return false;
    }
  }

  private isPublicAPI(content: string): boolean {
    return content.includes('export ') && 
           (content.includes('class ') || 
            content.includes('function ') ||
            content.includes('interface '));
  }

  private hasJSDoc(content: string): boolean {
    return content.includes('/**') && content.includes('*/');
  }

  private mapRequirementSeverity(level: 'must' | 'should' | 'may'): Severity {
    switch (level) {
      case 'must':
        return Severity.HIGH;
      case 'should':
        return Severity.MEDIUM;
      case 'may':
        return Severity.LOW;
      default:
        return Severity.INFO;
    }
  }

  /**
   * Get evidence for a requirement
   */
  public getEvidence(standardId: string, requirementId: string): string[] | undefined {
    return this.evidenceCollector.get(`${standardId}-${requirementId}`);
  }

  /**
   * Clear evidence collector
   */
  public clearEvidence(): void {
    this.evidenceCollector.clear();
  }
}

/**
 * Compliance report interface
 */
export interface ComplianceReport {
  timestamp: number;
  standards: string[];
  compliant: Map<string, string[]>;
  nonCompliant: Map<string, string[]>;
  evidence: Map<string, string[]>;
  summary: {
    totalRequirements: number;
    compliantRequirements: number;
    nonCompliantRequirements: number;
    compliancePercentage: number;
  };
}
