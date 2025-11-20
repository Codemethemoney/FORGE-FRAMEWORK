/**
 * Type definitions and interfaces for the counter application
 * Using JSDoc comments for type checking in JavaScript
 */

/**
 * Counter object type definition
 * @typedef {Object} Counter
 * @property {number} value - Current counter value
 * @property {number|null} min - Minimum allowed value (null for no limit)
 * @property {number|null} max - Maximum allowed value (null for no limit)
 * @property {string} createdAt - ISO timestamp of creation
 * @property {string} lastModified - ISO timestamp of last modification
 */

/**
 * Counter options for initialization
 * @typedef {Object} CounterOptions
 * @property {number|null} [min=null] - Minimum allowed value
 * @property {number|null} [max=null] - Maximum allowed value
 */

/**
 * Counter statistics object
 * @typedef {Object} CounterStats
 * @property {number} value - Current value
 * @property {number|null} min - Minimum bound
 * @property {number|null} max - Maximum bound
 * @property {number|null} range - Total range (max - min)
 * @property {number|null} progress - Progress percentage within range
 * @property {boolean} canIncrement - Whether counter can be incremented
 * @property {boolean} canDecrement - Whether counter can be decremented
 * @property {boolean} isAtMin - Whether counter is at minimum value
 * @property {boolean} isAtMax - Whether counter is at maximum value
 * @property {string} createdAt - Creation timestamp
 * @property {string} lastModified - Last modification timestamp
 */

/**
 * Counter component props
 * @typedef {Object} CounterProps
 * @property {number} [initialValue=0] - Initial counter value
 * @property {number} [step=1] - Step size for increment/decrement
 * @property {number|null} [min=null] - Minimum allowed value
 * @property {number|null} [max=null] - Maximum allowed value
 * @property {function(number): void} [onChange=null] - Callback for value changes
 */

// Export types for use in other files (for documentation purposes)
export const Types = {
  Counter: 'Counter',
  CounterOptions: 'CounterOptions',
  CounterStats: 'CounterStats',
  CounterProps: 'CounterProps'
};