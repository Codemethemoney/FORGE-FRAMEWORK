/**
 * @fileoverview Task State Machine Implementation
 * @module @forge/agent-tasks/state
 * @version 1.0.0
 * 
 * Manages task state transitions with validation and history tracking.
 */

import { EventEmitter } from 'events';
import {
  TaskStatus,
  TaskStateMachine,
  StateTransition,
  StateChangeCallback,
  TaskId,
  TaskEventType,
  TaskEvent
} from '../types';

// ============================================================================
// State Transition Rules
// ============================================================================

/**
 * Valid state transitions map
 */
const VALID_TRANSITIONS: Map<TaskStatus, Set<TaskStatus>> = new Map([
  [TaskStatus.CREATED, new Set([
    TaskStatus.QUEUED,
    TaskStatus.SCHEDULED,
    TaskStatus.CANCELLED
  ])],
  [TaskStatus.QUEUED, new Set([
    TaskStatus.SCHEDULED,
    TaskStatus.RUNNING,
    TaskStatus.CANCELLED
  ])],
  [TaskStatus.SCHEDULED, new Set([
    TaskStatus.QUEUED,
    TaskStatus.RUNNING,
    TaskStatus.PAUSED,
    TaskStatus.CANCELLED
  ])],
  [TaskStatus.RUNNING, new Set([
    TaskStatus.PAUSED,
    TaskStatus.COMPLETED,
    TaskStatus.FAILED,
    TaskStatus.CANCELLED,
    TaskStatus.RETRYING
  ])],
  [TaskStatus.PAUSED, new Set([
    TaskStatus.RUNNING,
    TaskStatus.CANCELLED
  ])],
  [TaskStatus.COMPLETED, new Set([
    // Terminal state - no transitions
  ])],
  [TaskStatus.FAILED, new Set([
    TaskStatus.RETRYING,
    TaskStatus.CANCELLED
  ])],
  [TaskStatus.CANCELLED, new Set([
    // Terminal state - no transitions
  ])],
  [TaskStatus.RETRYING, new Set([
    TaskStatus.RUNNING,
    TaskStatus.FAILED,
    TaskStatus.CANCELLED
  ])]
]);

// ============================================================================
// Task State Machine Implementation
// ============================================================================

/**
 * State machine for managing task lifecycle
 */
export class TaskStateMachineImpl implements TaskStateMachine {
  private _currentState: TaskStatus;
  private history: StateTransition[];
  private eventEmitter: EventEmitter;
  private taskId: TaskId;
  private maxHistorySize: number;
  private locked: boolean;

  constructor(
    taskId: TaskId,
    initialState: TaskStatus = TaskStatus.CREATED,
    maxHistorySize = 100
  ) {
    this.taskId = taskId;
    this._currentState = initialState;
    this.history = [];
    this.eventEmitter = new EventEmitter();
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
  get currentState(): TaskStatus {
    return this._currentState;
  }

  /**
   * Transition to a new state
   */
  async transition(to: TaskStatus, reason?: string): Promise<boolean> {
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
      const transition: StateTransition = {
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
    } finally {
      this.locked = false;
    }
  }

  /**
   * Check if transition is valid
   */
  canTransition(to: TaskStatus): boolean {
    const validTransitions = VALID_TRANSITIONS.get(this._currentState);
    return validTransitions ? validTransitions.has(to) : false;
  }

  /**
   * Get valid transitions from current state
   */
  getValidTransitions(): TaskStatus[] {
    const validTransitions = VALID_TRANSITIONS.get(this._currentState);
    return validTransitions ? Array.from(validTransitions) : [];
  }

  /**
   * Register state change callback
   */
  onStateChange(callback: StateChangeCallback): void {
    this.eventEmitter.on('stateChange', callback);
  }

  /**
   * Unregister state change callback
   */
  offStateChange(callback: StateChangeCallback): void {
    this.eventEmitter.off('stateChange', callback);
  }

  /**
   * Get state history
   */
  getHistory(): StateTransition[] {
    return [...this.history];
  }

  /**
   * Get history for specific state
   */
  getHistoryForState(state: TaskStatus): StateTransition[] {
    return this.history.filter(t => t.to === state || t.from === state);
  }

  /**
   * Get last transition
   */
  getLastTransition(): StateTransition | null {
    return this.history.length > 0 
      ? this.history[this.history.length - 1] 
      : null;
  }

  /**
   * Get time in current state
   */
  getTimeInCurrentState(): number {
    const lastTransition = this.getLastTransition();
    if (!lastTransition) {
      return 0;
    }
    return Date.now() - lastTransition.timestamp.getTime();
  }

  /**
   * Check if in terminal state
   */
  isTerminalState(): boolean {
    return this._currentState === TaskStatus.COMPLETED ||
           this._currentState === TaskStatus.CANCELLED;
  }

  /**
   * Check if in error state
   */
  isErrorState(): boolean {
    return this._currentState === TaskStatus.FAILED;
  }

  /**
   * Check if in active state
   */
  isActiveState(): boolean {
    return this._currentState === TaskStatus.RUNNING ||
           this._currentState === TaskStatus.RETRYING;
  }

  /**
   * Reset state machine
   */
  reset(): void {
    this._currentState = TaskStatus.CREATED;
    this.history = [];
    this.locked = false;
    
    this.addToHistory({
      from: TaskStatus.CREATED,
      to: TaskStatus.CREATED,
      timestamp: new Date(),
      reason: 'State machine reset'
    });
  }

  /**
   * Add transition to history
   */
  private addToHistory(transition: StateTransition): void {
    this.history.push(transition);
    
    // Trim history if exceeds max size
    if (this.history.length > this.maxHistorySize) {
      this.history = this.history.slice(-this.maxHistorySize);
    }
  }

  /**
   * Emit state change event
   */
  private async emitStateChange(transition: StateTransition): Promise<void> {
    this.eventEmitter.emit('stateChange', transition);
  }

  /**
   * Emit specific events for certain transitions
   */
  private emitSpecificEvents(from: TaskStatus, to: TaskStatus): void {
    const event: TaskEvent = {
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
  private getEventTypeForTransition(to: TaskStatus): TaskEventType {
    switch (to) {
      case TaskStatus.CREATED:
        return TaskEventType.CREATED;
      case TaskStatus.QUEUED:
        return TaskEventType.QUEUED;
      case TaskStatus.SCHEDULED:
        return TaskEventType.SCHEDULED;
      case TaskStatus.RUNNING:
        return TaskEventType.STARTED;
      case TaskStatus.PAUSED:
        return TaskEventType.PAUSED;
      case TaskStatus.COMPLETED:
        return TaskEventType.COMPLETED;
      case TaskStatus.FAILED:
        return TaskEventType.FAILED;
      case TaskStatus.CANCELLED:
        return TaskEventType.CANCELLED;
      case TaskStatus.RETRYING:
        return TaskEventType.RETRYING;
      default:
        return TaskEventType.STARTED;
    }
  }
}

// ============================================================================
// State Machine Manager
// ============================================================================

/**
 * Manages multiple task state machines
 */
export class StateMachineManager {
  private stateMachines: Map<TaskId, TaskStateMachineImpl>;
  private eventEmitter: EventEmitter;

  constructor() {
    this.stateMachines = new Map();
    this.eventEmitter = new EventEmitter();
  }

  /**
   * Create a new state machine
   */
  createStateMachine(
    taskId: TaskId,
    initialState?: TaskStatus
  ): TaskStateMachineImpl {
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
  getStateMachine(taskId: TaskId): TaskStateMachineImpl | undefined {
    return this.stateMachines.get(taskId);
  }

  /**
   * Remove state machine
   */
  removeStateMachine(taskId: TaskId): boolean {
    return this.stateMachines.delete(taskId);
  }

  /**
   * Get all state machines
   */
  getAllStateMachines(): Map<TaskId, TaskStateMachineImpl> {
    return new Map(this.stateMachines);
  }

  /**
   * Get state machines by state
   */
  getStateMachinesByState(state: TaskStatus): TaskStateMachineImpl[] {
    const machines: TaskStateMachineImpl[] = [];
    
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
  async transitionMultiple(
    taskIds: TaskId[],
    to: TaskStatus,
    reason?: string
  ): Promise<Map<TaskId, boolean>> {
    const results = new Map<TaskId, boolean>();

    for (const taskId of taskIds) {
      const machine = this.stateMachines.get(taskId);
      if (machine) {
        const success = await machine.transition(to, reason);
        results.set(taskId, success);
      } else {
        results.set(taskId, false);
      }
    }

    return results;
  }

  /**
   * Get statistics
   */
  getStatistics(): {
    total: number;
    byState: Map<TaskStatus, number>;
    terminal: number;
    active: number;
    error: number;
  } {
    const byState = new Map<TaskStatus, number>();
    let terminal = 0;
    let active = 0;
    let error = 0;

    for (const machine of this.stateMachines.values()) {
      const state = machine.currentState;
      byState.set(state, (byState.get(state) || 0) + 1);

      if (machine.isTerminalState()) terminal++;
      if (machine.isActiveState()) active++;
      if (machine.isErrorState()) error++;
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
  onStateChange(
    callback: (data: { taskId: TaskId; transition: StateTransition }) => void
  ): void {
    this.eventEmitter.on('stateChange', callback);
  }

  /**
   * Unsubscribe from state changes
   */
  offStateChange(
    callback: (data: { taskId: TaskId; transition: StateTransition }) => void
  ): void {
    this.eventEmitter.off('stateChange', callback);
  }

  /**
   * Clear all state machines
   */
  clear(): void {
    this.stateMachines.clear();
  }
}

// ============================================================================
// State Validators
// ============================================================================

/**
 * Validates state transitions
 */
export class StateValidator {
  /**
   * Validate state transition is allowed
   */
  static validateTransition(from: TaskStatus, to: TaskStatus): boolean {
    const validTransitions = VALID_TRANSITIONS.get(from);
    return validTransitions ? validTransitions.has(to) : false;
  }

  /**
   * Validate state chain
   */
  static validateStateChain(states: TaskStatus[]): boolean {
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
  static getShortestPath(
    from: TaskStatus,
    to: TaskStatus
  ): TaskStatus[] | null {
    if (from === to) {
      return [from];
    }

    // BFS to find shortest path
    const queue: Array<{ state: TaskStatus; path: TaskStatus[] }> = [
      { state: from, path: [from] }
    ];
    const visited = new Set<TaskStatus>([from]);

    while (queue.length > 0) {
      const { state, path } = queue.shift()!;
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
  static isReachable(from: TaskStatus, to: TaskStatus): boolean {
    return this.getShortestPath(from, to) !== null;
  }
}

// ============================================================================
// Export
// ============================================================================

export {
  VALID_TRANSITIONS,
  StateMachineManager,
  StateValidator
};
