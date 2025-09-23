/**
 * @module @forge/bmad-interfaces
 * @fileoverview B-Mad System Interface Definitions
 * @description Central export point for all B-Mad interfaces
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */

// Core types
export * from './types';

// Event bus interfaces
export * from './event-bus.interface';

// Performance monitoring interfaces
export * from './performance.interface';

// Clarifier interfaces
export * from './clarifier.interface';

// Confidence interfaces
export * from './confidence.interface';

// Validator interfaces
export * from './validator.interface';

// Re-export specific types for convenience
export type {
  IEventEmitter,
  IEventSubscriber,
  IEventBus
} from './event-bus.interface';

export type {
  IPerformanceRecorder,
  IPerformanceMonitor,
  IPerformanceDegradationDetector
} from './performance.interface';

export {
  BMadEventType,
  MetricType,
  TaskStatus
} from './types';

/**
 * Version identifier for interface compatibility
 */
export const INTERFACES_VERSION = '1.0.0';

/**
 * Check if using interfaces package
 */
export function isUsingInterfaces(): boolean {
  return true;
}