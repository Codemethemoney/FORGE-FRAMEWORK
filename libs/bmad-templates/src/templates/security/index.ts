/**
 * @fileoverview Security Templates Index
 * @module @forge/bmad-templates/templates/security
 */

export * from './auth-template';
export * from './encryption-template';
export * from './audit-template';

// Re-export commonly used templates
export { OAuth2AuthTemplate, JWTAuthTemplate, MFATemplate } from './auth-template';
export { DataEncryptionTemplate, FieldLevelEncryptionTemplate, E2EEncryptionTemplate } from './encryption-template';
export { SecurityAuditTemplate, AccessControlAuditTemplate, ComplianceAuditTemplate } from './audit-template';
