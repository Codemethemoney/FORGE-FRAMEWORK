// Shared types to break the cycle between tcode-core and tcode-provenance
export interface ProvenanceRecord {
  id: string;
  timestamp: number;
  hash: string;
  signature?: string;
  metadata?: Record<string, unknown>;
}

export interface CoreContext {
  projectId: string;
  userId?: string;
  sessionId?: string;
  metadata?: Record<string, unknown>;
}

export interface TCodeConfig {
  storageBackend?: 'memory' | 'filesystem' | 'redis';
  cacheSize?: number;
  compressionEnabled?: boolean;
}

export type TCodeHash = string;
export type TCodeSignature = string;
export type TCodeId = string;
