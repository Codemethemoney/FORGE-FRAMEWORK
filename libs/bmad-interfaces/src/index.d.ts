/**
 * @module @forge/bmad-interfaces
 * @fileoverview B-Mad System Interface Definitions
 * @description Central export point for all B-Mad interfaces
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */
export * from './types';
export * from './event-bus.interface';
export * from './performance.interface';
export * from './clarifier.interface';
export * from './confidence.interface';
export * from './validator.interface';
export type { IEventEmitter, IEventSubscriber, IEventBus } from './event-bus.interface';
export type { IPerformanceRecorder, IPerformanceMonitor, IPerformanceDegradationDetector } from './performance.interface';
export { BMadEventType, MetricType, TaskStatus } from './types';
/**
 * Version identifier for interface compatibility
 */
export declare const INTERFACES_VERSION = "1.0.0";
/**
 * Check if using interfaces package
 */
export declare function isUsingInterfaces(): boolean;
//# sourceMappingURL=index.d.ts.map