/**
 * @fileoverview Main exports for the Agent Memory System
 * @module @forge/agent-memory
 * @version 1.0.0
 */

// Main memory manager
export { MemoryManager, createMemoryManager } from './memory-manager';

// Storage exports
export { 
  StorageFactory,
  BaseStorage,
  MemoryStorage,
  DiskStorage,
  HybridStorage
} from './storage';

// Cache exports
export {
  CacheFactory,
  LRUCache,
  MultiTierCache
} from './cache';

// Context exports
export { ContextManager } from './context';

// State exports
export { StateManager } from './state';

// Type exports
export * from './types';

// Error exports
export * from './errors';

// Default export
import { MemoryManager } from './memory-manager';
export default MemoryManager;
