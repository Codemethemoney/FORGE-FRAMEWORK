/**
 * Utility functions for counter operations
 * Pure functions following functional programming principles
 */

/**
 * Creates a counter operation that ensures the result stays within bounds
 * @param {Function} operation - The operation to apply
 * @param {number} min - Minimum allowed value
 * @param {number} max - Maximum allowed value
 * @returns {Function} Bounded operation function
 */
export const createBoundedOperation = (operation, min = -Infinity, max = Infinity) => {
  return (current) => {
    const result = operation(current);
    return Math.min(Math.max(result, min), max);
  };
};

/**
 * Creates a step-based increment function
 * @param {number} step - Step size for increment
 * @returns {Function} Step increment function
 */
export const createStepIncrement = (step = 1) => (current) => current + step;

/**
 * Creates a step-based decrement function
 * @param {number} step - Step size for decrement
 * @returns {Function} Step decrement function
 */
export const createStepDecrement = (step = 1) => (current) => current - step;

/**
 * Creates a multiplication operation
 * @param {number} factor - Multiplication factor
 * @returns {Function} Multiply function
 */
export const createMultiply = (factor) => (current) => current * factor;

/**
 * Validates counter configuration
 * @param {Object} config - Counter configuration
 * @returns {Object} Validation result
 */
export const validateCounterConfig = ({ initialValue, min, max }) => {
  const errors = [];
  
  if (typeof initialValue !== 'number' || !isFinite(initialValue)) {
    errors.push('Initial value must be a finite number');
  }
  
  if (min !== undefined && (typeof min !== 'number' || !isFinite(min))) {
    errors.push('Minimum value must be a finite number');
  }
  
  if (max !== undefined && (typeof max !== 'number' || !isFinite(max))) {
    errors.push('Maximum value must be a finite number');
  }
  
  if (min !== undefined && max !== undefined && min > max) {
    errors.push('Minimum value cannot be greater than maximum value');
  }
  
  if (min !== undefined && initialValue < min) {
    errors.push('Initial value cannot be less than minimum value');
  }
  
  if (max !== undefined && initialValue > max) {
    errors.push('Initial value cannot be greater than maximum value');
  }
  
  return {
    isValid: errors.length === 0,
    errors
  };
};