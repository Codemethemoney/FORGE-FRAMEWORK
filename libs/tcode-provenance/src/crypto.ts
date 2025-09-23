/**
 * @fileoverview Ed25519 cryptographic signing implementation
 * @module @forge/tcode-provenance/crypto
 */

import * as ed from '@noble/ed25519';
import { sha512 } from '@noble/hashes/sha512';
import { randomBytes } from 'crypto';
import {
  CryptoSignature,
  KeyPair,
  VerificationResult,
  Certificate,
  CertificateSchema
} from './types';

// Configure Ed25519 to use SHA-512
ed.etc.sha512Sync = (...m) => sha512(ed.etc.concatBytes(...m));

/**
 * Ed25519 Signing Service
 * Provides cryptographic signing and verification using Ed25519
 */
export class Ed25519SigningService {
  private keyPair?: KeyPair;
  private certificates: Map<string, Certificate> = new Map();

  /**
   * Generate a new Ed25519 key pair
   */
  async generateKeyPair(): Promise<KeyPair> {
    const privateKey = ed.utils.randomPrivateKey();
    const publicKey = await ed.getPublicKey(privateKey);
    
    this.keyPair = {
      publicKey: new Uint8Array(publicKey),
      privateKey: new Uint8Array(privateKey)
    };
    
    return this.keyPair;
  }

  /**
   * Import an existing key pair
   */
  importKeyPair(publicKey: Uint8Array, privateKey?: Uint8Array): void {
    if (privateKey) {
      this.keyPair = { publicKey, privateKey };
    } else {
      // Store public key only for verification
      this.keyPair = { publicKey, privateKey: new Uint8Array() };
    }
  }

  /**
   * Sign data with Ed25519
   */
  async sign(data: Uint8Array): Promise<CryptoSignature> {
    if (!this.keyPair || !this.keyPair.privateKey.length) {
      throw new Error('No private key available for signing');
    }

    const signature = await ed.sign(data, this.keyPair.privateKey);

    return {
      algorithm: 'Ed25519',
      publicKey: this.keyPair.publicKey,
      signature: new Uint8Array(signature),
      timestamp: Date.now()
    };
  }

  /**
   * Verify a signature
   */
  async verify(
    data: Uint8Array,
    signature: CryptoSignature
  ): Promise<VerificationResult> {
    if (signature.algorithm !== 'Ed25519') {
      return {
        valid: false,
        timestamp: Date.now(),
        errors: [`Unsupported algorithm: ${signature.algorithm}`]
      };
    }

    try {
      const isValid = await ed.verify(
        signature.signature,
        data,
        signature.publicKey
      );

      return {
        valid: isValid,
        timestamp: Date.now(),
        details: {
          signatureTimestamp: signature.timestamp,
          algorithm: signature.algorithm
        }
      };
    } catch (error) {
      return {
        valid: false,
        timestamp: Date.now(),
        errors: [`Verification failed: ${error.message}`]
      };
    }
  }

  /**
   * Create a self-signed certificate
   */
  async createCertificate(
    subject: string,
    validDays: number = 365
  ): Promise<Certificate> {
    if (!this.keyPair || !this.keyPair.privateKey.length) {
      throw new Error('No private key available for certificate creation');
    }

    const now = new Date();
    const validUntil = new Date(now);
    validUntil.setDate(validUntil.getDate() + validDays);

    const certificate: Omit<Certificate, 'signature'> = {
      id: this.generateId(),
      subject,
      issuer: subject, // Self-signed
      publicKey: this.keyPair.publicKey,
      validFrom: now,
      validUntil
    };

    // Sign the certificate data
    const certData = this.encodeCertificateData(certificate);
    const signature = await this.sign(certData);

    const fullCert: Certificate = {
      ...certificate,
      signature
    };

    // Validate and store
    const validated = CertificateSchema.parse(fullCert);
    this.certificates.set(validated.id, validated);

    return validated;
  }

  /**
   * Verify a certificate
   */
  async verifyCertificate(certificate: Certificate): Promise<VerificationResult> {
    const now = Date.now();
    const errors: string[] = [];
    const warnings: string[] = [];

    // Check validity period
    if (now < certificate.validFrom.getTime()) {
      errors.push('Certificate not yet valid');
    }
    if (now > certificate.validUntil.getTime()) {
      errors.push('Certificate expired');
    }

    // Verify signature
    const certData = this.encodeCertificateData({
      id: certificate.id,
      subject: certificate.subject,
      issuer: certificate.issuer,
      publicKey: certificate.publicKey,
      validFrom: certificate.validFrom,
      validUntil: certificate.validUntil
    });

    const signatureResult = await this.verify(certData, certificate.signature);
    
    if (!signatureResult.valid) {
      errors.push('Invalid certificate signature');
      errors.push(...(signatureResult.errors || []));
    }

    // Check if self-signed
    if (certificate.subject === certificate.issuer) {
      warnings.push('Certificate is self-signed');
    }

    return {
      valid: errors.length === 0,
      timestamp: now,
      errors: errors.length > 0 ? errors : undefined,
      warnings: warnings.length > 0 ? warnings : undefined,
      details: {
        subject: certificate.subject,
        issuer: certificate.issuer,
        validFrom: certificate.validFrom.toISOString(),
        validUntil: certificate.validUntil.toISOString()
      }
    };
  }

  /**
   * Add a trusted certificate
   */
  addTrustedCertificate(certificate: Certificate): void {
    const validated = CertificateSchema.parse(certificate);
    this.certificates.set(validated.id, validated);
  }

  /**
   * Get a certificate by ID
   */
  getCertificate(id: string): Certificate | undefined {
    return this.certificates.get(id);
  }

  /**
   * List all certificates
   */
  listCertificates(): Certificate[] {
    return Array.from(this.certificates.values());
  }

  /**
   * Revoke a certificate
   */
  revokeCertificate(id: string): boolean {
    return this.certificates.delete(id);
  }

  /**
   * Export public key as hex string
   */
  exportPublicKey(): string | null {
    if (!this.keyPair) return null;
    return Buffer.from(this.keyPair.publicKey).toString('hex');
  }

  /**
   * Export private key as hex string (sensitive!)
   */
  exportPrivateKey(): string | null {
    if (!this.keyPair || !this.keyPair.privateKey.length) return null;
    return Buffer.from(this.keyPair.privateKey).toString('hex');
  }

  /**
   * Import keys from hex strings
   */
  importFromHex(publicKeyHex: string, privateKeyHex?: string): void {
    const publicKey = new Uint8Array(Buffer.from(publicKeyHex, 'hex'));
    const privateKey = privateKeyHex
      ? new Uint8Array(Buffer.from(privateKeyHex, 'hex'))
      : undefined;
    
    this.importKeyPair(publicKey, privateKey);
  }

  /**
   * Generate a random ID
   */
  private generateId(): string {
    return randomBytes(16).toString('hex');
  }

  /**
   * Encode certificate data for signing
   */
  private encodeCertificateData(
    cert: Omit<Certificate, 'signature'>
  ): Uint8Array {
    const data = JSON.stringify({
      id: cert.id,
      subject: cert.subject,
      issuer: cert.issuer,
      publicKey: Buffer.from(cert.publicKey).toString('base64'),
      validFrom: cert.validFrom.toISOString(),
      validUntil: cert.validUntil.toISOString()
    });
    return new TextEncoder().encode(data);
  }

  /**
   * Create a detached signature for a file
   */
  async signDetached(
    data: Uint8Array,
    metadata?: Record<string, any>
  ): Promise<{ signature: CryptoSignature; metadata?: Record<string, any> }> {
    const signature = await this.sign(data);
    return { signature, metadata };
  }

  /**
   * Verify a detached signature
   */
  async verifyDetached(
    data: Uint8Array,
    signatureData: { signature: CryptoSignature; metadata?: Record<string, any> }
  ): Promise<VerificationResult> {
    const result = await this.verify(data, signatureData.signature);
    if (result.details) {
      result.details.metadata = signatureData.metadata;
    }
    return result;
  }

  /**
   * Sign with timestamp proof
   */
  async signWithTimestamp(
    data: Uint8Array,
    timestampServer?: string
  ): Promise<{ signature: CryptoSignature; timestampProof?: string }> {
    const signature = await this.sign(data);
    
    // In production, this would contact a timestamp server
    // For now, we'll create a simple proof
    const timestampProof = this.createSimpleTimestampProof(signature.timestamp);
    
    return { signature, timestampProof };
  }

  /**
   * Create a simple timestamp proof (for testing)
   */
  private createSimpleTimestampProof(timestamp: number): string {
    const nonce = randomBytes(8).toString('hex');
    const data = `${timestamp}:${nonce}`;
    const hash = Buffer.from(
      sha512(new TextEncoder().encode(data))
    ).toString('hex');
    return `${timestamp}:${nonce}:${hash}`;
  }
}

/**
 * Create a new signing service instance
 */
export function createSigningService(): Ed25519SigningService {
  return new Ed25519SigningService();
}

/**
 * Quick sign function for one-off signatures
 */
export async function quickSign(
  data: Uint8Array,
  privateKey: Uint8Array
): Promise<CryptoSignature> {
  const publicKey = await ed.getPublicKey(privateKey);
  const signature = await ed.sign(data, privateKey);
  
  return {
    algorithm: 'Ed25519',
    publicKey: new Uint8Array(publicKey),
    signature: new Uint8Array(signature),
    timestamp: Date.now()
  };
}

/**
 * Quick verify function for one-off verifications
 */
export async function quickVerify(
  data: Uint8Array,
  signature: CryptoSignature
): Promise<boolean> {
  if (signature.algorithm !== 'Ed25519') {
    return false;
  }
  
  try {
    return await ed.verify(signature.signature, data, signature.publicKey);
  } catch {
    return false;
  }
}
