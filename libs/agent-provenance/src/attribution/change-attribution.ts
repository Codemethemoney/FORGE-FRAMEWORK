/**
 * @fileoverview Change attribution system for tracking who changed what and why
 * @module @forge/agent-provenance/attribution
 * @description Tracks and attributes changes to specific actors with reasoning
 */

import { v4 as uuidv4 } from 'uuid';
import { TCode, TCodeHash } from '@forge/tcode-core';
import {
  ChangeAttribution,
  FileChange,
  Actor,
  Impact,
  ProvenanceEntry,
  ProvenanceType,
  ProvenanceStatus
} from '../types';
import { AttributionError } from '../errors';

/**
 * Attribution configuration
 */
export interface AttributionConfig {
  trackingEnabled?: boolean;
  requireApproval?: boolean;
  minimumReviewers?: number;
  autoAttributeFromGit?: boolean;
  impactAnalysis?: boolean;
  codeOwners?: CodeOwnerRule[];
}

/**
 * Code owner rule for automatic attribution
 */
export interface CodeOwnerRule {
  pattern: string | RegExp;
  owners: Actor[];
  requireAllApprovals?: boolean;
}

/**
 * Attribution context for a change
 */
export interface AttributionContext {
  change: FileChange;
  author: Actor;
  timestamp: Date;
  reason: string;
  ticket?: string;
  pullRequest?: string;
  commit?: string;
  reviewComments?: ReviewComment[];
}

/**
 * Review comment
 */
export interface ReviewComment {
  reviewer: Actor;
  comment: string;
  timestamp: Date;
  resolved: boolean;
  severity?: 'blocking' | 'major' | 'minor' | 'suggestion';
}

/**
 * Attribution analysis result
 */
export interface AttributionAnalysis {
  primaryAuthor: Actor;
  contributors: Actor[];
  reviewers: Actor[];
  approvers: Actor[];
  ownership: number; // percentage
  complexity: number;
  risk: 'low' | 'medium' | 'high';
  requiresAdditionalReview: boolean;
}

/**
 * Change attribution manager implementation
 */
export class ChangeAttributionManager {
  private attributions: Map<string, ChangeAttribution> = new Map();
  private changeHistory: Map<string, ChangeAttribution[]> = new Map();
  private ownershipMap: Map<string, Actor[]> = new Map();
  private config: Required<AttributionConfig>;
  private tcode: TCode;

  constructor(config: AttributionConfig = {}) {
    this.config = {
      trackingEnabled: config.trackingEnabled ?? true,
      requireApproval: config.requireApproval ?? false,
      minimumReviewers: config.minimumReviewers ?? 1,
      autoAttributeFromGit: config.autoAttributeFromGit ?? true,
      impactAnalysis: config.impactAnalysis ?? true,
      codeOwners: config.codeOwners ?? []
    };

    this.tcode = new TCode();
    
    // Initialize code ownership
    this.initializeCodeOwnership();
  }

  /**
   * Attribute a change to an actor
   */
  async attributeChange(
    context: AttributionContext
  ): Promise<ChangeAttribution> {
    // Validate context
    this.validateContext(context);

    // Analyze attribution
    const analysis = await this.analyzeAttribution(context);

    // Check if approval required
    if (this.config.requireApproval) {
      await this.validateApprovals(context, analysis);
    }

    // Calculate impact
    const impact = this.config.impactAnalysis
      ? await this.calculateImpact(context.change)
      : this.getDefaultImpact();

    // Create attribution
    const attribution: ChangeAttribution = {
      id: uuidv4(),
      change: context.change,
      author: context.author,
      timestamp: context.timestamp,
      reason: context.reason,
      ticket: context.ticket,
      reviewers: analysis.reviewers,
      approvedBy: analysis.approvers[0],
      approvedAt: analysis.approvers.length > 0 ? new Date() : undefined,
      impact,
      provenanceEntryId: uuidv4()
    };

    // Store attribution
    this.attributions.set(attribution.id, attribution);
    
    // Add to history
    this.addToHistory(context.change.path, attribution);

    // Update ownership if needed
    if (analysis.ownership > 50) {
      await this.updateOwnership(context.change.path, context.author);
    }

    return attribution;
  }

  /**
   * Get attribution for a file
   */
  async getFileAttribution(filePath: string): Promise<ChangeAttribution[]> {
    return this.changeHistory.get(filePath) ?? [];
  }

  /**
   * Get owner of a file
   */
  async getFileOwner(filePath: string): Promise<Actor[]> {
    // Check explicit ownership
    const explicitOwners = this.ownershipMap.get(filePath);
    if (explicitOwners) {
      return explicitOwners;
    }

    // Check code owner rules
    for (const rule of this.config.codeOwners) {
      if (this.matchesPattern(filePath, rule.pattern)) {
        return rule.owners;
      }
    }

    // Return authors with most contributions
    const history = this.changeHistory.get(filePath) ?? [];
    const authorContributions = new Map<string, number>();
    
    for (const attr of history) {
      const count = authorContributions.get(attr.author.id) ?? 0;
      authorContributions.set(attr.author.id, count + 1);
    }

    // Sort by contributions
    const sorted = Array.from(authorContributions.entries())
      .sort((a, b) => b[1] - a[1]);

    if (sorted.length > 0) {
      const topAuthorId = sorted[0][0];
      const topAuthor = history.find(h => h.author.id === topAuthorId)?.author;
      return topAuthor ? [topAuthor] : [];
    }

    return [];
  }

  /**
   * Calculate blame for a file
   */
  async calculateBlame(
    filePath: string,
    lines?: number[]
  ): Promise<Map<number, ChangeAttribution>> {
    const blame = new Map<number, ChangeAttribution>();
    const history = this.changeHistory.get(filePath) ?? [];

    // Simplified blame calculation
    // In production, would integrate with actual git blame
    for (const [index, attr] of history.entries()) {
      if (!lines || lines.includes(index)) {
        blame.set(index, attr);
      }
    }

    return blame;
  }

  /**
   * Transfer ownership
   */
  async transferOwnership(
    filePath: string,
    fromActor: Actor,
    toActor: Actor,
    reason: string
  ): Promise<void> {
    const currentOwners = await this.getFileOwner(filePath);
    
    if (!currentOwners.find(o => o.id === fromActor.id)) {
      throw new AttributionError(
        `${fromActor.name} is not an owner of ${filePath}`
      );
    }

    // Update ownership
    const newOwners = currentOwners.filter(o => o.id !== fromActor.id);
    newOwners.push(toActor);
    this.ownershipMap.set(filePath, newOwners);

    // Create transfer attribution
    const transferAttribution: ChangeAttribution = {
      id: uuidv4(),
      change: {
        path: filePath,
        action: 'modified',
        additions: 0,
        deletions: 0
      },
      author: toActor,
      timestamp: new Date(),
      reason: `Ownership transfer: ${reason}`,
      reviewers: [fromActor],
      approvedBy: fromActor,
      approvedAt: new Date(),
      impact: this.getDefaultImpact(),
      provenanceEntryId: uuidv4()
    };

    this.attributions.set(transferAttribution.id, transferAttribution);
    this.addToHistory(filePath, transferAttribution);
  }

  /**
   * Analyze contribution statistics
   */
  async analyzeContributions(
    filePath?: string,
    timeRange?: { start: Date; end: Date }
  ): Promise<{
    topContributors: Array<{ actor: Actor; contributions: number; percentage: number }>;
    changeFrequency: number;
    averageImpact: string;
    riskProfile: string;
    churn: number;
  }> {
    // Get relevant history
    const history = filePath
      ? this.changeHistory.get(filePath) ?? []
      : Array.from(this.attributions.values());

    // Filter by time range if provided
    const filteredHistory = timeRange
      ? history.filter(
          h => h.timestamp >= timeRange.start && h.timestamp <= timeRange.end
        )
      : history;

    // Calculate contributor statistics
    const contributorStats = new Map<string, { actor: Actor; count: number }>();
    let totalChanges = 0;
    let totalAdditions = 0;
    let totalDeletions = 0;
    const impacts = new Map<string, number>();

    for (const attr of filteredHistory) {
      // Count contributions
      const stats = contributorStats.get(attr.author.id) ?? {
        actor: attr.author,
        count: 0
      };
      stats.count++;
      contributorStats.set(attr.author.id, stats);
      
      totalChanges++;
      totalAdditions += attr.change.additions;
      totalDeletions += attr.change.deletions;

      // Count impacts
      const impactLevel = attr.impact.severity;
      impacts.set(impactLevel, (impacts.get(impactLevel) ?? 0) + 1);
    }

    // Calculate top contributors
    const topContributors = Array.from(contributorStats.values())
      .sort((a, b) => b.count - a.count)
      .map(stats => ({
        actor: stats.actor,
        contributions: stats.count,
        percentage: totalChanges > 0 ? (stats.count / totalChanges) * 100 : 0
      }));

    // Calculate change frequency (changes per day)
    const timeSpan = timeRange
      ? timeRange.end.getTime() - timeRange.start.getTime()
      : filteredHistory.length > 0
      ? new Date().getTime() - Math.min(...filteredHistory.map(h => h.timestamp.getTime()))
      : 1;
    
    const days = timeSpan / (1000 * 60 * 60 * 24);
    const changeFrequency = days > 0 ? totalChanges / days : 0;

    // Calculate average impact
    const impactCounts = Array.from(impacts.entries());
    const mostCommonImpact = impactCounts.length > 0
      ? impactCounts.sort((a, b) => b[1] - a[1])[0][0]
      : 'low';

    // Determine risk profile
    const criticalChanges = impacts.get('critical') ?? 0;
    const highChanges = impacts.get('high') ?? 0;
    const riskScore = (criticalChanges * 4 + highChanges * 2) / totalChanges;
    const riskProfile = riskScore > 2 ? 'high' : riskScore > 1 ? 'medium' : 'low';

    // Calculate code churn
    const churn = totalAdditions + totalDeletions;

    return {
      topContributors,
      changeFrequency,
      averageImpact: mostCommonImpact,
      riskProfile,
      churn
    };
  }

  /**
   * Generate attribution report
   */
  async generateReport(
    options?: {
      filePaths?: string[];
      timeRange?: { start: Date; end: Date };
      groupBy?: 'author' | 'file' | 'date' | 'impact';
    }
  ): Promise<string> {
    let report = '# Change Attribution Report\n\n';
    report += `Generated: ${new Date().toISOString()}\n\n`;

    // Get relevant attributions
    let attributions = Array.from(this.attributions.values());

    // Filter by file paths
    if (options?.filePaths) {
      attributions = attributions.filter(a =>
        options.filePaths!.includes(a.change.path)
      );
    }

    // Filter by time range
    if (options?.timeRange) {
      attributions = attributions.filter(
        a =>
          a.timestamp >= options.timeRange!.start &&
          a.timestamp <= options.timeRange!.end
      );
    }

    // Group results
    const groupBy = options?.groupBy ?? 'author';
    const grouped = this.groupAttributions(attributions, groupBy);

    // Generate sections
    for (const [key, attrs] of grouped) {
      report += `## ${key}\n\n`;
      
      // Statistics for group
      const additions = attrs.reduce((sum, a) => sum + a.change.additions, 0);
      const deletions = attrs.reduce((sum, a) => sum + a.change.deletions, 0);
      
      report += `- **Changes:** ${attrs.length}\n`;
      report += `- **Additions:** +${additions}\n`;
      report += `- **Deletions:** -${deletions}\n`;
      report += `- **Net:** ${additions - deletions}\n\n`;

      // List changes
      report += '### Changes\n\n';
      for (const attr of attrs) {
        report += `- **${attr.change.path}** (${attr.change.action})\n`;
        report += `  - Author: ${attr.author.name}\n`;
        report += `  - Date: ${attr.timestamp.toISOString()}\n`;
        report += `  - Reason: ${attr.reason}\n`;
        if (attr.ticket) {
          report += `  - Ticket: ${attr.ticket}\n`;
        }
        if (attr.impact) {
          report += `  - Impact: ${attr.impact.severity}\n`;
        }
        report += '\n';
      }
    }

    // Overall statistics
    report += '## Overall Statistics\n\n';
    const stats = await this.analyzeContributions(
      undefined,
      options?.timeRange
    );
    
    report += `- **Total Changes:** ${attributions.length}\n`;
    report += `- **Change Frequency:** ${stats.changeFrequency.toFixed(2)} per day\n`;
    report += `- **Code Churn:** ${stats.churn}\n`;
    report += `- **Risk Profile:** ${stats.riskProfile}\n`;
    report += `- **Average Impact:** ${stats.averageImpact}\n\n`;

    // Top contributors
    report += '### Top Contributors\n\n';
    for (const contributor of stats.topContributors.slice(0, 10)) {
      report += `1. **${contributor.actor.name}** - ${contributor.contributions} changes (${contributor.percentage.toFixed(1)}%)\n`;
    }

    return report;
  }

  /**
   * Export attribution data
   */
  async exportAttributions(
    format: 'json' | 'csv',
    options?: {
      filePaths?: string[];
      timeRange?: { start: Date; end: Date };
    }
  ): Promise<string> {
    // Get relevant attributions
    let attributions = Array.from(this.attributions.values());

    // Apply filters
    if (options?.filePaths) {
      attributions = attributions.filter(a =>
        options.filePaths!.includes(a.change.path)
      );
    }

    if (options?.timeRange) {
      attributions = attributions.filter(
        a =>
          a.timestamp >= options.timeRange!.start &&
          a.timestamp <= options.timeRange!.end
      );
    }

    switch (format) {
      case 'json':
        return JSON.stringify(attributions, null, 2);
      case 'csv':
        return this.exportToCSV(attributions);
      default:
        throw new AttributionError(`Unsupported export format: ${format}`);
    }
  }

  /**
   * Convert to provenance entry
   */
  async toProvenanceEntry(attributionId: string): Promise<ProvenanceEntry> {
    const attribution = this.attributions.get(attributionId);

    if (!attribution) {
      throw new AttributionError(`Attribution not found: ${attributionId}`);
    }

    const entry: ProvenanceEntry = {
      id: attribution.provenanceEntryId,
      type: ProvenanceType.CODE_MODIFICATION,
      timestamp: attribution.timestamp,
      actor: attribution.author,
      action: `FILE_${attribution.change.action.toUpperCase()}`,
      description: `${attribution.change.action} ${attribution.change.path}: ${attribution.reason}`,
      hash: await this.tcode.hash(JSON.stringify(attribution)),
      metadata: {
        attributionId: attribution.id,
        filePath: attribution.change.path,
        additions: attribution.change.additions,
        deletions: attribution.change.deletions,
        ticket: attribution.ticket,
        reviewers: attribution.reviewers?.map(r => r.id),
        approvedBy: attribution.approvedBy?.id,
        approvedAt: attribution.approvedAt?.toISOString()
      },
      tags: ['attribution', attribution.change.action],
      version: '1.0',
      status: attribution.approvedAt
        ? ProvenanceStatus.SUCCESS
        : ProvenanceStatus.PENDING,
      impact: attribution.impact
    };

    return entry;
  }

  /**
   * Private: Initialize code ownership
   */
  private initializeCodeOwnership(): void {
    // Default ownership rules if not provided
    if (this.config.codeOwners.length === 0) {
      this.config.codeOwners = [
        {
          pattern: /^src\/core\//,
          owners: [
            {
              id: 'core-team',
              type: 'system' as any,
              name: 'Core Team'
            }
          ]
        },
        {
          pattern: /^tests?\//,
          owners: [
            {
              id: 'qa-team',
              type: 'system' as any,
              name: 'QA Team'
            }
          ]
        }
      ];
    }
  }

  /**
   * Private: Validate context
   */
  private validateContext(context: AttributionContext): void {
    if (!context.change) {
      throw new AttributionError('Change information required');
    }
    if (!context.author) {
      throw new AttributionError('Author information required');
    }
    if (!context.reason) {
      throw new AttributionError('Reason for change required');
    }
    if (context.reason.length < 10) {
      throw new AttributionError('Reason must be at least 10 characters');
    }
  }

  /**
   * Private: Analyze attribution
   */
  private async analyzeAttribution(
    context: AttributionContext
  ): Promise<AttributionAnalysis> {
    // Get file history
    const history = this.changeHistory.get(context.change.path) ?? [];

    // Calculate ownership percentage
    const authorChanges = history.filter(h => h.author.id === context.author.id).length;
    const ownership = history.length > 0
      ? (authorChanges / history.length) * 100
      : 100;

    // Identify contributors
    const contributorSet = new Set<string>();
    for (const attr of history) {
      contributorSet.add(attr.author.id);
    }
    const contributors = Array.from(contributorSet)
      .map(id => history.find(h => h.author.id === id)?.author)
      .filter((a): a is Actor => a !== undefined);

    // Extract reviewers and approvers from context
    const reviewers = context.reviewComments
      ?.map(c => c.reviewer) ?? [];
    
    const approvers = context.reviewComments
      ?.filter(c => !c.severity || c.severity === 'suggestion')
      .map(c => c.reviewer) ?? [];

    // Calculate complexity
    const complexity = this.calculateComplexity(context.change);

    // Determine risk
    let risk: AttributionAnalysis['risk'] = 'low';
    if (complexity > 100) risk = 'high';
    else if (complexity > 50) risk = 'medium';

    // Check if additional review required
    const requiresAdditionalReview = 
      risk === 'high' ||
      (this.config.requireApproval && reviewers.length < this.config.minimumReviewers);

    return {
      primaryAuthor: context.author,
      contributors,
      reviewers,
      approvers,
      ownership,
      complexity,
      risk,
      requiresAdditionalReview
    };
  }

  /**
   * Private: Validate approvals
   */
  private async validateApprovals(
    context: AttributionContext,
    analysis: AttributionAnalysis
  ): Promise<void> {
    if (analysis.approvers.length === 0) {
      throw new AttributionError('No approvals found for change requiring approval');
    }

    // Check code owner approval if needed
    const owners = await this.getFileOwner(context.change.path);
    if (owners.length > 0) {
      const hasOwnerApproval = analysis.approvers.some(a =>
        owners.find(o => o.id === a.id)
      );

      if (!hasOwnerApproval) {
        throw new AttributionError('Code owner approval required');
      }
    }

    // Check minimum reviewers
    if (analysis.reviewers.length < this.config.minimumReviewers) {
      throw new AttributionError(
        `Minimum ${this.config.minimumReviewers} reviewers required, found ${analysis.reviewers.length}`
      );
    }
  }

  /**
   * Private: Calculate impact
   */
  private async calculateImpact(change: FileChange): Promise<Impact> {
    // Determine severity based on file and changes
    let severity: Impact['severity'] = 'low';
    
    // Critical files
    if (this.isCriticalFile(change.path)) {
      severity = 'high';
    }
    
    // Large changes
    if (change.additions + change.deletions > 500) {
      severity = severity === 'high' ? 'critical' : 'high';
    }

    // Determine scope
    let scope: Impact['scope'] = 'isolated';
    
    if (change.path.includes('config') || change.path.includes('core')) {
      scope = 'global';
    } else if (change.path.includes('lib') || change.path.includes('shared')) {
      scope = 'regional';
    } else if (change.path.includes('component') || change.path.includes('module')) {
      scope = 'local';
    }

    // Identify affected components
    const affected = this.identifyAffectedComponents(change.path);

    // Calculate metrics
    const metrics = {
      performance: this.estimatePerformanceImpact(change),
      availability: 100, // Default to no impact
      security: this.estimateSecurityImpact(change),
      compliance: 100 // Default to no impact
    };

    return {
      severity,
      scope,
      affected,
      metrics
    };
  }

  /**
   * Private: Get default impact
   */
  private getDefaultImpact(): Impact {
    return {
      severity: 'low',
      scope: 'isolated',
      affected: []
    };
  }

  /**
   * Private: Add to history
   */
  private addToHistory(filePath: string, attribution: ChangeAttribution): void {
    const history = this.changeHistory.get(filePath) ?? [];
    history.push(attribution);
    
    // Limit history size
    const maxHistory = 1000;
    if (history.length > maxHistory) {
      history.shift();
    }
    
    this.changeHistory.set(filePath, history);
  }

  /**
   * Private: Update ownership
   */
  private async updateOwnership(filePath: string, actor: Actor): Promise<void> {
    const currentOwners = this.ownershipMap.get(filePath) ?? [];
    
    if (!currentOwners.find(o => o.id === actor.id)) {
      currentOwners.push(actor);
      
      // Limit to top 3 owners
      if (currentOwners.length > 3) {
        // Remove owner with least contributions
        const contributions = await this.analyzeContributions(filePath);
        const leastContributor = contributions.topContributors
          .reverse()
          .find(c => currentOwners.find(o => o.id === c.actor.id));
        
        if (leastContributor) {
          const index = currentOwners.findIndex(o => o.id === leastContributor.actor.id);
          if (index >= 0) {
            currentOwners.splice(index, 1);
          }
        }
      }
      
      this.ownershipMap.set(filePath, currentOwners);
    }
  }

  /**
   * Private: Match pattern
   */
  private matchesPattern(filePath: string, pattern: string | RegExp): boolean {
    if (typeof pattern === 'string') {
      return filePath.includes(pattern);
    }
    return pattern.test(filePath);
  }

  /**
   * Private: Calculate complexity
   */
  private calculateComplexity(change: FileChange): number {
    let complexity = 0;
    
    // Base complexity from changes
    complexity += change.additions * 0.5;
    complexity += change.deletions * 0.3;
    
    // Additional complexity for certain file types
    const ext = change.path.split('.').pop()?.toLowerCase();
    const complexExtensions = ['ts', 'tsx', 'js', 'jsx', 'sql', 'java', 'cpp'];
    if (ext && complexExtensions.includes(ext)) {
      complexity *= 1.5;
    }
    
    // Additional complexity for certain paths
    if (change.path.includes('core') || change.path.includes('critical')) {
      complexity *= 2;
    }
    
    return Math.round(complexity);
  }

  /**
   * Private: Check if critical file
   */
  private isCriticalFile(filePath: string): boolean {
    const criticalPatterns = [
      /security/i,
      /auth/i,
      /payment/i,
      /billing/i,
      /database/i,
      /migration/i,
      /config/i,
      /\.env/
    ];
    
    return criticalPatterns.some(pattern => pattern.test(filePath));
  }

  /**
   * Private: Identify affected components
   */
  private identifyAffectedComponents(filePath: string): string[] {
    const components: string[] = [];
    
    // Extract component from path
    const pathParts = filePath.split('/');
    
    if (pathParts.includes('src')) {
      const srcIndex = pathParts.indexOf('src');
      if (srcIndex < pathParts.length - 1) {
        components.push(pathParts[srcIndex + 1]);
      }
    }
    
    if (pathParts.includes('libs')) {
      const libIndex = pathParts.indexOf('libs');
      if (libIndex < pathParts.length - 1) {
        components.push(pathParts[libIndex + 1]);
      }
    }
    
    // Add file name as component
    const fileName = pathParts[pathParts.length - 1].split('.')[0];
    if (!components.includes(fileName)) {
      components.push(fileName);
    }
    
    return components;
  }

  /**
   * Private: Estimate performance impact
   */
  private estimatePerformanceImpact(change: FileChange): number {
    // Simple heuristic based on file type and size
    let impact = 0;
    
    const ext = change.path.split('.').pop()?.toLowerCase();
    
    // Database changes have high performance impact
    if (ext === 'sql' || change.path.includes('migration')) {
      impact = 30;
    }
    // Algorithm changes
    else if (change.path.includes('algorithm') || change.path.includes('optimizer')) {
      impact = 20;
    }
    // Configuration changes
    else if (ext === 'json' || ext === 'yaml' || ext === 'toml') {
      impact = 10;
    }
    
    // Scale by change size
    const changeSize = change.additions + change.deletions;
    if (changeSize > 100) {
      impact *= 1.5;
    }
    
    return Math.min(100, Math.max(0, 100 - impact));
  }

  /**
   * Private: Estimate security impact
   */
  private estimateSecurityImpact(change: FileChange): number {
    // Check for security-related changes
    let impact = 100; // Start with no impact
    
    if (this.isCriticalFile(change.path)) {
      impact -= 30;
    }
    
    // Check for security patterns in path
    const securityPatterns = [
      /password/i,
      /token/i,
      /secret/i,
      /key/i,
      /credential/i,
      /encrypt/i,
      /decrypt/i
    ];
    
    if (securityPatterns.some(p => p.test(change.path))) {
      impact -= 20;
    }
    
    return Math.max(0, impact);
  }

  /**
   * Private: Group attributions
   */
  private groupAttributions(
    attributions: ChangeAttribution[],
    groupBy: 'author' | 'file' | 'date' | 'impact'
  ): Map<string, ChangeAttribution[]> {
    const grouped = new Map<string, ChangeAttribution[]>();
    
    for (const attr of attributions) {
      let key: string;
      
      switch (groupBy) {
        case 'author':
          key = attr.author.name;
          break;
        case 'file':
          key = attr.change.path;
          break;
        case 'date':
          key = attr.timestamp.toISOString().split('T')[0];
          break;
        case 'impact':
          key = attr.impact.severity;
          break;
        default:
          key = 'unknown';
      }
      
      const group = grouped.get(key) ?? [];
      group.push(attr);
      grouped.set(key, group);
    }
    
    return grouped;
  }

  /**
   * Private: Export to CSV
   */
  private exportToCSV(attributions: ChangeAttribution[]): string {
    const headers = [
      'ID',
      'File',
      'Action',
      'Author',
      'Date',
      'Reason',
      'Additions',
      'Deletions',
      'Impact',
      'Ticket',
      'Approved'
    ];
    
    const rows = attributions.map(attr => [
      attr.id,
      attr.change.path,
      attr.change.action,
      attr.author.name,
      attr.timestamp.toISOString(),
      `"${attr.reason.replace(/"/g, '""')}"`,
      attr.change.additions.toString(),
      attr.change.deletions.toString(),
      attr.impact.severity,
      attr.ticket ?? '',
      attr.approvedAt ? 'Yes' : 'No'
    ]);
    
    return [
      headers.join(','),
      ...rows.map(row => row.join(','))
    ].join('\n');
  }
}

export default ChangeAttributionManager;
