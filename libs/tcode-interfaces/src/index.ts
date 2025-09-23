/**
 * @module @forge/tcode-interfaces
 * @fileoverview T-Code system interface definitions for dependency inversion
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 *
 * This package contains pure interface definitions with zero runtime dependencies.
 * It enables dependency inversion to break circular dependencies in the T-Code system.
 */

// Export all interfaces from separate files
export * from './core.interface';
export * from './storage.interface';
export * from './retrieval.interface';
export * from './indexing.interface';
export * from './provider.interface';
export * from './types';
export * from './config.interface';
export * from './events.interface';