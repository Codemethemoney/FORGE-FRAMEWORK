/**
 * @module @forge/tcode-interfaces/migration
 * @fileoverview Migration utilities for safe interface adoption
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */

/**
 * Feature flags for gradual interface migration
 */
export interface IMigrationFlags {
  /**
   * Use new interface-based imports
   * @default false - Use legacy imports for backward compatibility
   */
  useInterfaces: boolean;

  /**
   * Enable runtime type validation
   * @default true - Validate types at runtime during migration
   */
  validateTypes: boolean;

  /**
   * Enable compatibility shims
   * @default true - Use compatibility layer for smooth transition
   */
  useCompatibilityShims: boolean;

  /**
   * Log migration warnings
   * @default true - Log warnings for migration issues
   */
  logMigrationWarnings: boolean;

  /**
   * Strict mode - fail on any compatibility issues
   * @default false - Permissive mode during migration
   */
  strictMode: boolean;
}

/**
 * Default migration flags for safe rollout
 */
export const DEFAULT_MIGRATION_FLAGS: IMigrationFlags = {
  useInterfaces: false,
  validateTypes: true,
  useCompatibilityShims: true,
  logMigrationWarnings: true,
  strictMode: false
};

/**
 * Migration utilities class
 */
export class MigrationUtils {
  private static flags: IMigrationFlags = { ...DEFAULT_MIGRATION_FLAGS };

  /**
   * Set migration flags
   * @param flags - Partial flags to update
   */
  static setFlags(flags: Partial<IMigrationFlags>): void {
    MigrationUtils.flags = { ...MigrationUtils.flags, ...flags };
  }

  /**
   * Get current migration flags
   * @returns Current flags
   */
  static getFlags(): Readonly<IMigrationFlags> {
    return Object.freeze({ ...MigrationUtils.flags });
  }

  /**
   * Check if interfaces should be used
   * @returns True if interfaces are enabled
   */
  static useInterfaces(): boolean {
    return MigrationUtils.flags.useInterfaces;
  }

  /**
   * Log migration warning
   * @param message - Warning message
   * @param details - Additional details
   */
  static logWarning(message: string, details?: any): void {
    if (MigrationUtils.flags.logMigrationWarnings) {
      console.warn(`[T-Code Migration] ${message}`, details || '');
    }
  }

  /**
   * Validate type compatibility
   * @param obj - Object to validate
   * @param interfaceName - Expected interface name
   * @returns True if valid
   */
  static validateType(obj: any, interfaceName: string): boolean {
    if (!MigrationUtils.flags.validateTypes) {
      return true;
    }

    // Basic validation - check for required methods
    const requiredMethods = MigrationUtils.getRequiredMethods(interfaceName);
    for (const method of requiredMethods) {
      if (typeof obj[method] !== 'function') {
        if (MigrationUtils.flags.strictMode) {
          throw new Error(`Missing required method: ${method} for ${interfaceName}`);
        }
        MigrationUtils.logWarning(`Missing method: ${method}`, { interface: interfaceName });
        return false;
      }
    }

    return true;
  }

  /**
   * Get required methods for an interface
   * @param interfaceName - Interface name
   * @returns List of required method names
   */
  private static getRequiredMethods(interfaceName: string): string[] {
    const methodMap: Record<string, string[]> = {
      'ITCodeCore': ['store', 'retrieve', 'exists', 'delete', 'verify'],
      'ITCodeStorage': ['store', 'retrieve', 'delete', 'exists', 'getStats'],
      'ITCodeRetrieval': ['get', 'getStream', 'prefetch', 'getCacheMetrics'],
      'ITCodeIndex': ['add', 'get', 'delete', 'search', 'getStats'],
      'ITCodeProvider': ['hash', 'verify']
    };

    return methodMap[interfaceName] || [];
  }

  /**
   * Create compatibility shim for an object
   * @param obj - Object to shim
   * @param interfaceName - Target interface name
   * @returns Shimmed object
   */
  static createShim<T>(obj: any, interfaceName: string): T {
    if (!MigrationUtils.flags.useCompatibilityShims) {
      return obj as T;
    }

    return new Proxy(obj, {
      get(target, prop) {
        if (prop in target) {
          return target[prop];
        }

        // Log access to missing property
        MigrationUtils.logWarning(`Accessing missing property: ${String(prop)}`, {
          interface: interfaceName,
          available: Object.keys(target)
        });

        // Return a stub function for missing methods
        if (typeof prop === 'string' && MigrationUtils.getRequiredMethods(interfaceName).includes(prop)) {
          return async () => {
            throw new Error(`Method ${prop} not implemented in ${interfaceName}`);
          };
        }

        return undefined;
      }
    }) as T;
  }

  /**
   * Enable progressive migration
   * @param percentage - Percentage of operations to migrate (0-100)
   */
  static enableProgressiveMigration(percentage: number): void {
    if (percentage < 0 || percentage > 100) {
      throw new Error('Percentage must be between 0 and 100');
    }

    // Use random sampling to gradually migrate
    const shouldMigrate = Math.random() * 100 < percentage;
    MigrationUtils.setFlags({ useInterfaces: shouldMigrate });
  }

  /**
   * Check migration readiness
   * @returns Readiness report
   */
  static checkReadiness(): {
    ready: boolean;
    issues: string[];
    recommendations: string[];
  } {
    const issues: string[] = [];
    const recommendations: string[] = [];

    // Check for common issues
    if (!MigrationUtils.flags.validateTypes) {
      issues.push('Type validation is disabled');
      recommendations.push('Enable type validation during migration');
    }

    if (MigrationUtils.flags.strictMode && !MigrationUtils.flags.useInterfaces) {
      issues.push('Strict mode enabled but interfaces not in use');
      recommendations.push('Enable interfaces or disable strict mode');
    }

    return {
      ready: issues.length === 0,
      issues,
      recommendations
    };
  }

  /**
   * Reset migration flags to defaults
   */
  static reset(): void {
    MigrationUtils.flags = { ...DEFAULT_MIGRATION_FLAGS };
  }
}

/**
 * Type guard for interface checking
 */
export function implementsInterface<T>(obj: any, methods: string[]): obj is T {
  return methods.every(method => typeof obj[method] === 'function');
}

/**
 * Migration status tracker
 */
export class MigrationStatus {
  private static startTime: number = Date.now();
  private static migratedCount: number = 0;
  private static totalCount: number = 0;
  private static errors: Error[] = [];

  /**
   * Record a migration attempt
   * @param success - Whether migration succeeded
   * @param error - Error if failed
   */
  static recordAttempt(success: boolean, error?: Error): void {
    MigrationStatus.totalCount++;
    if (success) {
      MigrationStatus.migratedCount++;
    } else if (error) {
      MigrationStatus.errors.push(error);
    }
  }

  /**
   * Get migration statistics
   * @returns Migration stats
   */
  static getStats(): {
    successRate: number;
    totalAttempts: number;
    successfulMigrations: number;
    errors: number;
    duration: number;
  } {
    return {
      successRate: MigrationStatus.totalCount > 0
        ? (MigrationStatus.migratedCount / MigrationStatus.totalCount) * 100
        : 0,
      totalAttempts: MigrationStatus.totalCount,
      successfulMigrations: MigrationStatus.migratedCount,
      errors: MigrationStatus.errors.length,
      duration: Date.now() - MigrationStatus.startTime
    };
  }

  /**
   * Reset migration statistics
   */
  static reset(): void {
    MigrationStatus.startTime = Date.now();
    MigrationStatus.migratedCount = 0;
    MigrationStatus.totalCount = 0;
    MigrationStatus.errors = [];
  }
}