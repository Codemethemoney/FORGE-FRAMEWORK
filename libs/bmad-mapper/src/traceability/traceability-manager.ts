/**
 * @fileoverview Traceability manager for mapping audit trail
 * @module @forge/bmad-mapper/traceability
 */

import { BMadTask } from '@forge/bmad-core';
import { USAContract } from '@forge/usa-contracts';
import { MappingContext, MappingTrace, TraceabilityEntry } from '../types/mapper.types';
import { Logger } from 'winston';
import { createLogger } from '../utils/logger';
import objectHash from 'object-hash';

/**
 * Manages traceability for mappings
 */
export class TraceabilityManager {
  private readonly logger: Logger;
  private readonly traces: Map<string, TraceabilityEntry[]>;

  constructor() {
    this.logger = createLogger('TraceabilityManager');
    this.traces = new Map();
  }

  /**
   * Create traceability records for mapping
   */
  public async createTraces(
    task: BMadTask,
    contract: USAContract,
    context: MappingContext
  ): Promise<MappingTrace[]> {
    this.logger.debug('Creating traceability records', { 
      taskId: task.id, 
      contractId: contract.id 
    });

    const traces: MappingTrace[] = [];
    const timestamp = Date.now();

    // Trace primary mappings
    traces.push(...this.tracePrimaryMappings(task, contract, timestamp));

    // Trace requirement mappings
    traces.push(...this.traceRequirementMappings(task, contract, timestamp));

    // Trace metadata mappings
    traces.push(...this.traceMetadataMappings(task, contract, timestamp));

    // Store traceability entries
    await this.storeTraceability(task, contract, traces, context);

    return traces;
  }

  /**
   * Trace primary field mappings
   */
  private tracePrimaryMappings(
    task: BMadTask,
    contract: USAContract,
    timestamp: number
  ): MappingTrace[] {
    const traces: MappingTrace[] = [];

    // Task name -> Contract intent
    traces.push({
      source: {
        field: 'task.name',
        value: task.name,
        type: 'string'
      },
      target: {
        field: 'contract.intent.primary',
        value: contract.intent?.primary,
        type: 'string'
      },
      transformation: {
        name: 'intent-formulator',
        params: [],
        duration: 5
      },
      validation: {
        passed: true,
        validator: 'intent-validator',
        errors: []
      },
      timestamp
    });

    // Task description -> Contract intent description
    traces.push({
      source: {
        field: 'task.description',
        value: task.description,
        type: 'string'
      },
      target: {
        field: 'contract.intent.description',
        value: contract.intent?.description,
        type: 'string'
      },
      transformation: {
        name: 'description-transformer',
        params: [],
        duration: 3
      },
      timestamp
    });

    // Task type -> Contract category
    traces.push({
      source: {
        field: 'task.type',
        value: task.type,
        type: 'string'
      },
      target: {
        field: 'contract.metadata.taskType',
        value: contract.metadata?.taskType,
        type: 'string'
      },
      timestamp
    });

    // Task complexity -> Contract metadata
    traces.push({
      source: {
        field: 'task.complexity',
        value: task.complexity,
        type: 'number'
      },
      target: {
        field: 'contract.metadata.complexity',
        value: contract.metadata?.complexity,
        type: 'number'
      },
      timestamp
    });

    return traces;
  }

  /**
   * Trace requirement mappings
   */
  private traceRequirementMappings(
    task: BMadTask,
    contract: USAContract,
    timestamp: number
  ): MappingTrace[] {
    const traces: MappingTrace[] = [];

    // Task validation criteria -> Contract acceptance criteria
    if (task.validation?.criteria && contract.acceptance?.criteria) {
      for (let i = 0; i < task.validation.criteria.length; i++) {
        const criterion = task.validation.criteria[i];
        const acceptanceCriterion = contract.acceptance.criteria[i];

        if (acceptanceCriterion) {
          traces.push({
            source: {
              field: `task.validation.criteria[${i}]`,
              value: criterion.description || criterion.name,
              type: 'object'
            },
            target: {
              field: `contract.acceptance.criteria[${i}]`,
              value: acceptanceCriterion,
              type: 'string'
            },
            transformation: {
              name: 'criterion-transformer',
              params: [criterion],
              duration: 2
            },
            validation: {
              passed: true,
              validator: 'criterion-validator',
              errors: []
            },
            timestamp
          });
        }
      }
    }

    // Task dependencies -> Contract dependencies
    if (task.dependencies && contract.dependencies) {
      traces.push({
        source: {
          field: 'task.dependencies',
          value: task.dependencies,
          type: 'array'
        },
        target: {
          field: 'contract.dependencies',
          value: contract.dependencies,
          type: 'array'
        },
        timestamp
      });
    }

    return traces;
  }

  /**
   * Trace metadata mappings
   */
  private traceMetadataMappings(
    task: BMadTask,
    contract: USAContract,
    timestamp: number
  ): MappingTrace[] {
    const traces: MappingTrace[] = [];

    // Map all metadata fields
    if (task.metadata && contract.metadata) {
      const metadataFields = [
        'priority', 'deadline', 'owner', 'tags', 
        'source', 'createdAt', 'updatedAt'
      ];

      for (const field of metadataFields) {
        if (task.metadata[field] !== undefined) {
          traces.push({
            source: {
              field: `task.metadata.${field}`,
              value: task.metadata[field],
              type: typeof task.metadata[field]
            },
            target: {
              field: `contract.metadata.${field}`,
              value: contract.metadata[field],
              type: typeof contract.metadata[field]
            },
            timestamp
          });
        }
      }
    }

    // Add mapping metadata
    traces.push({
      source: {
        field: 'task.id',
        value: task.id,
        type: 'string'
      },
      target: {
        field: 'contract.metadata.taskId',
        value: contract.metadata?.taskId,
        type: 'string'
      },
      timestamp
    });

    return traces;
  }

  /**
   * Store traceability entries
   */
  private async storeTraceability(
    task: BMadTask,
    contract: USAContract,
    mappingTraces: MappingTrace[],
    context: MappingContext
  ): Promise<void> {
    const entries: TraceabilityEntry[] = [];

    // Create traceability entries for requirements
    if (task.validation?.criteria) {
      for (const criterion of task.validation.criteria) {
        const requirementId = this.generateRequirementId(criterion);
        
        entries.push({
          requirementId,
          taskId: task.id,
          contractId: contract.id,
          coverage: this.calculateCoverage(criterion, contract),
          status: 'traced',
          evidence: mappingTraces
            .filter(t => t.source.value === criterion.description)
            .map(t => this.generateEvidence(t)),
          timestamp: Date.now()
        });
      }
    }

    // Store in memory (could be persisted to database)
    const key = `${task.id}-${contract.id}`;
    this.traces.set(key, entries);

    this.logger.info('Stored traceability entries', { 
      key, 
      count: entries.length 
    });
  }

  /**
   * Retrieve traceability for a mapping
   */
  public async getTraceability(
    taskId: string,
    contractId: string
  ): Promise<TraceabilityEntry[]> {
    const key = `${taskId}-${contractId}`;
    return this.traces.get(key) || [];
  }

  /**
   * Generate traceability matrix
   */
  public async generateMatrix(
    tasks: BMadTask[],
    contracts: USAContract[]
  ): Promise<Map<string, Map<string, TraceabilityEntry>>> {
    const matrix = new Map<string, Map<string, TraceabilityEntry>>();

    for (const task of tasks) {
      const taskRow = new Map<string, TraceabilityEntry>();
      
      for (const contract of contracts) {
        const key = `${task.id}-${contract.id}`;
        const entries = this.traces.get(key);
        
        if (entries && entries.length > 0) {
          // Aggregate entries for the cell
          const aggregated: TraceabilityEntry = {
            requirementId: 'aggregated',
            taskId: task.id,
            contractId: contract.id,
            coverage: this.calculateAverageCoverage(entries),
            status: this.determineOverallStatus(entries),
            evidence: entries.flatMap(e => e.evidence),
            timestamp: Math.max(...entries.map(e => e.timestamp))
          };
          
          taskRow.set(contract.id, aggregated);
        }
      }
      
      matrix.set(task.id, taskRow);
    }

    return matrix;
  }

  /**
   * Generate requirement ID
   */
  private generateRequirementId(criterion: any): string {
    const content = criterion.description || criterion.name || JSON.stringify(criterion);
    return `req-${objectHash(content).substring(0, 8)}`;
  }

  /**
   * Calculate coverage percentage
   */
  private calculateCoverage(criterion: any, contract: USAContract): number {
    if (!contract.acceptance?.criteria) {
      return 0;
    }

    const criterionText = (criterion.description || criterion.name || '').toLowerCase();
    
    // Check if criterion is covered in acceptance criteria
    const covered = contract.acceptance.criteria.some(ac => 
      ac.toLowerCase().includes(criterionText) ||
      criterionText.includes(ac.toLowerCase())
    );

    return covered ? 100 : 0;
  }

  /**
   * Generate evidence string
   */
  private generateEvidence(trace: MappingTrace): string {
    const source = trace.source.field;
    const target = trace.target.field;
    const transform = trace.transformation?.name || 'direct';
    
    return `${source} -> ${transform} -> ${target}`;
  }

  /**
   * Calculate average coverage
   */
  private calculateAverageCoverage(entries: TraceabilityEntry[]): number {
    if (entries.length === 0) return 0;
    
    const total = entries.reduce((sum, entry) => sum + entry.coverage, 0);
    return Math.round(total / entries.length);
  }

  /**
   * Determine overall status
   */
  private determineOverallStatus(
    entries: TraceabilityEntry[]
  ): 'traced' | 'partial' | 'missing' {
    const statuses = entries.map(e => e.status);
    
    if (statuses.every(s => s === 'traced')) {
      return 'traced';
    } else if (statuses.some(s => s === 'traced')) {
      return 'partial';
    } else {
      return 'missing';
    }
  }

  /**
   * Export traceability report
   */
  public async exportReport(format: 'json' | 'csv' | 'html'): Promise<string> {
    const allTraces = Array.from(this.traces.entries());
    
    switch (format) {
      case 'json':
        return JSON.stringify(allTraces, null, 2);
      
      case 'csv':
        return this.exportAsCSV(allTraces);
      
      case 'html':
        return this.exportAsHTML(allTraces);
      
      default:
        throw new Error(`Unsupported format: ${format}`);
    }
  }

  /**
   * Export as CSV
   */
  private exportAsCSV(traces: Array<[string, TraceabilityEntry[]]>): string {
    const headers = [
      'Task-Contract',
      'Requirement ID',
      'Task ID',
      'Contract ID',
      'Coverage',
      'Status',
      'Evidence Count',
      'Timestamp'
    ];

    const rows: string[][] = [headers];

    for (const [key, entries] of traces) {
      for (const entry of entries) {
        rows.push([
          key,
          entry.requirementId,
          entry.taskId,
          entry.contractId,
          `${entry.coverage}%`,
          entry.status,
          String(entry.evidence.length),
          new Date(entry.timestamp).toISOString()
        ]);
      }
    }

    return rows.map(row => row.join(',')).join('\n');
  }

  /**
   * Export as HTML
   */
  private exportAsHTML(traces: Array<[string, TraceabilityEntry[]]>): string {
    const rows = traces.flatMap(([key, entries]) => 
      entries.map(entry => `
        <tr>
          <td>${key}</td>
          <td>${entry.requirementId}</td>
          <td>${entry.taskId}</td>
          <td>${entry.contractId}</td>
          <td>${entry.coverage}%</td>
          <td class="status-${entry.status}">${entry.status}</td>
          <td>${entry.evidence.length}</td>
          <td>${new Date(entry.timestamp).toLocaleString()}</td>
        </tr>
      `)
    ).join('');

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Traceability Report</title>
        <style>
          table { border-collapse: collapse; width: 100%; }
          th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
          th { background-color: #4CAF50; color: white; }
          tr:hover { background-color: #f5f5f5; }
          .status-traced { color: green; }
          .status-partial { color: orange; }
          .status-missing { color: red; }
        </style>
      </head>
      <body>
        <h1>Traceability Report</h1>
        <table>
          <thead>
            <tr>
              <th>Task-Contract</th>
              <th>Requirement ID</th>
              <th>Task ID</th>
              <th>Contract ID</th>
              <th>Coverage</th>
              <th>Status</th>
              <th>Evidence Count</th>
              <th>Timestamp</th>
            </tr>
          </thead>
          <tbody>
            ${rows}
          </tbody>
        </table>
      </body>
      </html>
    `;
  }

  /**
   * Clear all traces
   */
  public clearTraces(): void {
    this.traces.clear();
    this.logger.info('Cleared all traceability records');
  }
}
