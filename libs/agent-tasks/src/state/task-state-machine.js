"use strict";
/**
 * @fileoverview Task State Machine Implementation
 * @module @forge/agent-tasks/state
 * @version 1.0.0
 *
 * Manages task state transitions with validation and history tracking.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.VALID_TRANSITIONS = exports.StateValidator = exports.StateMachineManager = exports.TaskStateMachineImpl = void 0;
const events_1 = require("events");
const types_1 = require("../types");
// ============================================================================
// State Transition Rules
// ============================================================================
/**
 * Valid state transitions map
 */
const VALID_TRANSITIONS = new Map([
    [types_1.TaskStatus.CREATED, new Set([
            types_1.TaskStatus.QUEUED,
            types_1.TaskStatus.SCHEDULED,
            types_1.TaskStatus.CANCELLED
        ])],
    [types_1.TaskStatus.QUEUED, new Set([
            types_1.TaskStatus.SCHEDULED,
            types_1.TaskStatus.RUNNING,
            types_1.TaskStatus.CANCELLED
        ])],
    [types_1.TaskStatus.SCHEDULED, new Set([
            types_1.TaskStatus.QUEUED,
            types_1.TaskStatus.RUNNING,
            types_1.TaskStatus.PAUSED,
            types_1.TaskStatus.CANCELLED
        ])],
    [types_1.TaskStatus.RUNNING, new Set([
            types_1.TaskStatus.PAUSED,
            types_1.TaskStatus.COMPLETED,
            types_1.TaskStatus.FAILED,
            types_1.TaskStatus.CANCELLED,
            types_1.TaskStatus.RETRYING
        ])],
    [types_1.TaskStatus.PAUSED, new Set([
            types_1.TaskStatus.RUNNING,
            types_1.TaskStatus.CANCELLED
        ])],
    [types_1.TaskStatus.COMPLETED, new Set([
        // Terminal state - no transitions
        ])],
    [types_1.TaskStatus.FAILED, new Set([
            types_1.TaskStatus.RETRYING,
            types_1.TaskStatus.CANCELLED
        ])],
    [types_1.TaskStatus.CANCELLED, new Set([
        // Terminal state - no transitions
        ])],
    [types_1.TaskStatus.RETRYING, new Set([
            types_1.TaskStatus.RUNNING,
            types_1.TaskStatus.FAILED,
            types_1.TaskStatus.CANCELLED
        ])]
]);
exports.VALID_TRANSITIONS = VALID_TRANSITIONS;
// ============================================================================
// Task State Machine Implementation
// ============================================================================
/**
 * State machine for managing task lifecycle
 */
class TaskStateMachineImpl {
    _currentState;
    history;
    eventEmitter;
    taskId;
    maxHistorySize;
    locked;
    constructor(taskId, initialState = types_1.TaskStatus.CREATED, maxHistorySize = 100) {
        this.taskId = taskId;
        this._currentState = initialState;
        this.history = [];
        this.eventEmitter = new events_1.EventEmitter();
        this.maxHistorySize = maxHistorySize;
        this.locked = false;
        // Record initial state
        this.addToHistory({
            from: initialState,
            to: initialState,
            timestamp: new Date(),
            reason: 'Initial state'
        });
    }
    /**
     * Get current state
     */
    get currentState() {
        return this._currentState;
    }
    /**
     * Transition to a new state
     */
    async transition(to, reason) {
        // Check if locked
        if (this.locked) {
            throw new Error('State machine is locked during transition');
        }
        // Validate transition
        if (!this.canTransition(to)) {
            return false;
        }
        // Lock during transition
        this.locked = true;
        try {
            const from = this._currentState;
            // Create transition record
            const transition = {
                from,
                to,
                timestamp: new Date(),
                reason,
                triggeredBy: 'system'
            };
            // Update state
            this._currentState = to;
            // Add to history
            this.addToHistory(transition);
            // Emit state change event
            await this.emitStateChange(transition);
            // Emit specific events for certain transitions
            this.emitSpecificEvents(from, to);
            return true;
        }
        finally {
            this.locked = false;
        }
    }
    /**
     * Check if transition is valid
     */
    canTransition(to) {
        const validTransitions = VALID_TRANSITIONS.get(this._currentState);
        return validTransitions ? validTransitions.has(to) : false;
    }
    /**
     * Get valid transitions from current state
     */
    getValidTransitions() {
        const validTransitions = VALID_TRANSITIONS.get(this._currentState);
        return validTransitions ? Array.from(validTransitions) : [];
    }
    /**
     * Register state change callback
     */
    onStateChange(callback) {
        this.eventEmitter.on('stateChange', callback);
    }
    /**
     * Unregister state change callback
     */
    offStateChange(callback) {
        this.eventEmitter.off('stateChange', callback);
    }
    /**
     * Get state history
     */
    getHistory() {
        return [...this.history];
    }
    /**
     * Get history for specific state
     */
    getHistoryForState(state) {
        return this.history.filter(t => t.to === state || t.from === state);
    }
    /**
     * Get last transition
     */
    getLastTransition() {
        return this.history.length > 0
            ? this.history[this.history.length - 1]
            : null;
    }
    /**
     * Get time in current state
     */
    getTimeInCurrentState() {
        const lastTransition = this.getLastTransition();
        if (!lastTransition) {
            return 0;
        }
        return Date.now() - lastTransition.timestamp.getTime();
    }
    /**
     * Check if in terminal state
     */
    isTerminalState() {
        return this._currentState === types_1.TaskStatus.COMPLETED ||
            this._currentState === types_1.TaskStatus.CANCELLED;
    }
    /**
     * Check if in error state
     */
    isErrorState() {
        return this._currentState === types_1.TaskStatus.FAILED;
    }
    /**
     * Check if in active state
     */
    isActiveState() {
        return this._currentState === types_1.TaskStatus.RUNNING ||
            this._currentState === types_1.TaskStatus.RETRYING;
    }
    /**
     * Reset state machine
     */
    reset() {
        this._currentState = types_1.TaskStatus.CREATED;
        this.history = [];
        this.locked = false;
        this.addToHistory({
            from: types_1.TaskStatus.CREATED,
            to: types_1.TaskStatus.CREATED,
            timestamp: new Date(),
            reason: 'State machine reset'
        });
    }
    /**
     * Add transition to history
     */
    addToHistory(transition) {
        this.history.push(transition);
        // Trim history if exceeds max size
        if (this.history.length > this.maxHistorySize) {
            this.history = this.history.slice(-this.maxHistorySize);
        }
    }
    /**
     * Emit state change event
     */
    async emitStateChange(transition) {
        this.eventEmitter.emit('stateChange', transition);
    }
    /**
     * Emit specific events for certain transitions
     */
    emitSpecificEvents(from, to) {
        const event = {
            type: this.getEventTypeForTransition(to),
            taskId: this.taskId,
            timestamp: new Date(),
            data: { from, to },
            source: 'state-machine'
        };
        this.eventEmitter.emit(event.type, event);
    }
    /**
     * Get event type for state transition
     */
    getEventTypeForTransition(to) {
        switch (to) {
            case types_1.TaskStatus.CREATED:
                return types_1.TaskEventType.CREATED;
            case types_1.TaskStatus.QUEUED:
                return types_1.TaskEventType.QUEUED;
            case types_1.TaskStatus.SCHEDULED:
                return types_1.TaskEventType.SCHEDULED;
            case types_1.TaskStatus.RUNNING:
                return types_1.TaskEventType.STARTED;
            case types_1.TaskStatus.PAUSED:
                return types_1.TaskEventType.PAUSED;
            case types_1.TaskStatus.COMPLETED:
                return types_1.TaskEventType.COMPLETED;
            case types_1.TaskStatus.FAILED:
                return types_1.TaskEventType.FAILED;
            case types_1.TaskStatus.CANCELLED:
                return types_1.TaskEventType.CANCELLED;
            case types_1.TaskStatus.RETRYING:
                return types_1.TaskEventType.RETRYING;
            default:
                return types_1.TaskEventType.STARTED;
        }
    }
}
exports.TaskStateMachineImpl = TaskStateMachineImpl;
// ============================================================================
// State Machine Manager
// ============================================================================
/**
 * Manages multiple task state machines
 */
class StateMachineManager {
    stateMachines;
    eventEmitter;
    constructor() {
        this.stateMachines = new Map();
        this.eventEmitter = new events_1.EventEmitter();
    }
    /**
     * Create a new state machine
     */
    createStateMachine(taskId, initialState) {
        if (this.stateMachines.has(taskId)) {
            throw new Error(`State machine for task ${taskId} already exists`);
        }
        const stateMachine = new TaskStateMachineImpl(taskId, initialState);
        // Forward events
        stateMachine.onStateChange(transition => {
            this.eventEmitter.emit('stateChange', {
                taskId,
                transition
            });
        });
        this.stateMachines.set(taskId, stateMachine);
        return stateMachine;
    }
    /**
     * Get state machine for task
     */
    getStateMachine(taskId) {
        return this.stateMachines.get(taskId);
    }
    /**
     * Remove state machine
     */
    removeStateMachine(taskId) {
        return this.stateMachines.delete(taskId);
    }
    /**
     * Get all state machines
     */
    getAllStateMachines() {
        return new Map(this.stateMachines);
    }
    /**
     * Get state machines by state
     */
    getStateMachinesByState(state) {
        const machines = [];
        for (const machine of this.stateMachines.values()) {
            if (machine.currentState === state) {
                machines.push(machine);
            }
        }
        return machines;
    }
    /**
     * Transition multiple tasks
     */
    async transitionMultiple(taskIds, to, reason) {
        const results = new Map();
        for (const taskId of taskIds) {
            const machine = this.stateMachines.get(taskId);
            if (machine) {
                const success = await machine.transition(to, reason);
                results.set(taskId, success);
            }
            else {
                results.set(taskId, false);
            }
        }
        return results;
    }
    /**
     * Get statistics
     */
    getStatistics() {
        const byState = new Map();
        let terminal = 0;
        let active = 0;
        let error = 0;
        for (const machine of this.stateMachines.values()) {
            const state = machine.currentState;
            byState.set(state, (byState.get(state) || 0) + 1);
            if (machine.isTerminalState())
                terminal++;
            if (machine.isActiveState())
                active++;
            if (machine.isErrorState())
                error++;
        }
        return {
            total: this.stateMachines.size,
            byState,
            terminal,
            active,
            error
        };
    }
    /**
     * Subscribe to state changes
     */
    onStateChange(callback) {
        this.eventEmitter.on('stateChange', callback);
    }
    /**
     * Unsubscribe from state changes
     */
    offStateChange(callback) {
        this.eventEmitter.off('stateChange', callback);
    }
    /**
     * Clear all state machines
     */
    clear() {
        this.stateMachines.clear();
    }
}
exports.StateMachineManager = StateMachineManager;
// ============================================================================
// State Validators
// ============================================================================
/**
 * Validates state transitions
 */
class StateValidator {
    /**
     * Validate state transition is allowed
     */
    static validateTransition(from, to) {
        const validTransitions = VALID_TRANSITIONS.get(from);
        return validTransitions ? validTransitions.has(to) : false;
    }
    /**
     * Validate state chain
     */
    static validateStateChain(states) {
        if (states.length < 2) {
            return true;
        }
        for (let i = 0; i < states.length - 1; i++) {
            if (!this.validateTransition(states[i], states[i + 1])) {
                return false;
            }
        }
        return true;
    }
    /**
     * Get shortest path between states
     */
    static getShortestPath(from, to) {
        if (from === to) {
            return [from];
        }
        // BFS to find shortest path
        const queue = [
            { state: from, path: [from] }
        ];
        const visited = new Set([from]);
        while (queue.length > 0) {
            const { state, path } = queue.shift();
            const transitions = VALID_TRANSITIONS.get(state);
            if (!transitions) {
                continue;
            }
            for (const nextState of transitions) {
                if (nextState === to) {
                    return [...path, nextState];
                }
                if (!visited.has(nextState)) {
                    visited.add(nextState);
                    queue.push({
                        state: nextState,
                        path: [...path, nextState]
                    });
                }
            }
        }
        return null; // No path found
    }
    /**
     * Check if state is reachable
     */
    static isReachable(from, to) {
        return this.getShortestPath(from, to) !== null;
    }
}
exports.StateValidator = StateValidator;
//# sourceMappingURL=task-state-machine.js.map