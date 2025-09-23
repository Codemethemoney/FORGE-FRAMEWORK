/**
 * USA-Compliance Library - Main Exports
 * Compliance validation and enforcement for US-A contracts
 */

// Core types
export * from './types';

// Main validator
export { ComplianceValidator } from './validator';

// Individual validators
export { LintingValidator } from './validators/linting-validator';
export { TestingValidator } from './validators/testing-validator';
export { TypingValidator } from './validators/typing-validator';
export { LicenseValidator } from './validators/license-validator';
export { DocumentationValidator } from './validators/documentation-validator';
export { SecurityValidator } from './validators/security-validator';

// Reporter
export { ComplianceReporter } from './reporters/compliance-reporter';

// Fixer
export { ComplianceFixer } from './fixers/compliance-fixer';

// Version
export const VERSION = '1.0.0';

// Default configurations
export const DEFAULT_LINTING_CONFIG = {
  enabled: true,
  extends: ['eslint:recommended'],
  rules: {},
  maxErrors: 0,
  maxWarnings: 50,
  fix: false
};

export const DEFAULT_TESTING_CONFIG = {
  enabled: true,
  framework: 'jest',
  coverageThresholds: {
    statements: 80,
    branches: 70,
    functions: 80,
    lines: 80
  },
  requireTests: true,
  minTestFiles: 1
};

export const DEFAULT_TYPING_CONFIG = {
  enabled: true,
  strict: true,
  checkJs: false,
  noImplicitAny: true,
  strictNullChecks: true,
  noUnusedLocals: true,
  noUnusedParameters: true
};

export const DEFAULT_LICENSE_CONFIG = {
  enabled: false,
  allowedLicenses: [
    'MIT',
    'Apache-2.0',
    'BSD-2-Clause',
    'BSD-3-Clause',
    'ISC'
  ],
  prohibitedLicenses: [
    'GPL-2.0',
    'GPL-3.0',
    'AGPL-3.0'
  ],
  requireLicense: true,
  checkDependencies: true,
  checkDevDependencies: false
};

export const DEFAULT_DOCUMENTATION_CONFIG = {
  enabled: false,
  requireReadme: true,
  requireChangelog: false,
  requireContributing: false,
  requireLicense: true,
  requireJsdoc: false,
  minCommentCoverage: 50
};

export const DEFAULT_SECURITY_CONFIG = {
  enabled: true,
  auditLevel: 'moderate',
  checkDependencies: true
};

export const DEFAULT_COMPLIANCE_OPTIONS = {
  parallel: true,
  timeout: 60000,
  fix: false,
  cache: true,
  quiet: false,
  verbose: false,
  reporters: ['console'],
  outputDir: './compliance-reports'
};
