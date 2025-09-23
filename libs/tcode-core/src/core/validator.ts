/**
 * @module @forge/tcode-core/core/validator
 * @fileoverview System-wide validation for T-Code integrity
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */

import { 
  TCodeIndex, 
  TCodeStorage, 
  ValidationResult, 
  ValidationError, 
  ValidationWarning,
  ValidationStats,
  IntegrityConfig 
} from '../types';

/**
 * Validator configuration
 */
interface ValidatorConfig {
  index: TCodeIndex;
  storage: TCodeStorage;
  integrity: IntegrityConfig;
}

/**
 * T-Code system validator
 * Performs comprehensive validation of stored content and index integrity
 */
export class TCodeValidator {
  private index: TCodeIndex;
  private storage: TCodeStorage;
  private integrity: IntegrityConfig;
  private stats: ValidationStats = {
    checked: 0,
    valid: 0,
    invalid: 0,
    missing: 0
  };

  constructor(config: ValidatorConfig) {
    this.index = config.index;
    this.storage = config.storage;
    this.integrity = config.integrity;
  }

  /**
   * Validate entire system
   */
  async validate(): Promise<ValidationResult> {
    console.info('[TCodeValidator] Starting validation...');
    
    const startTime = performance.now();
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];

    try {
      // Validate index integrity
      await this.validateIndex(errors, warnings);

      // Validate storage integrity
      await this.validateStorage(errors, warnings);

      // Validate cross-references
      await this.validateCrossReferences(errors, warnings);

      // Validate checksums if enabled
      if (this.integrity.enabled) {
        await this.validateChecksums(errors, warnings);
      }

      const duration = performance.now() - startTime;
      console.info(`[TCodeValidator] Validation completed in ${duration.toFixed(2)}ms`);

      return {
        valid: errors.length === 0,
        errors,
        warnings,
        stats: { ...this.stats }
      };

    } catch (error) {
      errors.push({
        hash: 'system',
        error: `Validation failed: ${(error as Error).message}`,
        severity: 'critical'
      });

      return {
        valid: false,
        errors,
        warnings,
        stats: { ...this.stats }
      };
    }
  }

  /**
   * Validate index integrity
   */
  private async validateIndex(
    errors: ValidationError[],
    warnings: ValidationWarning[]
  ): Promise<void> {
    // Get all index entries
    const allHashes = await this.index.search({});
    
    for (const hash of allHashes) {
      this.stats.checked++;

      // Validate hash format
      if (!this.isValidHash(hash)) {
        errors.push({
          hash,
          error: 'Invalid hash format',
          severity: 'error'
        });
        this.stats.invalid++;
        continue;
      }

      // Check if metadata exists
      const metadata = await this.index.get(hash);
      if (!metadata) {
        errors.push({
          hash,
          error: 'Missing metadata in index',
          severity: 'error'
        });
        this.stats.invalid++;
        continue;
      }

      // Validate metadata fields
      if (metadata.size <= 0) {
        errors.push({
          hash,
          error: 'Invalid size in metadata',
          severity: 'error'
        });
        this.stats.invalid++;
      }

      if (metadata.timestamp <= 0 || metadata.timestamp > Date.now()) {
        warnings.push({
          message: `Invalid timestamp for ${hash}`,
          count: 1
        });
      }

      this.stats.valid++;
    }
  }

  /**
   * Validate storage integrity
   */
  private async validateStorage(
    errors: ValidationError[],
    warnings: ValidationWarning[]
  ): Promise<void> {
    // Sample check - in production would check all
    const sampleSize = Math.min(100, this.stats.checked);
    const allHashes = await this.index.search({});
    const sample = allHashes.slice(0, sampleSize);

    for (const hash of sample) {
      // Check if content exists in storage
      const exists = await this.storage.exists(hash);
      
      if (!exists) {
        errors.push({
          hash,
          error: 'Content missing from storage',
          severity: 'critical'
        });
        this.stats.missing++;
      }
    }
  }

  /**
   * Validate cross-references between index and storage
   */
  private async validateCrossReferences(
    errors: ValidationError[],
    warnings: ValidationWarning[]
  ): Promise<void> {
    // Check for orphaned entries
    const allHashes = await this.index.search({});
    
    for (const hash of allHashes) {
      const metadata = await this.index.get(hash);
      if (!metadata) continue;

      // Check if referenced content exists
      try {
        const content = await this.storage.retrieve(hash);
        
        // Validate size matches
        if (content.length !== metadata.size) {
          errors.push({
            hash,
            error: `Size mismatch: expected ${metadata.size}, got ${content.length}`,
            severity: 'error'
          });
          this.stats.invalid++;
        }
      } catch (error) {
        errors.push({
          hash,
          error: `Cannot retrieve content: ${(error as Error).message}`,
          severity: 'critical'
        });
        this.stats.missing++;
      }
    }
  }

  /**
   * Validate checksums if integrity checking is enabled
   */
  private async validateChecksums(
    errors: ValidationError[],
    warnings: ValidationWarning[]
  ): Promise<void> {
    if (!this.integrity.validateOnRead) {
      return;
    }

    // Sample validation
    const sampleSize = Math.min(50, this.stats.checked);
    const allHashes = await this.index.search({});
    const sample = allHashes.slice(0, sampleSize);

    for (const hash of sample) {
      try {
        // Retrieve with validation
        await this.storage.retrieve(hash);
      } catch (error) {
        if ((error as Error).message.includes('integrity')) {
          errors.push({
            hash,
            error: 'Checksum validation failed',
            severity: 'critical'
          });
          this.stats.invalid++;
        }
      }
    }
  }

  /**
   * Validate a single hash
   */
  async validateHash(hash: string): Promise<{
    valid: boolean;
    error?: string;
  }> {
    try {
      // Check hash format
      if (!this.isValidHash(hash)) {
        return { valid: false, error: 'Invalid hash format' };
      }

      // Check index
      const metadata = await this.index.get(hash);
      if (!metadata) {
        return { valid: false, error: 'Not found in index' };
      }

      // Check storage
      const exists = await this.storage.exists(hash);
      if (!exists) {
        return { valid: false, error: 'Not found in storage' };
      }

      // Validate content
      const content = await this.storage.retrieve(hash);
      if (content.length !== metadata.size) {
        return { valid: false, error: 'Size mismatch' };
      }

      return { valid: true };

    } catch (error) {
      return { 
        valid: false, 
        error: `Validation error: ${(error as Error).message}` 
      };
    }
  }

  /**
   * Check if hash format is valid
   */
  private isValidHash(hash: string): boolean {
    if (!hash || typeof hash !== 'string') {
      return false;
    }
    
    // Blake3/SHA256: 64 hex chars, xxHash: 16 hex chars
    return /^[a-f0-9]{16}$/i.test(hash) || /^[a-f0-9]{64}$/i.test(hash);
  }

  /**
   * Repair identified issues
   */
  async repair(): Promise<{
    repaired: number;
    failed: number;
    actions: string[];
  }> {
    const actions: string[] = [];
    let repaired = 0;
    let failed = 0;

    // Get validation results
    const validation = await this.validate();

    for (const error of validation.errors) {
      try {
        if (error.error === 'Content missing from storage') {
          // Remove from index if content is missing
          await this.index.delete(error.hash);
          actions.push(`Removed orphaned index entry: ${error.hash}`);
          repaired++;
        } else if (error.error === 'Missing metadata in index') {
          // Remove from storage if index is missing
          await this.storage.delete(error.hash);
          actions.push(`Removed orphaned storage entry: ${error.hash}`);
          repaired++;
        }
      } catch (repairError) {
        console.error(`[TCodeValidator] Failed to repair ${error.hash}:`, repairError);
        failed++;
      }
    }

    return { repaired, failed, actions };
  }

  /**
   * Get validation statistics
   */
  getStats(): ValidationStats {
    return { ...this.stats };
  }

  /**
   * Reset validation statistics
   */
  resetStats(): void {
    this.stats = {
      checked: 0,
      valid: 0,
      invalid: 0,
      missing: 0
    };
  }
}