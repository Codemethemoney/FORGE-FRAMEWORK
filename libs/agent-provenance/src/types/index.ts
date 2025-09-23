/**
 * @fileoverview Type definitions for the Provenance Agent
 * @module @forge/agent-provenance/types
 * @description Comprehensive type system for provenance tracking, lineage, and compliance
 */

import { Agent, AgentMessage, AgentCapability } from '@forge/agent-core';
import { TCodeHash } from '@forge/tcode-core';

/**
 * Provenance entry types
 */
export enum ProvenanceType {
  CODE_GENERATION = 'code_generation',
  CODE_MODIFICATION = 'code_modification',
  TEST_EXECUTION = 'test_execution',
  AUDIT_CHECK = 'audit_check',
  DEPLOYMENT = 'deployment',
  ROLLBACK = 'rollback',
  DECISION = 'decision',
  ERROR = 'error',
  SECURITY_SCAN = 'security_scan',
  COMPLIANCE_CHECK = 'compliance_check',
  PERFORMANCE_METRIC = 'performance_metric',
  USER_ACTION = 'user_action',
  SYSTEM_EVENT = 'system_event',
  CONFIGURATION_CHANGE = 'configuration_change'
}

/**
 * Actor types that can create provenance entries
 */
export enum ActorType {
  USER = 'user',
  AGENT = 'agent',
  SYSTEM = 'system',
  EXTERNAL_SERVICE = 'external_service',
  CI_CD = 'ci_cd',
  SCHEDULER = 'scheduler',
  WEBHOOK = 'webhook'
}

/**
 * Compliance standards supported
 */
export enum ComplianceStandard {
  SOC2_TYPE_II = 'soc2_type_ii',
  ISO_27001 = 'iso_27001',
  GDPR = 'gdpr',
  CCPA = 'ccpa',
  HIPAA = 'hipaa',
  PCI_DSS = 'pci_dss',
  FedRAMP = 'fedramp',
  NIST_CSF = 'nist_csf',
  CIS_CONTROLS = 'cis_controls'
}

/**
 * Actor information for provenance
 */
export interface Actor {
  id: string;
  type: ActorType;
  name: string;
  email?: string;
  role?: string;
  organization?: string;
  metadata?: Record<string, any>;
}

/**
 * Base provenance entry
 */
export interface ProvenanceEntry {
  id: string;
  type: ProvenanceType;
  timestamp: Date;
  actor: Actor;
  action: string;
  description: string;
  hash: TCodeHash;
  parentIds?: string[];
  childIds?: string[];
  metadata: ProvenanceMetadata;
  tags?: string[];
  version: string;
  environment?: string;
  status: ProvenanceStatus;
  evidence?: ProvenanceEvidence;
  impact?: Impact;
  relationships?: Relationship[];
}

/**
 * Provenance metadata
 */
export interface ProvenanceMetadata {
  contractId?: string;
  taskId?: string;
  sessionId?: string;
  correlationId?: string;
  buildId?: string;
  commitHash?: string;
  branch?: string;
  repository?: string;
  pullRequestId?: string;
  issueId?: string;
  releaseId?: string;
  [key: string]: any;
}

/**
 * Provenance status
 */
export enum ProvenanceStatus {
  PENDING = 'pending',
  IN_PROGRESS = 'in_progress',
  SUCCESS = 'success',
  FAILURE = 'failure',
  WARNING = 'warning',
  SKIPPED = 'skipped',
  CANCELLED = 'cancelled',
  TIMEOUT = 'timeout',
  ROLLBACK = 'rollback'
}

/**
 * Provenance evidence for audit purposes
 */
export interface ProvenanceEvidence {
  screenshots?: string[];
  logs?: string[];
  metrics?: Record<string, number>;
  artifacts?: Artifact[];
  attestations?: Attestation[];
  signatures?: DigitalSignature[];
}

/**
 * Artifact information
 */
export interface Artifact {
  id: string;
  name: string;
  type: string;
  size: number;
  hash: TCodeHash;
  location: string;
  contentType?: string;
  metadata?: Record<string, any>;
}

/**
 * Attestation for compliance
 */
export interface Attestation {
  id: string;
  standard: ComplianceStandard;
  requirement: string;
  status: 'compliant' | 'non_compliant' | 'partial' | 'not_applicable';
  evidence: string[];
  notes?: string;
  attestedBy: Actor;
  attestedAt: Date;
  expiresAt?: Date;
}

/**
 * Digital signature for integrity
 */
export interface DigitalSignature {
  algorithm: string;
  signature: string;
  publicKey: string;
  signedBy: Actor;
  signedAt: Date;
  verified: boolean;
  verifiedBy?: Actor;
  verifiedAt?: Date;
}

/**
 * Impact assessment
 */
export interface Impact {
  severity: 'critical' | 'high' | 'medium' | 'low' | 'info';
  scope: 'global' | 'regional' | 'local' | 'isolated';
  affected: string[];
  metrics?: {
    performance?: number;
    availability?: number;
    security?: number;
    compliance?: number;
  };
}

/**
 * Relationship between provenance entries
 */
export interface Relationship {
  type: RelationshipType;
  targetId: string;
  direction: 'forward' | 'backward' | 'bidirectional';
  strength?: number;
  metadata?: Record<string, any>;
}

/**
 * Relationship types
 */
export enum RelationshipType {
  DERIVES_FROM = 'derives_from',
  TRIGGERS = 'triggers',
  DEPENDS_ON = 'depends_on',
  VALIDATES = 'validates',
  REPLACES = 'replaces',
  REVERTS = 'reverts',
  REFERENCES = 'references',
  IMPLEMENTS = 'implements',
  TESTS = 'tests',
  DOCUMENTS = 'documents'
}

/**
 * Lineage information
 */
export interface Lineage {
  rootId: string;
  entries: ProvenanceEntry[];
  graph: LineageGraph;
  summary: LineageSummary;
}

/**
 * Lineage graph structure
 */
export interface LineageGraph {
  nodes: LineageNode[];
  edges: LineageEdge[];
  metadata: {
    depth: number;
    breadth: number;
    totalNodes: number;
    totalEdges: number;
  };
}

/**
 * Lineage node
 */
export interface LineageNode {
  id: string;
  entry: ProvenanceEntry;
  level: number;
  position: { x: number; y: number };
  children: string[];
  parents: string[];
}

/**
 * Lineage edge
 */
export interface LineageEdge {
  id: string;
  source: string;
  target: string;
  type: RelationshipType;
  weight?: number;
}

/**
 * Lineage summary statistics
 */
export interface LineageSummary {
  totalEntries: number;
  uniqueActors: number;
  timespan: { start: Date; end: Date };
  typeDistribution: Record<ProvenanceType, number>;
  statusDistribution: Record<ProvenanceStatus, number>;
  criticalPath?: ProvenanceEntry[];
  hotspots?: Array<{ entryId: string; connections: number }>;
}

/**
 * Audit trail for compliance
 */
export interface AuditTrail {
  id: string;
  startDate: Date;
  endDate?: Date;
  entries: ProvenanceEntry[];
  compliance: ComplianceReport;
  attestations: Attestation[];
  signatures: DigitalSignature[];
  immutable: boolean;
  sealed: boolean;
  sealedBy?: Actor;
  sealedAt?: Date;
}

/**
 * Compliance report
 */
export interface ComplianceReport {
  id: string;
  standard: ComplianceStandard;
  version: string;
  assessmentDate: Date;
  validUntil?: Date;
  overallStatus: 'compliant' | 'non_compliant' | 'partial';
  controls: ComplianceControl[];
  findings: ComplianceFinding[];
  recommendations: string[];
  auditor?: Actor;
  signature?: DigitalSignature;
}

/**
 * Compliance control assessment
 */
export interface ComplianceControl {
  id: string;
  name: string;
  description: string;
  category: string;
  status: 'implemented' | 'partial' | 'not_implemented' | 'not_applicable';
  evidence: string[];
  gaps?: string[];
  remediationPlan?: string;
  deadline?: Date;
}

/**
 * Compliance finding
 */
export interface ComplianceFinding {
  id: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  title: string;
  description: string;
  controlId: string;
  recommendation: string;
  status: 'open' | 'in_progress' | 'resolved' | 'accepted';
  assignedTo?: Actor;
  dueDate?: Date;
  resolvedDate?: Date;
}

/**
 * Decision record for important choices
 */
export interface DecisionRecord {
  id: string;
  title: string;
  description: string;
  context: string;
  decision: string;
  rationale: string;
  alternatives: Alternative[];
  consequences: string[];
  status: 'proposed' | 'accepted' | 'deprecated' | 'superseded';
  decisionMakers: Actor[];
  stakeholders: Actor[];
  decisionDate: Date;
  reviewDate?: Date;
  relatedDecisions?: string[];
  provenanceEntryId: string;
}

/**
 * Alternative option in decision making
 */
export interface Alternative {
  title: string;
  description: string;
  pros: string[];
  cons: string[];
  evaluation?: string;
}

/**
 * Version control integration
 */
export interface VersionControlInfo {
  system: 'git' | 'svn' | 'mercurial' | 'perforce';
  repository: string;
  branch: string;
  commit: string;
  author: Actor;
  message: string;
  timestamp: Date;
  files: FileChange[];
  stats: {
    additions: number;
    deletions: number;
    modifications: number;
  };
  tags?: string[];
  pullRequest?: {
    id: string;
    title: string;
    url: string;
    status: string;
  };
}

/**
 * File change information
 */
export interface FileChange {
  path: string;
  action: 'added' | 'modified' | 'deleted' | 'renamed' | 'moved';
  additions: number;
  deletions: number;
  oldPath?: string;
  hash?: TCodeHash;
}

/**
 * Change attribution
 */
export interface ChangeAttribution {
  id: string;
  change: FileChange;
  author: Actor;
  timestamp: Date;
  reason: string;
  ticket?: string;
  reviewers?: Actor[];
  approvedBy?: Actor;
  approvedAt?: Date;
  impact: Impact;
  provenanceEntryId: string;
}

/**
 * Query parameters for provenance search
 */
export interface ProvenanceQuery {
  ids?: string[];
  types?: ProvenanceType[];
  actors?: string[];
  dateRange?: { start: Date; end: Date };
  tags?: string[];
  statuses?: ProvenanceStatus[];
  metadata?: Record<string, any>;
  fullTextSearch?: string;
  limit?: number;
  offset?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  includeRelationships?: boolean;
  includeEvidence?: boolean;
}

/**
 * Visualization options
 */
export interface VisualizationOptions {
  type: 'graph' | 'timeline' | 'tree' | 'sunburst' | 'sankey' | 'matrix';
  layout?: 'force' | 'hierarchical' | 'circular' | 'grid';
  filters?: ProvenanceQuery;
  highlighting?: {
    nodes?: string[];
    edges?: string[];
    paths?: string[][];
  };
  zoom?: number;
  center?: { x: number; y: number };
  interactive?: boolean;
}

/**
 * Provenance agent configuration
 */
export interface ProvenanceAgentConfig {
  storageBackend: 'memory' | 'disk' | 'database' | 'blockchain';
  retentionPolicy: {
    duration: number; // days
    archiveStrategy: 'compress' | 'external' | 'delete';
  };
  encryption?: {
    enabled: boolean;
    algorithm: string;
    keyManagement: 'local' | 'kms' | 'hsm';
  };
  replication?: {
    enabled: boolean;
    replicas: number;
    consistency: 'strong' | 'eventual';
  };
  indexing?: {
    enabled: boolean;
    fields: string[];
    fullTextSearch: boolean;
  };
  compliance?: {
    standards: ComplianceStandard[];
    autoReporting: boolean;
    reportingSchedule?: string; // cron expression
  };
  performance?: {
    cacheSize: number;
    batchSize: number;
    asyncWrites: boolean;
    compressionLevel: number;
  };
  integrations?: {
    git?: boolean;
    github?: { token: string; owner: string; repo: string };
    gitlab?: { token: string; projectId: string };
    jira?: { url: string; token: string };
    slack?: { webhookUrl: string };
  };
}

/**
 * Provenance agent capabilities
 */
export interface ProvenanceAgentCapabilities extends AgentCapability {
  trackProvenance: boolean;
  generateLineage: boolean;
  createAuditTrail: boolean;
  recordDecisions: boolean;
  integrateVersionControl: boolean;
  generateComplianceReports: boolean;
  attributeChanges: boolean;
  queryProvenance: boolean;
  visualizeLineage: boolean;
  exportData: boolean;
  verifyIntegrity: boolean;
  sealAuditTrail: boolean;
}

/**
 * Provenance storage interface
 */
export interface ProvenanceStorage {
  save(entry: ProvenanceEntry): Promise<void>;
  get(id: string): Promise<ProvenanceEntry | null>;
  query(params: ProvenanceQuery): Promise<ProvenanceEntry[]>;
  delete(id: string): Promise<void>;
  getLineage(rootId: string): Promise<Lineage>;
  compact(): Promise<void>;
  backup(): Promise<string>;
  restore(backupId: string): Promise<void>;
}

/**
 * Export formats for provenance data
 */
export enum ExportFormat {
  JSON = 'json',
  XML = 'xml',
  CSV = 'csv',
  PDF = 'pdf',
  HTML = 'html',
  MARKDOWN = 'markdown',
  GRAPHML = 'graphml',
  DOT = 'dot',
  PROV_N = 'prov_n',
  PROV_O = 'prov_o',
  W3C_PROV = 'w3c_prov'
}

/**
 * Export options
 */
export interface ExportOptions {
  format: ExportFormat;
  query?: ProvenanceQuery;
  includeEvidence?: boolean;
  includeRelationships?: boolean;
  compress?: boolean;
  encrypt?: boolean;
  sign?: boolean;
}

/**
 * Import options
 */
export interface ImportOptions {
  format: ExportFormat;
  validate?: boolean;
  merge?: boolean;
  overwrite?: boolean;
  transform?: (entry: ProvenanceEntry) => ProvenanceEntry;
}

/**
 * Provenance metrics for monitoring
 */
export interface ProvenanceMetrics {
  totalEntries: number;
  entriesPerType: Record<ProvenanceType, number>;
  storageSize: number;
  queryPerformance: {
    averageLatency: number;
    p50: number;
    p95: number;
    p99: number;
  };
  writePerformance: {
    averageLatency: number;
    throughput: number;
  };
  cacheHitRate: number;
  errorRate: number;
  lastCompaction?: Date;
  lastBackup?: Date;
}

/**
 * Provenance validation result
 */
export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
  warnings: ValidationWarning[];
  suggestions: string[];
}

/**
 * Validation error
 */
export interface ValidationError {
  field: string;
  value: any;
  rule: string;
  message: string;
}

/**
 * Validation warning
 */
export interface ValidationWarning {
  field: string;
  value: any;
  rule: string;
  message: string;
  severity: 'low' | 'medium' | 'high';
}

export default {
  ProvenanceType,
  ActorType,
  ComplianceStandard,
  ProvenanceStatus,
  RelationshipType,
  ExportFormat
};
