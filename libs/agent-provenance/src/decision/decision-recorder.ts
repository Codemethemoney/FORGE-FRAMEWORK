/**
 * @fileoverview Decision recorder for tracking architectural and design decisions
 * @module @forge/agent-provenance/decision
 * @description Records and tracks important decisions with reasoning and alternatives
 */

import { v4 as uuidv4 } from 'uuid';
import { TCode, TCodeHash } from '@forge/tcode-core';
import {
  DecisionRecord,
  Alternative,
  Actor,
  ProvenanceEntry,
  ProvenanceType,
  ProvenanceStatus
} from '../types';
import {
  DecisionRecordError,
  ProvenanceValidationError
} from '../errors';

/**
 * Configuration for decision recorder
 */
export interface DecisionRecorderConfig {
  requireMultipleDecisionMakers?: boolean;
  minimumDecisionMakers?: number;
  requireAlternatives?: boolean;
  minimumAlternatives?: number;
  autoVersioning?: boolean;
  templateEnabled?: boolean;
  categories?: string[];
}

/**
 * Decision template for common decision types
 */
export interface DecisionTemplate {
  id: string;
  name: string;
  category: string;
  description: string;
  contextTemplate: string;
  alternativeTemplates: Alternative[];
  consequenceTemplates: string[];
  requiredFields: string[];
}

/**
 * Decision recorder implementation
 */
export class DecisionRecorder {
  private decisions: Map<string, DecisionRecord> = new Map();
  private decisionHistory: Map<string, DecisionRecord[]> = new Map();
  private templates: Map<string, DecisionTemplate> = new Map();
  private categories: Set<string>;
  private readonly config: Required<DecisionRecorderConfig>;
  private readonly tcode: TCode;

  constructor(config: DecisionRecorderConfig = {}) {
    this.config = {
      requireMultipleDecisionMakers: config.requireMultipleDecisionMakers ?? false,
      minimumDecisionMakers: config.minimumDecisionMakers ?? 1,
      requireAlternatives: config.requireAlternatives ?? true,
      minimumAlternatives: config.minimumAlternatives ?? 2,
      autoVersioning: config.autoVersioning ?? true,
      templateEnabled: config.templateEnabled ?? true,
      categories: config.categories ?? [
        'Architecture',
        'Technology',
        'Process',
        'Security',
        'Performance',
        'Data',
        'Integration',
        'User Experience'
      ]
    };

    this.categories = new Set(this.config.categories);
    this.tcode = new TCode();

    // Initialize default templates
    if (this.config.templateEnabled) {
      this.initializeDefaultTemplates();
    }
  }

  /**
   * Record a new decision
   */
  async recordDecision(
    decision: Omit<DecisionRecord, 'id' | 'decisionDate' | 'provenanceEntryId'>
  ): Promise<DecisionRecord> {
    // Validate decision
    this.validateDecision(decision);

    // Generate ID and dates
    const decisionRecord: DecisionRecord = {
      ...decision,
      id: uuidv4(),
      decisionDate: new Date(),
      provenanceEntryId: uuidv4()
    };

    // Check for superseded decisions
    if (decision.relatedDecisions) {
      await this.handleSupersededDecisions(
        decisionRecord,
        decision.relatedDecisions
      );
    }

    // Store decision
    this.decisions.set(decisionRecord.id, decisionRecord);

    // Add to history if versioning enabled
    if (this.config.autoVersioning) {
      this.addToHistory(decisionRecord);
    }

    return decisionRecord;
  }

  /**
   * Update an existing decision
   */
  async updateDecision(
    id: string,
    updates: Partial<DecisionRecord>
  ): Promise<DecisionRecord> {
    const existing = this.decisions.get(id);

    if (!existing) {
      throw new DecisionRecordError(`Decision not found: ${id}`);
    }

    if (existing.status === 'deprecated' || existing.status === 'superseded') {
      throw new DecisionRecordError(
        `Cannot update ${existing.status} decision: ${id}`
      );
    }

    // Create updated record
    const updated: DecisionRecord = {
      ...existing,
      ...updates,
      id: existing.id,
      decisionDate: existing.decisionDate,
      reviewDate: new Date()
    };

    // Validate updated decision
    this.validateDecision(updated);

    // Store updated decision
    this.decisions.set(id, updated);

    // Add to history if versioning enabled
    if (this.config.autoVersioning) {
      this.addToHistory(updated);
    }

    return updated;
  }

  /**
   * Deprecate a decision
   */
  async deprecateDecision(
    id: string,
    reason: string,
    replacementId?: string
  ): Promise<void> {
    const decision = this.decisions.get(id);

    if (!decision) {
      throw new DecisionRecordError(`Decision not found: ${id}`);
    }

    if (decision.status === 'deprecated') {
      throw new DecisionRecordError(`Decision already deprecated: ${id}`);
    }

    // Update status
    decision.status = 'deprecated';
    decision.reviewDate = new Date();

    // Add deprecation note to consequences
    decision.consequences.push(
      `DEPRECATED: ${reason}${replacementId ? ` - Replaced by ${replacementId}` : ''}`
    );

    // Link to replacement if provided
    if (replacementId) {
      const replacement = this.decisions.get(replacementId);
      if (replacement) {
        if (!replacement.relatedDecisions) {
          replacement.relatedDecisions = [];
        }
        replacement.relatedDecisions.push(id);
      }
    }

    // Store updated decision
    this.decisions.set(id, decision);
  }

  /**
   * Create decision from template
   */
  async createFromTemplate(
    templateId: string,
    data: {
      title: string;
      description: string;
      context?: string;
      decision: string;
      rationale: string;
      decisionMakers: Actor[];
      stakeholders: Actor[];
      additionalAlternatives?: Alternative[];
      additionalConsequences?: string[];
    }
  ): Promise<DecisionRecord> {
    const template = this.templates.get(templateId);

    if (!template) {
      throw new DecisionRecordError(`Template not found: ${templateId}`);
    }

    // Merge template with provided data
    const alternatives = [
      ...template.alternativeTemplates,
      ...(data.additionalAlternatives ?? [])
    ];

    const consequences = [
      ...template.consequenceTemplates,
      ...(data.additionalConsequences ?? [])
    ];

    const decision: Omit<DecisionRecord, 'id' | 'decisionDate' | 'provenanceEntryId'> = {
      title: data.title,
      description: data.description,
      context: data.context ?? template.contextTemplate,
      decision: data.decision,
      rationale: data.rationale,
      alternatives,
      consequences,
      status: 'proposed',
      decisionMakers: data.decisionMakers,
      stakeholders: data.stakeholders
    };

    return await this.recordDecision(decision);
  }

  /**
   * Query decisions
   */
  async queryDecisions(filter?: {
    status?: Array<'proposed' | 'accepted' | 'deprecated' | 'superseded'>;
    decisionMakers?: string[];
    stakeholders?: string[];
    dateRange?: { start: Date; end: Date };
    categories?: string[];
    search?: string;
  }): Promise<DecisionRecord[]> {
    let decisions = Array.from(this.decisions.values());

    if (filter) {
      // Filter by status
      if (filter.status && filter.status.length > 0) {
        decisions = decisions.filter(d => 
          filter.status!.includes(d.status)
        );
      }

      // Filter by decision makers
      if (filter.decisionMakers && filter.decisionMakers.length > 0) {
        decisions = decisions.filter(d =>
          d.decisionMakers.some(dm => 
            filter.decisionMakers!.includes(dm.id)
          )
        );
      }

      // Filter by stakeholders
      if (filter.stakeholders && filter.stakeholders.length > 0) {
        decisions = decisions.filter(d =>
          d.stakeholders.some(sh => 
            filter.stakeholders!.includes(sh.id)
          )
        );
      }

      // Filter by date range
      if (filter.dateRange) {
        decisions = decisions.filter(d =>
          d.decisionDate >= filter.dateRange!.start &&
          d.decisionDate <= filter.dateRange!.end
        );
      }

      // Filter by search term
      if (filter.search) {
        const searchLower = filter.search.toLowerCase();
        decisions = decisions.filter(d =>
          d.title.toLowerCase().includes(searchLower) ||
          d.description.toLowerCase().includes(searchLower) ||
          d.decision.toLowerCase().includes(searchLower) ||
          d.rationale.toLowerCase().includes(searchLower)
        );
      }
    }

    return decisions;
  }

  /**
   * Get decision history
   */
  async getDecisionHistory(id: string): Promise<DecisionRecord[]> {
    return this.decisionHistory.get(id) ?? [];
  }

  /**
   * Get decision impact analysis
   */
  async analyzeImpact(id: string): Promise<{
    directlyAffected: DecisionRecord[];
    indirectlyAffected: DecisionRecord[];
    potentialConflicts: Array<{
      decision: DecisionRecord;
      conflict: string;
    }>;
    dependencies: DecisionRecord[];
  }> {
    const decision = this.decisions.get(id);

    if (!decision) {
      throw new DecisionRecordError(`Decision not found: ${id}`);
    }

    const directlyAffected: DecisionRecord[] = [];
    const indirectlyAffected: DecisionRecord[] = [];
    const potentialConflicts: Array<{
      decision: DecisionRecord;
      conflict: string;
    }> = [];
    const dependencies: DecisionRecord[] = [];

    // Find related decisions
    for (const [otherId, otherDecision] of this.decisions) {
      if (otherId === id) continue;

      // Check if directly related
      if (
        decision.relatedDecisions?.includes(otherId) ||
        otherDecision.relatedDecisions?.includes(id)
      ) {
        directlyAffected.push(otherDecision);
      }

      // Check for potential conflicts
      const conflict = this.detectConflict(decision, otherDecision);
      if (conflict) {
        potentialConflicts.push({ decision: otherDecision, conflict });
      }

      // Check for dependencies
      if (this.isDependency(decision, otherDecision)) {
        dependencies.push(otherDecision);
      }
    }

    // Find indirectly affected through chain
    for (const directly of directlyAffected) {
      if (directly.relatedDecisions) {
        for (const relatedId of directly.relatedDecisions) {
          if (relatedId !== id && !directlyAffected.find(d => d.id === relatedId)) {
            const related = this.decisions.get(relatedId);
            if (related) {
              indirectlyAffected.push(related);
            }
          }
        }
      }
    }

    return {
      directlyAffected,
      indirectlyAffected,
      potentialConflicts,
      dependencies
    };
  }

  /**
   * Generate decision matrix
   */
  async generateDecisionMatrix(
    decisionIds: string[]
  ): Promise<{
    decisions: DecisionRecord[];
    criteria: string[];
    scores: Record<string, Record<string, number>>;
    weights: Record<string, number>;
    totalScores: Record<string, number>;
  }> {
    const decisions = decisionIds
      .map(id => this.decisions.get(id))
      .filter((d): d is DecisionRecord => d !== undefined);

    if (decisions.length === 0) {
      throw new DecisionRecordError('No valid decisions found');
    }

    // Extract criteria from alternatives
    const criteriaSet = new Set<string>();
    for (const decision of decisions) {
      for (const alt of decision.alternatives) {
        alt.pros.forEach(pro => criteriaSet.add(`Pro: ${pro}`));
        alt.cons.forEach(con => criteriaSet.add(`Con: ${con}`));
      }
    }

    const criteria = Array.from(criteriaSet);
    const scores: Record<string, Record<string, number>> = {};
    const weights: Record<string, number> = {};

    // Initialize scores and weights
    for (const criterion of criteria) {
      weights[criterion] = 1.0 / criteria.length; // Equal weights by default
    }

    for (const decision of decisions) {
      scores[decision.id] = {};
      for (const criterion of criteria) {
        // Simple scoring: 1 if criterion is met, 0 otherwise
        scores[decision.id][criterion] = this.evaluateCriterion(
          decision,
          criterion
        );
      }
    }

    // Calculate total scores
    const totalScores: Record<string, number> = {};
    for (const decision of decisions) {
      totalScores[decision.id] = criteria.reduce(
        (sum, criterion) => 
          sum + scores[decision.id][criterion] * weights[criterion],
        0
      );
    }

    return {
      decisions,
      criteria,
      scores,
      weights,
      totalScores
    };
  }

  /**
   * Export decisions to ADR format
   */
  async exportToADR(id: string): Promise<string> {
    const decision = this.decisions.get(id);

    if (!decision) {
      throw new DecisionRecordError(`Decision not found: ${id}`);
    }

    let adr = `# ${decision.title}\n\n`;
    adr += `* Status: ${decision.status}\n`;
    adr += `* Deciders: ${decision.decisionMakers.map(dm => dm.name).join(', ')}\n`;
    adr += `* Date: ${decision.decisionDate.toISOString().split('T')[0]}\n\n`;

    adr += `## Context and Problem Statement\n\n`;
    adr += `${decision.context}\n\n`;
    adr += `${decision.description}\n\n`;

    adr += `## Decision Drivers\n\n`;
    const drivers = decision.rationale.split('.').filter(s => s.trim());
    for (const driver of drivers) {
      adr += `* ${driver.trim()}\n`;
    }
    adr += '\n';

    adr += `## Considered Options\n\n`;
    for (const [index, alt] of decision.alternatives.entries()) {
      adr += `* Option ${index + 1}: ${alt.title}\n`;
    }
    adr += '\n';

    adr += `## Decision Outcome\n\n`;
    adr += `Chosen option: **${decision.decision}**\n\n`;
    adr += decision.rationale + '\n\n';

    if (decision.consequences.length > 0) {
      adr += `### Consequences\n\n`;
      for (const consequence of decision.consequences) {
        adr += `* ${consequence}\n`;
      }
      adr += '\n';
    }

    adr += `## Pros and Cons of the Options\n\n`;
    for (const [index, alt] of decision.alternatives.entries()) {
      adr += `### Option ${index + 1}: ${alt.title}\n\n`;
      adr += `${alt.description}\n\n`;
      
      if (alt.pros.length > 0) {
        adr += `* Good, because:\n`;
        for (const pro of alt.pros) {
          adr += `  * ${pro}\n`;
        }
      }
      
      if (alt.cons.length > 0) {
        adr += `* Bad, because:\n`;
        for (const con of alt.cons) {
          adr += `  * ${con}\n`;
        }
      }
      
      if (alt.evaluation) {
        adr += `* Evaluation: ${alt.evaluation}\n`;
      }
      
      adr += '\n';
    }

    if (decision.relatedDecisions && decision.relatedDecisions.length > 0) {
      adr += `## Links\n\n`;
      for (const relatedId of decision.relatedDecisions) {
        const related = this.decisions.get(relatedId);
        if (related) {
          adr += `* ${related.status === 'superseded' ? 'Supersedes' : 'Related to'} ${related.title}\n`;
        }
      }
    }

    return adr;
  }

  /**
   * Import decision from ADR format
   */
  async importFromADR(adrContent: string): Promise<DecisionRecord> {
    // Parse ADR content (simplified parser)
    const lines = adrContent.split('\n');
    const title = lines[0].replace(/^#\s+/, '');
    
    let status: DecisionRecord['status'] = 'proposed';
    let decisionMakers: Actor[] = [];
    let context = '';
    let description = '';
    let decision = '';
    let rationale = '';
    const alternatives: Alternative[] = [];
    const consequences: string[] = [];

    let currentSection = '';
    let currentOption: Alternative | null = null;

    for (const line of lines) {
      // Parse status
      if (line.startsWith('* Status:')) {
        const statusStr = line.replace('* Status:', '').trim().toLowerCase();
        if (['proposed', 'accepted', 'deprecated', 'superseded'].includes(statusStr)) {
          status = statusStr as DecisionRecord['status'];
        }
      }

      // Parse deciders
      if (line.startsWith('* Deciders:')) {
        const names = line.replace('* Deciders:', '').trim().split(',');
        decisionMakers = names.map(name => ({
          id: uuidv4(),
          type: 'user' as any,
          name: name.trim()
        }));
      }

      // Section headers
      if (line.startsWith('##')) {
        currentSection = line.replace(/^##\s+/, '').toLowerCase();
        currentOption = null;
      }

      // Parse sections
      if (currentSection.includes('context')) {
        if (!line.startsWith('#') && line.trim()) {
          context += line + ' ';
        }
      } else if (currentSection.includes('decision outcome')) {
        if (line.includes('Chosen option:')) {
          decision = line.replace(/.*Chosen option:\s*\*?\*?/, '').replace(/\*?\*?$/, '');
        } else if (!line.startsWith('#') && line.trim()) {
          rationale += line + ' ';
        }
      } else if (currentSection.includes('consequences')) {
        if (line.startsWith('*')) {
          consequences.push(line.replace(/^\*\s+/, ''));
        }
      } else if (currentSection.includes('option')) {
        // Parse option header
        const optionMatch = line.match(/^###\s+Option\s+\d+:\s+(.+)/);
        if (optionMatch) {
          currentOption = {
            title: optionMatch[1],
            description: '',
            pros: [],
            cons: []
          };
          alternatives.push(currentOption);
        } else if (currentOption) {
          if (line.includes('Good, because:')) {
            // Start pros section
          } else if (line.includes('Bad, because:')) {
            // Start cons section
          } else if (line.startsWith('  *')) {
            const item = line.replace(/^\s+\*\s+/, '');
            // Determine if it's a pro or con based on context
            if (lines[lines.indexOf(line) - 1]?.includes('Good')) {
              currentOption.pros.push(item);
            } else if (lines[lines.indexOf(line) - 1]?.includes('Bad')) {
              currentOption.cons.push(item);
            }
          } else if (line.includes('Evaluation:')) {
            currentOption.evaluation = line.replace(/.*Evaluation:\s*/, '');
          } else if (!line.startsWith('#') && !line.startsWith('*') && line.trim()) {
            currentOption.description += line + ' ';
          }
        }
      }
    }

    // Create decision record
    const decisionRecord: Omit<DecisionRecord, 'id' | 'decisionDate' | 'provenanceEntryId'> = {
      title,
      description: description.trim() || context.trim(),
      context: context.trim(),
      decision: decision.trim(),
      rationale: rationale.trim(),
      alternatives,
      consequences,
      status,
      decisionMakers,
      stakeholders: decisionMakers // Use same as decision makers for now
    };

    return await this.recordDecision(decisionRecord);
  }

  /**
   * Convert to provenance entry
   */
  async toProvenanceEntry(id: string): Promise<ProvenanceEntry> {
    const decision = this.decisions.get(id);

    if (!decision) {
      throw new DecisionRecordError(`Decision not found: ${id}`);
    }

    const entry: ProvenanceEntry = {
      id: decision.provenanceEntryId,
      type: ProvenanceType.DECISION,
      timestamp: decision.decisionDate,
      actor: decision.decisionMakers[0],
      action: 'DECISION_MADE',
      description: `${decision.title}: ${decision.decision}`,
      hash: await this.tcode.hash(JSON.stringify(decision)),
      metadata: {
        decisionId: decision.id,
        decisionTitle: decision.title,
        decisionStatus: decision.status,
        decisionMakers: decision.decisionMakers.map(dm => dm.id),
        stakeholders: decision.stakeholders.map(sh => sh.id)
      },
      tags: ['decision', decision.status],
      version: '1.0',
      status: decision.status === 'accepted' 
        ? ProvenanceStatus.SUCCESS 
        : decision.status === 'deprecated' || decision.status === 'superseded'
        ? ProvenanceStatus.CANCELLED
        : ProvenanceStatus.PENDING,
      relationships: decision.relatedDecisions?.map(relatedId => ({
        type: 'references' as any,
        targetId: relatedId,
        direction: 'forward' as const
      }))
    };

    return entry;
  }

  /**
   * Private: Initialize default templates
   */
  private initializeDefaultTemplates(): void {
    // Architecture Decision Template
    this.templates.set('architecture', {
      id: 'architecture',
      name: 'Architecture Decision',
      category: 'Architecture',
      description: 'Template for architectural decisions',
      contextTemplate: 'We need to decide on the architecture for [component/system]',
      alternativeTemplates: [
        {
          title: 'Monolithic Architecture',
          description: 'Single deployable unit with all functionality',
          pros: ['Simple deployment', 'Easy debugging', 'No network latency'],
          cons: ['Scaling challenges', 'Technology lock-in', 'Large codebase']
        },
        {
          title: 'Microservices Architecture',
          description: 'Distributed services with specific responsibilities',
          pros: ['Independent scaling', 'Technology flexibility', 'Team autonomy'],
          cons: ['Complexity', 'Network overhead', 'Data consistency challenges']
        },
        {
          title: 'Serverless Architecture',
          description: 'Function-based architecture with managed infrastructure',
          pros: ['No infrastructure management', 'Auto-scaling', 'Pay per use'],
          cons: ['Vendor lock-in', 'Cold starts', 'Limited execution time']
        }
      ],
      consequenceTemplates: [
        'Development team will need training on chosen architecture',
        'Infrastructure costs will be affected',
        'Deployment processes will need to be updated'
      ],
      requiredFields: ['title', 'decision', 'rationale']
    });

    // Technology Selection Template
    this.templates.set('technology', {
      id: 'technology',
      name: 'Technology Selection',
      category: 'Technology',
      description: 'Template for technology choice decisions',
      contextTemplate: 'We need to select a technology for [purpose]',
      alternativeTemplates: [
        {
          title: 'Option A',
          description: 'Description of technology option A',
          pros: ['Mature ecosystem', 'Strong community', 'Good documentation'],
          cons: ['Learning curve', 'License costs', 'Performance limitations']
        },
        {
          title: 'Option B',
          description: 'Description of technology option B',
          pros: ['Modern features', 'Better performance', 'Free/Open source'],
          cons: ['Less mature', 'Smaller community', 'Limited resources']
        }
      ],
      consequenceTemplates: [
        'Team will require training',
        'Migration plan needed',
        'Support contracts to be established'
      ],
      requiredFields: ['title', 'decision', 'rationale']
    });

    // Security Decision Template
    this.templates.set('security', {
      id: 'security',
      name: 'Security Decision',
      category: 'Security',
      description: 'Template for security-related decisions',
      contextTemplate: 'Security requirement for [component/system]',
      alternativeTemplates: [
        {
          title: 'High Security Option',
          description: 'Maximum security with potential usability trade-offs',
          pros: ['Maximum protection', 'Compliance ready', 'Audit trail'],
          cons: ['User friction', 'Higher costs', 'Performance impact']
        },
        {
          title: 'Balanced Security Option',
          description: 'Balance between security and usability',
          pros: ['Good user experience', 'Reasonable protection', 'Cost-effective'],
          cons: ['Some vulnerabilities', 'May need enhancements', 'Partial compliance']
        }
      ],
      consequenceTemplates: [
        'Security policies will be updated',
        'User training required',
        'Compliance audit needed'
      ],
      requiredFields: ['title', 'decision', 'rationale', 'consequences']
    });
  }

  /**
   * Private: Validate decision
   */
  private validateDecision(
    decision: Partial<DecisionRecord>
  ): void {
    const errors: Array<{
      field: string;
      value: any;
      rule: string;
      message: string;
    }> = [];

    // Check required fields
    if (!decision.title) {
      errors.push({
        field: 'title',
        value: decision.title,
        rule: 'required',
        message: 'Title is required'
      });
    }

    if (!decision.decision) {
      errors.push({
        field: 'decision',
        value: decision.decision,
        rule: 'required',
        message: 'Decision is required'
      });
    }

    if (!decision.rationale) {
      errors.push({
        field: 'rationale',
        value: decision.rationale,
        rule: 'required',
        message: 'Rationale is required'
      });
    }

    // Check decision makers
    if (
      !decision.decisionMakers ||
      decision.decisionMakers.length === 0
    ) {
      errors.push({
        field: 'decisionMakers',
        value: decision.decisionMakers,
        rule: 'required',
        message: 'At least one decision maker is required'
      });
    } else if (
      this.config.requireMultipleDecisionMakers &&
      decision.decisionMakers.length < this.config.minimumDecisionMakers
    ) {
      errors.push({
        field: 'decisionMakers',
        value: decision.decisionMakers,
        rule: 'minimum',
        message: `At least ${this.config.minimumDecisionMakers} decision makers required`
      });
    }

    // Check alternatives
    if (
      this.config.requireAlternatives &&
      (!decision.alternatives ||
       decision.alternatives.length < this.config.minimumAlternatives)
    ) {
      errors.push({
        field: 'alternatives',
        value: decision.alternatives,
        rule: 'minimum',
        message: `At least ${this.config.minimumAlternatives} alternatives required`
      });
    }

    // Check consequences
    if (!decision.consequences || decision.consequences.length === 0) {
      errors.push({
        field: 'consequences',
        value: decision.consequences,
        rule: 'required',
        message: 'At least one consequence must be documented'
      });
    }

    if (errors.length > 0) {
      throw new ProvenanceValidationError(
        'Decision validation failed',
        errors
      );
    }
  }

  /**
   * Private: Handle superseded decisions
   */
  private async handleSupersededDecisions(
    newDecision: DecisionRecord,
    relatedIds: string[]
  ): Promise<void> {
    for (const relatedId of relatedIds) {
      const related = this.decisions.get(relatedId);
      if (related && related.status === 'accepted') {
        // Mark as superseded
        related.status = 'superseded';
        related.reviewDate = new Date();
        
        // Add note to consequences
        related.consequences.push(
          `SUPERSEDED by: ${newDecision.title} (${newDecision.id})`
        );

        this.decisions.set(relatedId, related);
      }
    }
  }

  /**
   * Private: Add to history
   */
  private addToHistory(decision: DecisionRecord): void {
    const history = this.decisionHistory.get(decision.id) ?? [];
    
    // Create a snapshot
    const snapshot = { ...decision };
    history.push(snapshot);

    // Limit history size to prevent memory issues
    const maxHistory = 50;
    if (history.length > maxHistory) {
      history.shift(); // Remove oldest
    }

    this.decisionHistory.set(decision.id, history);
  }

  /**
   * Private: Detect conflict between decisions
   */
  private detectConflict(
    decision1: DecisionRecord,
    decision2: DecisionRecord
  ): string | null {
    // Simple conflict detection based on consequences
    const consequences1 = new Set(
      decision1.consequences.map(c => c.toLowerCase())
    );
    const consequences2 = new Set(
      decision2.consequences.map(c => c.toLowerCase())
    );

    // Check for contradictory consequences
    for (const cons1 of consequences1) {
      for (const cons2 of consequences2) {
        if (this.areContradictory(cons1, cons2)) {
          return `Contradictory consequences: "${cons1}" vs "${cons2}"`;
        }
      }
    }

    // Check for incompatible decisions
    if (this.areIncompatible(decision1.decision, decision2.decision)) {
      return `Incompatible decisions: "${decision1.decision}" vs "${decision2.decision}"`;
    }

    return null;
  }

  /**
   * Private: Check if two consequences are contradictory
   */
  private areContradictory(cons1: string, cons2: string): boolean {
    // Simple heuristic: check for opposite keywords
    const opposites = [
      ['increase', 'decrease'],
      ['add', 'remove'],
      ['enable', 'disable'],
      ['allow', 'prevent'],
      ['open', 'close'],
      ['start', 'stop'],
      ['expand', 'reduce']
    ];

    for (const [word1, word2] of opposites) {
      if (
        (cons1.includes(word1) && cons2.includes(word2)) ||
        (cons1.includes(word2) && cons2.includes(word1))
      ) {
        return true;
      }
    }

    return false;
  }

  /**
   * Private: Check if two decisions are incompatible
   */
  private areIncompatible(decision1: string, decision2: string): boolean {
    // Simple heuristic: check for mutually exclusive terms
    const exclusive = [
      ['monolithic', 'microservices'],
      ['sql', 'nosql'],
      ['synchronous', 'asynchronous'],
      ['centralized', 'distributed'],
      ['stateful', 'stateless']
    ];

    const d1Lower = decision1.toLowerCase();
    const d2Lower = decision2.toLowerCase();

    for (const [term1, term2] of exclusive) {
      if (
        (d1Lower.includes(term1) && d2Lower.includes(term2)) ||
        (d1Lower.includes(term2) && d2Lower.includes(term1))
      ) {
        return true;
      }
    }

    return false;
  }

  /**
   * Private: Check if one decision depends on another
   */
  private isDependency(
    decision1: DecisionRecord,
    decision2: DecisionRecord
  ): boolean {
    // Check if decision1 mentions decision2 in context or rationale
    const d1Text = `${decision1.context} ${decision1.rationale}`.toLowerCase();
    const d2Keywords = decision2.title.toLowerCase().split(' ');

    // If many keywords from decision2's title appear in decision1's text
    const matchCount = d2Keywords.filter(
      keyword => keyword.length > 3 && d1Text.includes(keyword)
    ).length;

    return matchCount > d2Keywords.length / 2;
  }

  /**
   * Private: Evaluate criterion for decision
   */
  private evaluateCriterion(
    decision: DecisionRecord,
    criterion: string
  ): number {
    // Check if criterion is in pros or cons
    const criterionLower = criterion.toLowerCase();

    for (const alt of decision.alternatives) {
      for (const pro of alt.pros) {
        if (pro.toLowerCase().includes(criterionLower.replace('pro: ', ''))) {
          return 1;
        }
      }
      for (const con of alt.cons) {
        if (con.toLowerCase().includes(criterionLower.replace('con: ', ''))) {
          return -1;
        }
      }
    }

    return 0;
  }
}

export default DecisionRecorder;
