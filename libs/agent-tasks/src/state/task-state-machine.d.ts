/**
 * @fileoverview Task State Machine Implementation
 * @module @forge/agent-tasks/state
 * @version 1.0.0
 *
 * Manages task state transitions with validation and history tracking.
 */
import { TaskStatus, TaskStateMachine, StateTransition, StateChangeCallback, TaskId } from '../types';
/**
 * Valid state transitions map
 */
declare const VALID_TRANSITIONS: Map<TaskStatus, Set<TaskStatus>>;
/**
 * State machine for managing task lifecycle
 */
export declare class TaskStateMachineImpl implements TaskStateMachine {
    private _currentState;
    private history;
    private eventEmitter;
    private taskId;
    private maxHistorySize;
    private locked;
    constructor(taskId: TaskId, initialState?: TaskStatus, maxHistorySize?: number);
    /**
     * Get current state
     */
    get currentState(): TaskStatus;
    /**
     * Transition to a new state
     */
    transition(to: TaskStatus, reason?: string): Promise<boolean>;
    /**
     * Check if transition is valid
     */
    canTransition(to: TaskStatus): boolean;
    /**
     * Get valid transitions from current state
     */
    getValidTransitions(): TaskStatus[];
    /**
     * Register state change callback
     */
    onStateChange(callback: StateChangeCallback): void;
    /**
     * Unregister state change callback
     */
    offStateChange(callback: StateChangeCallback): void;
    /**
     * Get state history
     */
    getHistory(): StateTransition[];
    /**
     * Get history for specific state
     */
    getHistoryForState(state: TaskStatus): StateTransition[];
    /**
     * Get last transition
     */
    getLastTransition(): StateTransition | null;
    /**
     * Get time in current state
     */
    getTimeInCurrentState(): number;
    /**
     * Check if in terminal state
     */
    isTerminalState(): boolean;
    /**
     * Check if in error state
     */
    isErrorState(): boolean;
    /**
     * Check if in active state
     */
    isActiveState(): boolean;
    /**
     * Reset state machine
     */
    reset(): void;
    /**
     * Add transition to history
     */
    private addToHistory;
    /**
     * Emit state change event
     */
    private emitStateChange;
    /**
     * Emit specific events for certain transitions
     */
    private emitSpecificEvents;
    /**
     * Get event type for state transition
     */
    private getEventTypeForTransition;
}
/**
 * Manages multiple task state machines
 */
export declare class StateMachineManager {
    private stateMachines;
    private eventEmitter;
    constructor();
    /**
     * Create a new state machine
     */
    createStateMachine(taskId: TaskId, initialState?: TaskStatus): TaskStateMachineImpl;
    /**
     * Get state machine for task
     */
    getStateMachine(taskId: TaskId): TaskStateMachineImpl | undefined;
    /**
     * Remove state machine
     */
    removeStateMachine(taskId: TaskId): boolean;
    /**
     * Get all state machines
     */
    getAllStateMachines(): Map<TaskId, TaskStateMachineImpl>;
    /**
     * Get state machines by state
     */
    getStateMachinesByState(state: TaskStatus): TaskStateMachineImpl[];
    /**
     * Transition multiple tasks
     */
    transitionMultiple(taskIds: TaskId[], to: TaskStatus, reason?: string): Promise<Map<TaskId, boolean>>;
    /**
     * Get statistics
     */
    getStatistics(): {
        total: number;
        byState: Map<TaskStatus, number>;
        terminal: number;
        active: number;
        error: number;
    };
    /**
     * Subscribe to state changes
     */
    onStateChange(callback: (data: {
        taskId: TaskId;
        transition: StateTransition;
    }) => void): void;
    /**
     * Unsubscribe from state changes
     */
    offStateChange(callback: (data: {
        taskId: TaskId;
        transition: StateTransition;
    }) => void): void;
    /**
     * Clear all state machines
     */
    clear(): void;
}
/**
 * Validates state transitions
 */
export declare class StateValidator {
    /**
     * Validate state transition is allowed
     */
    static validateTransition(from: TaskStatus, to: TaskStatus): boolean;
    /**
     * Validate state chain
     */
    static validateStateChain(states: TaskStatus[]): boolean;
    /**
     * Get shortest path between states
     */
    static getShortestPath(from: TaskStatus, to: TaskStatus): TaskStatus[] | null;
    /**
     * Check if state is reachable
     */
    static isReachable(from: TaskStatus, to: TaskStatus): boolean;
}
export { VALID_TRANSITIONS, StateMachineManager, StateValidator };
//# sourceMappingURL=task-state-machine.d.ts.map