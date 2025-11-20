/**
 * @module @forge/bmad-core
 * @fileoverview B-Mad (Break-down, Map, Assemble, Deliver) Core System
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */
import { BMadEventBus } from './events/event-bus';
import { PerformanceMonitor } from './performance/performance-monitor';
export { BMadEventBus } from './events/event-bus';
export { PerformanceMonitor } from './performance/performance-monitor';
export * from './types/bmad.types';
export * from '@forge/bmad-interfaces';
/**
 * Initialize B-Mad system with proper dependency injection
 * This resolves the circular dependency between EventBus and PerformanceMonitor
 */
export declare function initializeBMadSystem(): {
    eventBus: BMadEventBus;
    performanceMonitor: PerformanceMonitor;
};
/**
 * Get initialized B-Mad system components
 * @returns Properly wired B-Mad components
 */
export declare function getBMadSystem(): {
    eventBus: BMadEventBus;
    performanceMonitor: PerformanceMonitor;
};
declare const _default: {
    initializeBMadSystem: typeof initializeBMadSystem;
    getBMadSystem: typeof getBMadSystem;
    BMadEventBus: typeof BMadEventBus;
    PerformanceMonitor: typeof PerformanceMonitor;
};
export default _default;
//# sourceMappingURL=index.d.ts.map