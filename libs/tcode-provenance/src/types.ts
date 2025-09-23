/**
 * @fileoverview Core types for the cryptographic provenance system
 * @module @forge/tcode-provenance/types
 */

import { z } from 'zod';

/**
 * Cryptographic signature using Ed25519
 */
export interface CryptoSignature {
  algorithm: 'Ed25519';
  publicKey: Uint8Array;
  signature: Uint8Array;
  timestamp: number;
}

/**
 * Certificate for identity verification
 */
export interface Certificate {
  id: string;
  subject: string;
  issuer: string;
  publicKey: Uint8Array;
  validFrom: Date;
  validUntil: Date;
  signature: CryptoSignature;
}

/**
 * Provenance record for content tracking
 */
export interface ProvenanceRecord {
  id: string;
  contentHash: string;
  previousHash?: string;
  timestamp: number;
  actor: string;
  action: ProvenanceAction;
  metadata: Record<string, any>;
  signature: CryptoSignature;
  certificate?: Certificate;
}

/**
 * Actions that can be recorded in provenance
 */
export enum ProvenanceAction {
  CREATE = 'CREATE',
  UPDATE = 'UPDATE',
  DELETE = 'DELETE',
  VERIFY = 'VERIFY',
  SIGN = 'SIGN',
  TRANSFER = 'TRANSFER',
  ARCHIVE = 'ARCHIVE'
}

/**
 * Audit trail entry
 */
export interface AuditEntry {
  id: string;
  timestamp: number;
  actor: string;
  action: string;
  resource: string;
  details: Record<string, any>;
  provenanceId?: string;
  signature?: CryptoSignature;
}

/**
 * Chain of custody record
 */
export interface ChainOfCustody {
  id: string;
  contentHash: string;
  chain: CustodyLink[];
  currentCustodian: string;
  isSealed: boolean;
}

/**
 * Single link in the chain of custody
 */
export interface CustodyLink {
  from: string;
  to: string;
  timestamp: number;
  signature: CryptoSignature;
  metadata?: Record<string, any>;
}

/**
 * Timestamp proof for temporal validation
 */
export interface TimestampProof {
  timestamp: number;
  hash: string;
  nonce: string;
  difficulty: number;
  proof: string;
}

/**
 * Verification result
 */
export interface VerificationResult {
  valid: boolean;
  timestamp: number;
  errors?: string[];
  warnings?: string[];
  details?: Record<string, any>;
}

/**
 * Key pair for Ed25519 signing
 */
export interface KeyPair {
  publicKey: Uint8Array;
  privateKey: Uint8Array;
}

/**
 * Provenance configuration
 */
export interface ProvenanceConfig {
  enableAuditTrail: boolean;
  enableChainOfCustody: boolean;
  enableTimestamping: boolean;
  requireCertificates: boolean;
  auditRetentionDays: number;
  timestampServer?: string;
  certificateAuthority?: string;
}

// Zod schemas for validation

export const CryptoSignatureSchema = z.object({
  algorithm: z.literal('Ed25519'),
  publicKey: z.instanceof(Uint8Array),
  signature: z.instanceof(Uint8Array),
  timestamp: z.number()
});

export const CertificateSchema = z.object({
  id: z.string(),
  subject: z.string(),
  issuer: z.string(),
  publicKey: z.instanceof(Uint8Array),
  validFrom: z.date(),
  validUntil: z.date(),
  signature: CryptoSignatureSchema
});

export const ProvenanceRecordSchema = z.object({
  id: z.string(),
  contentHash: z.string(),
  previousHash: z.string().optional(),
  timestamp: z.number(),
  actor: z.string(),
  action: z.nativeEnum(ProvenanceAction),
  metadata: z.record(z.any()),
  signature: CryptoSignatureSchema,
  certificate: CertificateSchema.optional()
});

export const AuditEntrySchema = z.object({
  id: z.string(),
  timestamp: z.number(),
  actor: z.string(),
  action: z.string(),
  resource: z.string(),
  details: z.record(z.any()),
  provenanceId: z.string().optional(),
  signature: CryptoSignatureSchema.optional()
});

export const CustodyLinkSchema = z.object({
  from: z.string(),
  to: z.string(),
  timestamp: z.number(),
  signature: CryptoSignatureSchema,
  metadata: z.record(z.any()).optional()
});

export const ChainOfCustodySchema = z.object({
  id: z.string(),
  contentHash: z.string(),
  chain: z.array(CustodyLinkSchema),
  currentCustodian: z.string(),
  isSealed: z.boolean()
});

export const TimestampProofSchema = z.object({
  timestamp: z.number(),
  hash: z.string(),
  nonce: z.string(),
  difficulty: z.number(),
  proof: z.string()
});

export const ProvenanceConfigSchema = z.object({
  enableAuditTrail: z.boolean(),
  enableChainOfCustody: z.boolean(),
  enableTimestamping: z.boolean(),
  requireCertificates: z.boolean(),
  auditRetentionDays: z.number(),
  timestampServer: z.string().optional(),
  certificateAuthority: z.string().optional()
});
