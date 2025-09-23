/**
 * @fileoverview T-Code Cryptographic Provenance System
 * @module @forge/tcode-provenance
 */

// Core types
export * from './types';

// Cryptographic services
export {
  Ed25519SigningService,
  createSigningService,
  quickSign,
  quickVerify
} from './crypto';

// Audit trail management
export {
  AuditTrailManager
} from './audit';

// Chain of custody
export {
  ChainOfCustodyManager
} from './chain';

// Main provenance manager
export {
  ProvenanceManager
} from './provenance';

// Re-export common types for convenience
export type {
  ProvenanceRecord,
  ProvenanceConfig,
  CryptoSignature,
  Certificate,
  AuditEntry,
  ChainOfCustody,
  CustodyLink,
  VerificationResult,
  KeyPair,
  TimestampProof
} from './types';

export { ProvenanceAction } from './types';

/**
 * Create a default provenance configuration
 */
export function createDefaultConfig(): import('./types').ProvenanceConfig {
  return {
    enableAuditTrail: true,
    enableChainOfCustody: true,
    enableTimestamping: true,
    requireCertificates: false,
    auditRetentionDays: 365
  };
}

/**
 * Create a fully configured provenance system
 */
export async function createProvenanceSystem(
  config?: Partial<import('./types').ProvenanceConfig>
): Promise<ProvenanceManager> {
  const fullConfig = {
    ...createDefaultConfig(),
    ...config
  };
  
  const manager = new ProvenanceManager(fullConfig);
  await manager.initialize();
  
  return manager;
}
