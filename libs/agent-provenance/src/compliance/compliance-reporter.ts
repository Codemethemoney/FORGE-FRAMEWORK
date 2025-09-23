/**
 * @fileoverview Compliance reporter for generating compliance reports
 * @module @forge/agent-provenance/compliance
 * @description Generates comprehensive compliance reports for various standards
 */

import { v4 as uuidv4 } from 'uuid';
import { format, differenceInDays } from 'date-fns';
import { TCode } from '@forge/tcode-core';
import {
  ComplianceReport,
  ComplianceStandard,
  ComplianceControl,
  ComplianceFinding,
  Attestation,
  ProvenanceEntry,
  AuditTrail,
  Actor,
  DigitalSignature
} from '../types';
import { ComplianceError } from '../errors';

/**
 * Compliance reporter configuration
 */
export interface ComplianceReporterConfig {
  standards: ComplianceStandard[];
  autoAssessment?: boolean;
  assessmentInterval?: number; // days
  reportFormats?: Array<'json' | 'html' | 'pdf' | 'markdown' | 'xml'>;
  evidenceRequired?: boolean;
  signatureRequired?: boolean;
  retentionPeriod?: number; // days
}

/**
 * Compliance assessment result
 */
export interface ComplianceAssessment {
  standard: ComplianceStandard;
  score: number;
  status: 'compliant' | 'non_compliant' | 'partial';
  gaps: ComplianceGap[];
  strengths: string[];
  recommendations: string[];
  evidence: string[];
  nextAssessmentDate: Date;
}

/**
 * Compliance gap
 */
export interface ComplianceGap {
  controlId: string;
  controlName: string;
  gapDescription: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  remediationPlan: string;
  estimatedEffort: number; // hours
  deadline: Date;
  owner?: Actor;
}

/**
 * Standard control mapping
 */
interface StandardControlMapping {
  id: string;
  name: string;
  description: string;
  category: string;
  requirements: string[];
  testProcedures: string[];
  evidence: string[];
}

/**
 * Compliance reporter implementation
 */
export class ComplianceReporter {
  private config: ComplianceReporterConfig;
  private tcode: TCode;
  private controlMappings: Map<ComplianceStandard, StandardControlMapping[]>;
  private assessmentCache: Map<string, ComplianceAssessment> = new Map();

  constructor(config: ComplianceReporterConfig) {
    this.config = config;
    this.tcode = new TCode();
    this.controlMappings = new Map();
    
    // Initialize control mappings for each standard
    this.initializeControlMappings();
  }

  /**
   * Generate compliance report
   */
  async generateReport(
    auditTrail: AuditTrail,
    standard: ComplianceStandard,
    auditor?: Actor
  ): Promise<ComplianceReport> {
    // Assess compliance
    const assessment = await this.assessCompliance(auditTrail, standard);
    
    // Create controls from assessment
    const controls = await this.createControls(assessment, auditTrail);
    
    // Identify findings
    const findings = await this.identifyFindings(assessment, auditTrail);
    
    // Generate recommendations
    const recommendations = this.generateRecommendations(
      assessment,
      findings
    );

    const report: ComplianceReport = {
      id: uuidv4(),
      standard,
      version: this.getStandardVersion(standard),
      assessmentDate: new Date(),
      validUntil: new Date(
        Date.now() + (this.config.assessmentInterval ?? 90) * 24 * 60 * 60 * 1000
      ),
      overallStatus: assessment.status,
      controls,
      findings,
      recommendations,
      auditor
    };

    // Sign report if required
    if (this.config.signatureRequired && auditor) {
      report.signature = await this.signReport(report, auditor);
    }

    return report;
  }

  /**
   * Assess compliance
   */
  async assessCompliance(
    auditTrail: AuditTrail,
    standard: ComplianceStandard
  ): Promise<ComplianceAssessment> {
    // Check cache first
    const cacheKey = `${auditTrail.id}-${standard}`;
    if (this.assessmentCache.has(cacheKey)) {
      const cached = this.assessmentCache.get(cacheKey)!;
      if (differenceInDays(new Date(), cached.nextAssessmentDate) < 0) {
        return cached;
      }
    }

    const controlMappings = this.controlMappings.get(standard) ?? [];
    let totalScore = 0;
    let implementedControls = 0;
    const gaps: ComplianceGap[] = [];
    const strengths: string[] = [];
    const evidence: string[] = [];

    // Assess each control
    for (const mapping of controlMappings) {
      const result = await this.assessControl(
        mapping,
        auditTrail
      );

      if (result.implemented) {
        implementedControls++;
        totalScore += result.score;
        strengths.push(`${mapping.name}: ${result.strength}`);
        evidence.push(...result.evidence);
      } else {
        gaps.push({
          controlId: mapping.id,
          controlName: mapping.name,
          gapDescription: result.gap,
          severity: result.severity,
          remediationPlan: result.remediation,
          estimatedEffort: result.effort,
          deadline: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // 30 days
        });
      }
    }

    // Calculate overall score
    const score = controlMappings.length > 0
      ? (implementedControls / controlMappings.length) * 100
      : 0;

    // Determine status
    let status: ComplianceAssessment['status'];
    if (score >= 90) {
      status = 'compliant';
    } else if (score >= 60) {
      status = 'partial';
    } else {
      status = 'non_compliant';
    }

    // Generate recommendations
    const recommendations = this.generateAssessmentRecommendations(
      gaps,
      score
    );

    const assessment: ComplianceAssessment = {
      standard,
      score,
      status,
      gaps,
      strengths,
      recommendations,
      evidence,
      nextAssessmentDate: new Date(
        Date.now() + (this.config.assessmentInterval ?? 90) * 24 * 60 * 60 * 1000
      )
    };

    // Cache the assessment
    this.assessmentCache.set(cacheKey, assessment);

    return assessment;
  }

  /**
   * Generate executive summary
   */
  generateExecutiveSummary(report: ComplianceReport): string {
    let summary = `# Compliance Report Executive Summary\n\n`;
    summary += `**Standard:** ${this.getStandardName(report.standard)}\n`;
    summary += `**Assessment Date:** ${format(report.assessmentDate, 'yyyy-MM-dd')}\n`;
    summary += `**Overall Status:** ${report.overallStatus.toUpperCase()}\n\n`;

    // Key metrics
    summary += `## Key Metrics\n\n`;
    const implementedControls = report.controls.filter(
      c => c.status === 'implemented'
    ).length;
    const totalControls = report.controls.length;
    const complianceRate = totalControls > 0
      ? ((implementedControls / totalControls) * 100).toFixed(1)
      : '0';
    
    summary += `- **Compliance Rate:** ${complianceRate}%\n`;
    summary += `- **Implemented Controls:** ${implementedControls}/${totalControls}\n`;
    summary += `- **Open Findings:** ${report.findings.filter(f => f.status === 'open').length}\n`;
    summary += `- **Critical Issues:** ${report.findings.filter(f => f.severity === 'critical').length}\n\n`;

    // Top risks
    if (report.findings.length > 0) {
      summary += `## Top Risks\n\n`;
      const criticalFindings = report.findings
        .filter(f => f.severity === 'critical' || f.severity === 'high')
        .slice(0, 5);
      
      for (const finding of criticalFindings) {
        summary += `- **${finding.title}** (${finding.severity}): ${finding.description}\n`;
      }
      summary += '\n';
    }

    // Key recommendations
    if (report.recommendations.length > 0) {
      summary += `## Key Recommendations\n\n`;
      for (const rec of report.recommendations.slice(0, 5)) {
        summary += `- ${rec}\n`;
      }
    }

    return summary;
  }

  /**
   * Generate detailed report
   */
  async generateDetailedReport(
    report: ComplianceReport,
    format: 'html' | 'markdown' | 'pdf'
  ): Promise<string> {
    switch (format) {
      case 'html':
        return this.generateHTMLReport(report);
      case 'markdown':
        return this.generateMarkdownReport(report);
      case 'pdf':
        return await this.generatePDFReport(report);
      default:
        throw new ComplianceError(
          `Unsupported report format: ${format}`,
          report.standard
        );
    }
  }

  /**
   * Compare multiple compliance reports
   */
  compareReports(reports: ComplianceReport[]): {
    trends: {
      complianceRate: number[];
      findings: number[];
      controls: number[];
    };
    improvements: string[];
    degradations: string[];
    consistency: number;
  } {
    // Sort reports by date
    const sortedReports = [...reports].sort(
      (a, b) => a.assessmentDate.getTime() - b.assessmentDate.getTime()
    );

    // Calculate trends
    const complianceRate = sortedReports.map(r => {
      const implemented = r.controls.filter(c => c.status === 'implemented').length;
      return r.controls.length > 0 ? (implemented / r.controls.length) * 100 : 0;
    });

    const findings = sortedReports.map(r => r.findings.length);
    const controls = sortedReports.map(r => r.controls.length);

    // Identify improvements and degradations
    const improvements: string[] = [];
    const degradations: string[] = [];

    if (sortedReports.length >= 2) {
      const previous = sortedReports[sortedReports.length - 2];
      const current = sortedReports[sortedReports.length - 1];

      // Compare controls
      for (const control of current.controls) {
        const prevControl = previous.controls.find(c => c.id === control.id);
        if (prevControl) {
          if (
            control.status === 'implemented' &&
            prevControl.status !== 'implemented'
          ) {
            improvements.push(`Control ${control.name} now implemented`);
          } else if (
            control.status !== 'implemented' &&
            prevControl.status === 'implemented'
          ) {
            degradations.push(`Control ${control.name} no longer implemented`);
          }
        }
      }

      // Compare findings
      const prevOpenFindings = previous.findings.filter(f => f.status === 'open').length;
      const currOpenFindings = current.findings.filter(f => f.status === 'open').length;
      
      if (currOpenFindings < prevOpenFindings) {
        improvements.push(`Reduced open findings from ${prevOpenFindings} to ${currOpenFindings}`);
      } else if (currOpenFindings > prevOpenFindings) {
        degradations.push(`Increased open findings from ${prevOpenFindings} to ${currOpenFindings}`);
      }
    }

    // Calculate consistency
    const consistency = this.calculateConsistency(complianceRate);

    return {
      trends: {
        complianceRate,
        findings,
        controls
      },
      improvements,
      degradations,
      consistency
    };
  }

  /**
   * Generate remediation plan
   */
  generateRemediationPlan(
    report: ComplianceReport
  ): {
    phases: RemediationPhase[];
    timeline: Date;
    estimatedEffort: number;
    resources: string[];
    priorities: ComplianceFinding[];
  } {
    // Group findings by severity
    const criticalFindings = report.findings.filter(f => f.severity === 'critical');
    const highFindings = report.findings.filter(f => f.severity === 'high');
    const mediumFindings = report.findings.filter(f => f.severity === 'medium');
    const lowFindings = report.findings.filter(f => f.severity === 'low');

    // Create phases
    const phases: RemediationPhase[] = [];

    // Phase 1: Critical findings (immediate)
    if (criticalFindings.length > 0) {
      phases.push({
        id: 'phase-1',
        name: 'Critical Remediation',
        description: 'Address critical compliance gaps immediately',
        findings: criticalFindings,
        startDate: new Date(),
        endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 1 week
        estimatedEffort: criticalFindings.length * 40, // 40 hours per critical
        priority: 'critical'
      });
    }

    // Phase 2: High findings (30 days)
    if (highFindings.length > 0) {
      phases.push({
        id: 'phase-2',
        name: 'High Priority Remediation',
        description: 'Address high-priority compliance gaps',
        findings: highFindings,
        startDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        endDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        estimatedEffort: highFindings.length * 24, // 24 hours per high
        priority: 'high'
      });
    }

    // Phase 3: Medium findings (60 days)
    if (mediumFindings.length > 0) {
      phases.push({
        id: 'phase-3',
        name: 'Medium Priority Remediation',
        description: 'Address medium-priority compliance gaps',
        findings: mediumFindings,
        startDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        endDate: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
        estimatedEffort: mediumFindings.length * 16, // 16 hours per medium
        priority: 'medium'
      });
    }

    // Phase 4: Low findings (90 days)
    if (lowFindings.length > 0) {
      phases.push({
        id: 'phase-4',
        name: 'Low Priority Remediation',
        description: 'Address low-priority compliance gaps',
        findings: lowFindings,
        startDate: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
        endDate: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
        estimatedEffort: lowFindings.length * 8, // 8 hours per low
        priority: 'low'
      });
    }

    // Calculate totals
    const timeline = phases.length > 0
      ? phases[phases.length - 1].endDate
      : new Date();
    
    const estimatedEffort = phases.reduce(
      (sum, phase) => sum + phase.estimatedEffort,
      0
    );

    // Determine required resources
    const resources = this.determineRequiredResources(report);

    // Prioritize findings
    const priorities = [
      ...criticalFindings,
      ...highFindings,
      ...mediumFindings,
      ...lowFindings
    ];

    return {
      phases,
      timeline,
      estimatedEffort,
      resources,
      priorities
    };
  }

  /**
   * Private: Initialize control mappings
   */
  private initializeControlMappings(): void {
    // SOC2 Type II Controls
    this.controlMappings.set(ComplianceStandard.SOC2_TYPE_II, [
      {
        id: 'CC1.1',
        name: 'Control Environment',
        description: 'COSO Principle 1: Demonstrates commitment to integrity and ethical values',
        category: 'Common Criteria',
        requirements: [
          'Code of conduct established',
          'Ethics training provided',
          'Violation reporting mechanism'
        ],
        testProcedures: [
          'Review code of conduct',
          'Verify training records',
          'Test reporting channels'
        ],
        evidence: [
          'code-of-conduct.pdf',
          'training-records.xlsx',
          'incident-reports.json'
        ]
      },
      {
        id: 'CC2.1',
        name: 'Information and Communication',
        description: 'Communication of policies and procedures',
        category: 'Common Criteria',
        requirements: [
          'Policies documented',
          'Communication channels established',
          'Regular updates provided'
        ],
        testProcedures: [
          'Review policy documentation',
          'Verify communication logs',
          'Check update frequency'
        ],
        evidence: [
          'policies/',
          'communication-logs.json',
          'update-schedule.xlsx'
        ]
      },
      // Add more SOC2 controls...
    ]);

    // ISO 27001 Controls
    this.controlMappings.set(ComplianceStandard.ISO_27001, [
      {
        id: 'A.5.1',
        name: 'Information Security Policies',
        description: 'Policies for information security',
        category: 'Organizational Controls',
        requirements: [
          'Security policy defined',
          'Policy reviewed regularly',
          'Management approval'
        ],
        testProcedures: [
          'Review security policy',
          'Check review records',
          'Verify approvals'
        ],
        evidence: [
          'security-policy.pdf',
          'review-records.json',
          'approval-signatures.pdf'
        ]
      },
      {
        id: 'A.6.1',
        name: 'Internal Organization',
        description: 'Internal organization for information security',
        category: 'Organizational Controls',
        requirements: [
          'Roles defined',
          'Responsibilities assigned',
          'Segregation of duties'
        ],
        testProcedures: [
          'Review role definitions',
          'Verify assignments',
          'Check segregation'
        ],
        evidence: [
          'raci-matrix.xlsx',
          'role-assignments.json',
          'sod-matrix.xlsx'
        ]
      },
      // Add more ISO 27001 controls...
    ]);

    // Add mappings for other standards...
    this.initializeGDPRControls();
    this.initializePCIDSSControls();
    this.initializeHIPAAControls();
  }

  /**
   * Private: Initialize GDPR controls
   */
  private initializeGDPRControls(): void {
    this.controlMappings.set(ComplianceStandard.GDPR, [
      {
        id: 'Art.5',
        name: 'Principles of Processing',
        description: 'Lawfulness, fairness, and transparency',
        category: 'Data Protection Principles',
        requirements: [
          'Lawful basis documented',
          'Fair processing',
          'Transparency provided'
        ],
        testProcedures: [
          'Review lawful basis',
          'Check processing activities',
          'Verify privacy notices'
        ],
        evidence: [
          'lawful-basis.json',
          'processing-register.xlsx',
          'privacy-notices/'
        ]
      },
      // Add more GDPR controls...
    ]);
  }

  /**
   * Private: Initialize PCI-DSS controls
   */
  private initializePCIDSSControls(): void {
    this.controlMappings.set(ComplianceStandard.PCI_DSS, [
      {
        id: '1.1',
        name: 'Firewall Configuration Standards',
        description: 'Establish and implement firewall and router configuration standards',
        category: 'Build and Maintain a Secure Network',
        requirements: [
          'Firewall standards documented',
          'Configuration reviewed',
          'Change control process'
        ],
        testProcedures: [
          'Review firewall configs',
          'Test change control',
          'Verify standards'
        ],
        evidence: [
          'firewall-config.json',
          'change-control-log.xlsx',
          'network-diagram.pdf'
        ]
      },
      // Add more PCI-DSS controls...
    ]);
  }

  /**
   * Private: Initialize HIPAA controls
   */
  private initializeHIPAAControls(): void {
    this.controlMappings.set(ComplianceStandard.HIPAA, [
      {
        id: '164.308(a)(1)',
        name: 'Security Management Process',
        description: 'Implement policies and procedures to prevent, detect, contain, and correct security violations',
        category: 'Administrative Safeguards',
        requirements: [
          'Risk assessment performed',
          'Risk management implemented',
          'Sanction policy established',
          'Information system review'
        ],
        testProcedures: [
          'Review risk assessment',
          'Verify risk management',
          'Check sanction policy',
          'Test system review'
        ],
        evidence: [
          'risk-assessment.pdf',
          'risk-register.xlsx',
          'sanction-policy.pdf',
          'system-review-log.json'
        ]
      },
      // Add more HIPAA controls...
    ]);
  }

  /**
   * Private: Assess individual control
   */
  private async assessControl(
    mapping: StandardControlMapping,
    auditTrail: AuditTrail
  ): Promise<{
    implemented: boolean;
    score: number;
    strength: string;
    gap: string;
    severity: 'critical' | 'high' | 'medium' | 'low';
    remediation: string;
    effort: number;
    evidence: string[];
  }> {
    // Check for evidence in audit trail
    const evidence: string[] = [];
    let requirementsMet = 0;

    for (const requirement of mapping.requirements) {
      const hasEvidence = await this.checkRequirementEvidence(
        requirement,
        auditTrail
      );
      if (hasEvidence) {
        requirementsMet++;
        evidence.push(requirement);
      }
    }

    const score = mapping.requirements.length > 0
      ? (requirementsMet / mapping.requirements.length) * 100
      : 0;

    const implemented = score >= 80; // 80% threshold

    // Determine severity if not implemented
    let severity: 'critical' | 'high' | 'medium' | 'low' = 'low';
    if (!implemented) {
      if (score < 20) severity = 'critical';
      else if (score < 40) severity = 'high';
      else if (score < 60) severity = 'medium';
    }

    // Generate strength or gap description
    const strength = implemented
      ? `${mapping.name} effectively implemented with ${score.toFixed(0)}% coverage`
      : '';
    
    const gap = !implemented
      ? `${mapping.name} only ${score.toFixed(0)}% implemented, missing ${mapping.requirements.length - requirementsMet} requirements`
      : '';

    // Estimate remediation effort
    const effort = !implemented
      ? (mapping.requirements.length - requirementsMet) * 8 // 8 hours per requirement
      : 0;

    const remediation = !implemented
      ? `Implement missing requirements: ${mapping.requirements
          .filter((r, i) => !evidence.includes(r))
          .join(', ')}`
      : '';

    return {
      implemented,
      score,
      strength,
      gap,
      severity,
      remediation,
      effort,
      evidence
    };
  }

  /**
   * Private: Check requirement evidence
   */
  private async checkRequirementEvidence(
    requirement: string,
    auditTrail: AuditTrail
  ): Promise<boolean> {
    // Search for evidence in audit trail entries
    const keywords = requirement.toLowerCase().split(' ');
    
    for (const entry of auditTrail.entries) {
      const entryText = `${entry.description} ${entry.action}`.toLowerCase();
      const hasKeywords = keywords.filter(k => k.length > 3)
        .some(keyword => entryText.includes(keyword));
      
      if (hasKeywords && entry.evidence) {
        return true;
      }
    }

    // Check attestations
    for (const attestation of auditTrail.attestations) {
      if (
        attestation.requirement.toLowerCase().includes(requirement.toLowerCase()) &&
        attestation.status === 'compliant'
      ) {
        return true;
      }
    }

    return false;
  }

  /**
   * Private: Create controls from assessment
   */
  private async createControls(
    assessment: ComplianceAssessment,
    auditTrail: AuditTrail
  ): Promise<ComplianceControl[]> {
    const controls: ComplianceControl[] = [];
    const mappings = this.controlMappings.get(assessment.standard) ?? [];

    for (const mapping of mappings) {
      const gap = assessment.gaps.find(g => g.controlId === mapping.id);
      
      const control: ComplianceControl = {
        id: mapping.id,
        name: mapping.name,
        description: mapping.description,
        category: mapping.category,
        status: gap ? 'not_implemented' : 'implemented',
        evidence: mapping.evidence,
        gaps: gap ? [gap.gapDescription] : undefined,
        remediationPlan: gap?.remediationPlan,
        deadline: gap?.deadline
      };

      controls.push(control);
    }

    return controls;
  }

  /**
   * Private: Identify findings
   */
  private async identifyFindings(
    assessment: ComplianceAssessment,
    auditTrail: AuditTrail
  ): Promise<ComplianceFinding[]> {
    const findings: ComplianceFinding[] = [];

    // Create findings from gaps
    for (const gap of assessment.gaps) {
      const finding: ComplianceFinding = {
        id: uuidv4(),
        severity: gap.severity,
        title: `${gap.controlName} Not Implemented`,
        description: gap.gapDescription,
        controlId: gap.controlId,
        recommendation: gap.remediationPlan,
        status: 'open',
        dueDate: gap.deadline
      };

      findings.push(finding);
    }

    // Check for additional findings in audit trail
    for (const entry of auditTrail.entries) {
      if (
        entry.type === 'compliance_check' &&
        entry.status === 'failure'
      ) {
        const finding: ComplianceFinding = {
          id: uuidv4(),
          severity: entry.impact?.severity === 'critical' ? 'critical' :
                   entry.impact?.severity === 'high' ? 'high' :
                   entry.impact?.severity === 'medium' ? 'medium' : 'low',
          title: entry.action,
          description: entry.description,
          controlId: entry.metadata.controlId ?? 'unknown',
          recommendation: 'Review and address compliance failure',
          status: 'open',
          dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
        };

        findings.push(finding);
      }
    }

    return findings;
  }

  /**
   * Private: Generate recommendations
   */
  private generateRecommendations(
    assessment: ComplianceAssessment,
    findings: ComplianceFinding[]
  ): string[] {
    const recommendations: string[] = [];

    // Priority-based recommendations
    const criticalFindings = findings.filter(f => f.severity === 'critical');
    if (criticalFindings.length > 0) {
      recommendations.push(
        `Address ${criticalFindings.length} critical findings immediately to prevent compliance violations`
      );
    }

    // Score-based recommendations
    if (assessment.score < 50) {
      recommendations.push(
        'Implement a comprehensive compliance improvement program',
        'Consider engaging external compliance consultants',
        'Establish dedicated compliance team'
      );
    } else if (assessment.score < 80) {
      recommendations.push(
        'Focus on high-priority control gaps',
        'Implement continuous monitoring',
        'Enhance documentation and evidence collection'
      );
    } else {
      recommendations.push(
        'Maintain current compliance posture',
        'Implement automation for compliance monitoring',
        'Prepare for next assessment cycle'
      );
    }

    // Gap-specific recommendations
    const categoryGaps = new Map<string, number>();
    for (const gap of assessment.gaps) {
      const mapping = this.controlMappings
        .get(assessment.standard)
        ?.find(m => m.id === gap.controlId);
      
      if (mapping) {
        const count = categoryGaps.get(mapping.category) ?? 0;
        categoryGaps.set(mapping.category, count + 1);
      }
    }

    for (const [category, count] of categoryGaps) {
      if (count > 2) {
        recommendations.push(
          `Review and strengthen ${category} controls (${count} gaps identified)`
        );
      }
    }

    return recommendations;
  }

  /**
   * Private: Generate assessment recommendations
   */
  private generateAssessmentRecommendations(
    gaps: ComplianceGap[],
    score: number
  ): string[] {
    const recommendations: string[] = [];

    // Critical gaps
    const criticalGaps = gaps.filter(g => g.severity === 'critical');
    if (criticalGaps.length > 0) {
      for (const gap of criticalGaps) {
        recommendations.push(
          `CRITICAL: ${gap.remediationPlan}`
        );
      }
    }

    // Score-based
    if (score < 60) {
      recommendations.push(
        'Establish compliance task force',
        'Develop 90-day improvement plan',
        'Increase compliance budget'
      );
    }

    // Effort-based
    const totalEffort = gaps.reduce((sum, g) => sum + g.estimatedEffort, 0);
    if (totalEffort > 500) {
      recommendations.push(
        'Consider phased remediation approach',
        'Allocate additional resources',
        'Prioritize quick wins'
      );
    }

    return recommendations;
  }

  /**
   * Private: Get standard name
   */
  private getStandardName(standard: ComplianceStandard): string {
    const names: Record<ComplianceStandard, string> = {
      [ComplianceStandard.SOC2_TYPE_II]: 'SOC 2 Type II',
      [ComplianceStandard.ISO_27001]: 'ISO 27001:2022',
      [ComplianceStandard.GDPR]: 'General Data Protection Regulation',
      [ComplianceStandard.CCPA]: 'California Consumer Privacy Act',
      [ComplianceStandard.HIPAA]: 'Health Insurance Portability and Accountability Act',
      [ComplianceStandard.PCI_DSS]: 'Payment Card Industry Data Security Standard',
      [ComplianceStandard.FedRAMP]: 'Federal Risk and Authorization Management Program',
      [ComplianceStandard.NIST_CSF]: 'NIST Cybersecurity Framework',
      [ComplianceStandard.CIS_CONTROLS]: 'CIS Critical Security Controls'
    };
    return names[standard] ?? standard;
  }

  /**
   * Private: Get standard version
   */
  private getStandardVersion(standard: ComplianceStandard): string {
    const versions: Record<ComplianceStandard, string> = {
      [ComplianceStandard.SOC2_TYPE_II]: '2017',
      [ComplianceStandard.ISO_27001]: '2022',
      [ComplianceStandard.GDPR]: '2016/679',
      [ComplianceStandard.CCPA]: '2018',
      [ComplianceStandard.HIPAA]: '1996',
      [ComplianceStandard.PCI_DSS]: '4.0',
      [ComplianceStandard.FedRAMP]: '2022',
      [ComplianceStandard.NIST_CSF]: '2.0',
      [ComplianceStandard.CIS_CONTROLS]: 'v8'
    };
    return versions[standard] ?? '1.0';
  }

  /**
   * Private: Sign report
   */
  private async signReport(
    report: ComplianceReport,
    auditor: Actor
  ): Promise<DigitalSignature> {
    // In production, use real cryptographic signing
    return {
      algorithm: 'RSA-SHA256',
      signature: await this.tcode.hash(JSON.stringify(report)),
      publicKey: 'mock-public-key',
      signedBy: auditor,
      signedAt: new Date(),
      verified: false
    };
  }

  /**
   * Private: Calculate consistency
   */
  private calculateConsistency(values: number[]): number {
    if (values.length < 2) return 100;

    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const variance = values.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / values.length;
    const stdDev = Math.sqrt(variance);
    
    // Consistency as inverse of coefficient of variation
    const cv = mean > 0 ? (stdDev / mean) : 0;
    return Math.max(0, Math.min(100, (1 - cv) * 100));
  }

  /**
   * Private: Determine required resources
   */
  private determineRequiredResources(report: ComplianceReport): string[] {
    const resources: Set<string> = new Set();

    // Based on findings
    for (const finding of report.findings) {
      if (finding.severity === 'critical') {
        resources.add('Senior Compliance Officer');
        resources.add('Legal Counsel');
      }
      if (finding.controlId.includes('technical')) {
        resources.add('Security Engineer');
      }
      if (finding.controlId.includes('policy')) {
        resources.add('Policy Writer');
      }
    }

    // Based on controls
    for (const control of report.controls) {
      if (control.status !== 'implemented') {
        if (control.category.includes('Technical')) {
          resources.add('IT Specialist');
        }
        if (control.category.includes('Administrative')) {
          resources.add('Compliance Analyst');
        }
      }
    }

    // Always include
    resources.add('Compliance Manager');
    resources.add('Internal Auditor');

    return Array.from(resources);
  }

  /**
   * Private: Generate HTML report
   */
  private generateHTMLReport(report: ComplianceReport): string {
    // Simplified HTML generation
    let html = `<!DOCTYPE html>
<html>
<head>
    <title>Compliance Report - ${this.getStandardName(report.standard)}</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 40px; }
        h1 { color: #333; }
        .status { padding: 5px 10px; border-radius: 3px; }
        .compliant { background: #4CAF50; color: white; }
        .non_compliant { background: #f44336; color: white; }
        .partial { background: #FF9800; color: white; }
        table { width: 100%; border-collapse: collapse; margin: 20px 0; }
        th, td { padding: 10px; border: 1px solid #ddd; text-align: left; }
        th { background: #f5f5f5; }
    </style>
</head>
<body>
    <h1>Compliance Report</h1>
    <h2>${this.getStandardName(report.standard)}</h2>
    <p><strong>Assessment Date:</strong> ${format(report.assessmentDate, 'yyyy-MM-dd')}</p>
    <p><strong>Status:</strong> <span class="status ${report.overallStatus}">${report.overallStatus}</span></p>
    
    <h3>Controls</h3>
    <table>
        <tr>
            <th>ID</th>
            <th>Name</th>
            <th>Status</th>
            <th>Category</th>
        </tr>`;

    for (const control of report.controls) {
      html += `
        <tr>
            <td>${control.id}</td>
            <td>${control.name}</td>
            <td>${control.status}</td>
            <td>${control.category}</td>
        </tr>`;
    }

    html += `
    </table>
    
    <h3>Findings</h3>
    <table>
        <tr>
            <th>Severity</th>
            <th>Title</th>
            <th>Status</th>
            <th>Due Date</th>
        </tr>`;

    for (const finding of report.findings) {
      html += `
        <tr>
            <td>${finding.severity}</td>
            <td>${finding.title}</td>
            <td>${finding.status}</td>
            <td>${finding.dueDate ? format(finding.dueDate, 'yyyy-MM-dd') : 'N/A'}</td>
        </tr>`;
    }

    html += `
    </table>
    
    <h3>Recommendations</h3>
    <ul>`;

    for (const rec of report.recommendations) {
      html += `<li>${rec}</li>`;
    }

    html += `
    </ul>
</body>
</html>`;

    return html;
  }

  /**
   * Private: Generate Markdown report
   */
  private generateMarkdownReport(report: ComplianceReport): string {
    let md = `# Compliance Report\n\n`;
    md += `## ${this.getStandardName(report.standard)}\n\n`;
    md += `**Assessment Date:** ${format(report.assessmentDate, 'yyyy-MM-dd')}\n`;
    md += `**Valid Until:** ${report.validUntil ? format(report.validUntil, 'yyyy-MM-dd') : 'N/A'}\n`;
    md += `**Overall Status:** ${report.overallStatus}\n\n`;

    // Executive summary
    md += this.generateExecutiveSummary(report);
    md += '\n';

    // Controls
    md += `## Controls Assessment\n\n`;
    md += `| ID | Name | Status | Category |\n`;
    md += `|----|------|--------|----------|\n`;
    
    for (const control of report.controls) {
      md += `| ${control.id} | ${control.name} | ${control.status} | ${control.category} |\n`;
    }
    md += '\n';

    // Findings
    md += `## Findings\n\n`;
    
    for (const finding of report.findings) {
      md += `### ${finding.title}\n`;
      md += `**Severity:** ${finding.severity}\n`;
      md += `**Status:** ${finding.status}\n`;
      md += `**Description:** ${finding.description}\n`;
      md += `**Recommendation:** ${finding.recommendation}\n`;
      md += `**Due Date:** ${finding.dueDate ? format(finding.dueDate, 'yyyy-MM-dd') : 'N/A'}\n\n`;
    }

    // Recommendations
    md += `## Recommendations\n\n`;
    for (const rec of report.recommendations) {
      md += `- ${rec}\n`;
    }

    // Signature
    if (report.signature) {
      md += `\n## Signature\n\n`;
      md += `**Signed By:** ${report.auditor?.name}\n`;
      md += `**Date:** ${report.signature.signedAt}\n`;
      md += `**Signature:** ${report.signature.signature.substring(0, 20)}...\n`;
    }

    return md;
  }

  /**
   * Private: Generate PDF report (mock)
   */
  private async generatePDFReport(report: ComplianceReport): Promise<string> {
    // In production, use a real PDF library
    // For now, return a mock base64 PDF
    const content = this.generateMarkdownReport(report);
    const base64 = Buffer.from(content).toString('base64');
    return `data:application/pdf;base64,${base64}`;
  }
}

/**
 * Remediation phase interface
 */
interface RemediationPhase {
  id: string;
  name: string;
  description: string;
  findings: ComplianceFinding[];
  startDate: Date;
  endDate: Date;
  estimatedEffort: number;
  priority: 'critical' | 'high' | 'medium' | 'low';
}

export default ComplianceReporter;
