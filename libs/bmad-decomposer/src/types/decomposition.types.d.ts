/**
 * Decomposition Types for B-MAD
 * @module bmad-decomposer/types
 */
import { BMadTask, TaskType, ValidationCheckpoint } from '@forge/bmad-core';
/**
 * Atomic task - the smallest unit of work
 */
export interface AtomicTask {
    id: string;
    originalTaskId: string;
    name: string;
    description: string;
    type: TaskType;
    estimatedSize: number;
    dependencies: string[];
    inputs?: any;
    outputs?: any;
    executionTime: number;
    confidence: number;
    depth: number;
    canParallelize: boolean;
    requiresValidation: boolean;
    metadata?: any;
}
/**
 * Decomposition context for recursive decomposition
 */
export interface DecompositionContext {
    rootTask: any;
    currentDepth: number;
    maxDepth: number;
    confidence: number;
    strategies: string[];
    parentContext: DecompositionContext | null;
    metadata?: any;
}
/**
 * Decomposition options
 */
export interface DecompositionOptions {
    maxDepth?: number;
    strategy?: string;
    validate?: boolean;
    parallel?: boolean;
    cacheResults?: boolean;
}
/**
 * Decomposition result
 */
export interface DecompositionResult {
    id: string;
    rootTask: BMadTask;
    atomicTasks: AtomicTask[];
    taskTree: BMadTask;
    dependencies: Map<string, Set<string>>;
    executionOrder: string[];
    statistics: {
        totalTasks: number;
        atomicTasks: number;
        maxDepth: number;
        decompositionTime: number;
        confidence: number;
    };
    validation?: ValidationCheckpoint;
}
/**
 * Decomposition strategy interface
 */
export interface DecompositionStrategy {
    name: string;
    canDecompose(task: BMadTask, context: DecompositionContext): boolean;
    decompose(task: BMadTask, context: DecompositionContext): Promise<BMadTask[]>;
    getConfidence(task: BMadTask, context: DecompositionContext): number;
}
//# sourceMappingURL=decomposition.types.d.ts.map