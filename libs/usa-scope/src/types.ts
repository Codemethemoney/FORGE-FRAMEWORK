/**
 * Scope Boundary Calculator - Core Types
 * Defines all types for precise scope analysis and boundary enforcement
 */

import { USAContract } from '@forge/usa-contracts';

/**
 * Complete scope analysis result
 */
export interface ScopeAnalysis {
  included: ScopeItem[];
  excluded: ScopeItem[];
  boundary: ScopeBoundary;
  statistics: ScopeStatistics;
  violations: ScopeViolation[];
  confidence: number;
  recommendations?: string[];
  gitAnalysis?: GitScopeAnalysis;
}

/**
 * Individual scope item (file, directory, or pattern)
 */
export interface ScopeItem {
  path: string;
  type: 'file' | 'directory' | 'pattern';
  reason?: string;
  weight?: number;
  matched?: boolean;
  lineNumbers?: { start: number; end: number };
  size?: number;
  lastModified?: number;
}

/**
 * Scope boundary constraints
 */
export interface ScopeBoundary {
  maxFiles: number;
  maxLines: number;
  maxSize: number; // in bytes
  maxComplexity: number;
  allowedExtensions?: string[];
  forbiddenPatterns?: string[];
  rootDirectory?: string;
  maxDepth?: number;
  strictMode?: boolean;
}

/**
 * Statistical analysis of scope
 */
export interface ScopeStatistics {
  totalFiles: number;
  totalLines: number;
  totalSize: number;
  fileTypes: Record<string, number>;
  complexity: number;
  depth: number;
  averageFileSize: number;
  largestFile?: string;
  mostComplexFile?: string;
}

/**
 * Scope boundary violation
 */
export interface ScopeViolation {
  type: 'boundary' | 'pattern' | 'dependency' | 'size' | 'complexity' | 'depth';
  message: string;
  severity: 'error' | 'warning' | 'info';
  path?: string;
  actualValue?: number;
  expectedValue?: number;
  suggestion?: string;
}

/**
 * Git-based scope analysis
 */
export interface GitScopeAnalysis {
  branch: string;
  commit: string;
  uncommittedChanges: number;
  modifiedFiles: string[];
  stagedFiles: string[];
  conflictingFiles: string[];
}

/**
 * Diff analysis result
 */
export interface DiffAnalysis {
  additions: number;
  deletions: number;
  modifications: number;
  files: DiffFile[];
  hunks: DiffHunk[];
  impactScore: number;
  estimatedEffort: number;
}

/**
 * Individual file in diff
 */
export interface DiffFile {
  path: string;
  status: 'added' | 'deleted' | 'modified' | 'renamed' | 'copied';
  additions: number;
  deletions: number;
  binary: boolean;
  oldPath?: string;
  similarity?: number;
}

/**
 * Diff hunk (change section)
 */
export interface DiffHunk {
  file: string;
  oldStart: number;
  oldLines: number;
  newStart: number;
  newLines: number;
  content: string;
  header?: string;
}

/**
 * Pattern matching result
 */
export interface PatternMatch {
  pattern: string;
  matches: string[];
  excluded: string[];
  confidence: number;
  performance: {
    duration: number;
    filesScanned: number;
  };
}

/**
 * Scope calculation context
 */
export interface ScopeContext {
  workingDirectory: string;
  gitRoot?: string;
  branch?: string;
  commit?: string;
  ignorePatterns?: string[];
  includeHidden?: boolean;
  followSymlinks?: boolean;
  cacheEnabled?: boolean;
}

/**
 * Complexity metrics for a file
 */
export interface ComplexityMetrics {
  cyclomatic: number;
  cognitive: number;
  halstead: {
    vocabulary: number;
    length: number;
    difficulty: number;
    effort: number;
  };
  maintainability: number;
  linesOfCode: number;
  linesOfComments: number;
}

/**
 * Scope validation options
 */
export interface ScopeValidationOptions {
  strict: boolean;
  parallel: boolean;
  timeout: number;
  maxDepth: number;
  includeTests: boolean;
  includeDocs: boolean;
}
