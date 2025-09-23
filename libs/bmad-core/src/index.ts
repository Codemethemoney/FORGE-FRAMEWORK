/**
 * @module @forge/bmad-core
 * @fileoverview B-Mad (Break-down, Map, Assemble, Deliver) Core System
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */

// Import implementations
import { BMadEventBus } from './events/event-bus';
import { PerformanceMonitor } from './performance/performance-monitor';

// Export implementations
export { BMadEventBus } from './events/event-bus';
export { PerformanceMonitor } from './performance/performance-monitor';

// Export types
export * from './types/bmad.types';

// Re-export interfaces for convenience
export * from '@forge/bmad-interfaces';

/**
 * Initialize B-Mad system with proper dependency injection
 * This resolves the circular dependency between EventBus and PerformanceMonitor
 */
export function initializeBMadSystem(): {
  eventBus: BMadEventBus;
  performanceMonitor: PerformanceMonitor;
} {
  // Get singleton instances
  const eventBus = BMadEventBus.getInstance();
  const performanceMonitor = PerformanceMonitor.getInstance();

  // Wire dependencies (breaking the circular dependency)
  eventBus.setPerformanceMonitor(performanceMonitor);
  performanceMonitor.setEventBus(eventBus);

  return {
    eventBus,
    performanceMonitor
  };
}

/**
 * Get initialized B-Mad system components
 * @returns Properly wired B-Mad components
 */
export function getBMadSystem(): {
  eventBus: BMadEventBus;
  performanceMonitor: PerformanceMonitor;
} {
  return initializeBMadSystem();
}

// Default export for convenience
export default {
  initializeBMadSystem,
  getBMadSystem,
  BMadEventBus,
  PerformanceMonitor
};