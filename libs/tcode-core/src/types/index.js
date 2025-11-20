/**
 * @module @forge/tcode-core/types
 * @fileoverview T-Code system type definitions - Re-exported from interfaces
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 *
 * This file now re-exports types from @forge/tcode-interfaces to break circular dependencies
 * while maintaining backward compatibility for existing imports.
 */
// ============================================================================
// RE-EXPORT ALL TYPES FROM INTERFACES PACKAGE
// ============================================================================
// Re-export everything from the interfaces package
export * from '@forge/tcode-interfaces';
// ============================================================================
// BACKWARD COMPATIBILITY LAYER
// ============================================================================
/**
 * Migration helper to check if using new interfaces
 * This can be used by the feature flag system
 */
export function isUsingInterfaces() {
    return true; // We're now using interfaces
}
/**
 * Get the package version for type compatibility checking
 */
export const TYPES_VERSION = '1.0.0-interfaces';
//# sourceMappingURL=index.js.map