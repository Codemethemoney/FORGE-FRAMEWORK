/**
 * @forge/usa-contracts
 * US-A Contract Engine - Main entry point
 */

// Export all types
export * from './types/contract.types';

// Export schema paths for external use
export const SCHEMA_PATHS = {
  JSON: '../../contracts/schemas/usa-contract.schema.json',
  YAML: '../../contracts/schemas/usa-contract.schema.yaml',
} as const;

// Export schema IDs for reference
export const SCHEMA_IDS = {
  JSON: 'https://forge-framework.dev/schemas/usa-contract.schema.json',
  YAML: 'https://forge-framework.dev/schemas/usa-contract.schema.yaml',
} as const;

// Contract status transitions
export const CONTRACT_STATUS_TRANSITIONS: Record<string, string[]> = {
  draft: ['proposed', 'rejected'],
  proposed: ['approved', 'rejected', 'draft'],
  approved: ['active', 'rejected'],
  active: ['completed', 'rejected'],
  completed: [],
  rejected: ['draft'],
};

// Priority weights for scoring
export const PRIORITY_WEIGHTS = {
  critical: 100,
  high: 75,
  medium: 50,
  low: 25,
} as const;

// Validation severity levels
export const SEVERITY_LEVELS = {
  error: 3,
  warning: 2,
  info: 1,
} as const;

// Default timeout values (in ms)
export const DEFAULT_TIMEOUTS = {
  validation: 500,
  generation: 1000,
  scopeCalculation: 2000,
  ciGate: 30000,
} as const;

// Default compliance thresholds
export const DEFAULT_COMPLIANCE = {
  coverage: {
    statements: 95,
    branches: 90,
    functions: 95,
    lines: 95,
  },
  linting: {
    maxErrors: 0,
    maxWarnings: 10,
  },
  security: {
    maxCritical: 0,
    maxHigh: 0,
  },
  performance: {
    maxBuildTime: 300,
    maxLatency: 500,
  },
} as const;

// Supported file extensions for scope
export const SUPPORTED_EXTENSIONS = [
  '.ts',
  '.tsx',
  '.js',
  '.jsx',
  '.json',
  '.yaml',
  '.yml',
  '.md',
  '.html',
  '.css',
  '.scss',
  '.sass',
  '.less',
  '.py',
  '.go',
  '.rs',
  '.java',
  '.cs',
  '.cpp',
  '.c',
  '.h',
  '.hpp',
] as const;

// Supported programming languages
export const SUPPORTED_LANGUAGES = [
  'typescript',
  'javascript',
  'python',
  'go',
  'rust',
  'java',
  'csharp',
  'cpp',
  'c',
  'html',
  'css',
  'scss',
  'yaml',
  'json',
  'xml',
  'markdown',
] as const;

// Export utility functions
export { generateContractId, isValidContractId, getShortRef } from './utils/id-generator';
export { calculateContentHash, calculateContractHash, verifyContractIntegrity } from './utils/hash-calculator';

// Export parser
export { 
  ContractParser, 
  ContractParseError,
  ParseResult,
  ParseWarning,
  ParserOptions 
} from './parser/contract-parser';

// Export validator
export {
  ContractValidator,
  ValidatorConfig,
  ValidationRule,
  ValidationRuleResult
} from './validator/contract-validator';

// Export rules engine
export {
  ValidationRulesEngine,
  RuleContext,
  RuleSet,
  ExecutionOptions,
  ExecutionResult,
  ValidationReport,
  RulePriority,
  EnhancedValidationRule
} from './validator/rules-engine';
