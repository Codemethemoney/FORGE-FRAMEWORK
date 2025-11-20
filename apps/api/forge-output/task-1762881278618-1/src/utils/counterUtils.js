/**
 * Counter utility functions following functional programming principles
 * All functions are pure and immutable
 */

/**
 * Creates a new counter object with initial value and constraints
 * 
 * @param {number} initialValue - The initial counter value
 * @param {Object} options - Configuration options
 * @param {number|null} options.min - Minimum allowed value
 * @param {number|null} options.max - Maximum allowed value
 * @returns {Object} Counter object with value and metadata
 */
export const createCounter = (initialValue = 0, { min = null, max = null } = {}) => {
  // Validate and clamp initial value within bounds
  let value = initialValue;
  
  if (min !== null && value < min) {
    value = min;
  }
  
  if (max !== null && value > max) {
    value = max;
  }

  return {
    value,
    min,
    max,
    // Metadata for debugging and state tracking
    createdAt: new Date().toISOString(),
    lastModified: new Date().toISOString()
  };
};

/**
 * Creates a new counter with an incremented value
 * Respects maximum bounds if set
 * 
 * @param {Object} counter - Current counter object
 * @param {number} step - Amount to increment by (default: 1)
 * @returns {Object} New counter object with incremented value
 */
export const incrementCounter = (counter, step = 1) => {
  if (!isValidCounter(counter)) {
    throw new Error('Invalid counter object provided');
  }

  if (typeof step !== 'number' || step <= 0) {
    throw new Error('Step must be a positive number');
  }

  const newValue = counter.value + step;
  
  // Respect maximum bounds
  const clampedValue = counter.max !== null && newValue > counter.max 
    ? counter.max 
    : newValue;

  return {
    ...counter,
    value: clampedValue,
    lastModified: new Date().toISOString()
  };
};

/**
 * Creates a new counter with a decremented value
 * Respects minimum bounds if set
 * 
 * @param {Object} counter - Current counter object
 * @param {number} step - Amount to decrement by (default: 1)
 * @returns {Object} New counter object with decremented value
 */
export const decrementCounter = (counter, step = 1) => {
  if (!isValidCounter(counter)) {
    throw new Error('Invalid counter object provided');
  }

  if (typeof step !== 'number' || step <= 0) {
    throw new Error('Step must be a positive number');
  }

  const newValue = counter.value - step;
  
  // Respect minimum bounds
  const clampedValue = counter.min !== null && newValue < counter.min 
    ? counter.min 
    : newValue;

  return {
    ...counter,
    value: clampedValue,
    lastModified: new Date().toISOString()
  };
};

/**
 * Resets counter to its initial value or a specified value
 * 
 * @param {Object} counter - Current counter object
 * @param {number|null} resetValue - Value to reset to (uses bounds if null)
 * @returns {Object} New counter object with reset value
 */
export const resetCounter = (counter, resetValue = null) => {
  if (!isValidCounter(counter)) {
    throw new Error('Invalid counter object provided');
  }

  let value = resetValue;
  
  // If no reset value provided, use 0 or the nearest bound
  if (value === null) {
    value = 0;
    
    if (counter.min !== null && value < counter.min) {
      value = counter.min;
    }
    
    if (counter.max !== null && value > counter.max) {
      value = counter.max;
    }
  }

  return {
    ...counter,
    value,
    lastModified: new Date().toISOString()
  };
};

/**
 * Checks if a counter can be incremented without violating bounds
 * 
 * @param {Object} counter - Counter object to check
 * @param {number} step - Amount to increment by (default: 1)
 * @returns {boolean} True if counter can be incremented
 */
export const canIncrement = (counter, step = 1) => {
  if (!isValidCounter(counter)) {
    return false;
  }

  if (counter.max === null) {
    return true;
  }

  return counter.value + step <= counter.max;
};

/**
 * Checks if a counter can be decremented without violating bounds
 * 
 * @param {Object} counter - Counter object to check
 * @param {number} step - Amount to decrement by (default: 1)
 * @returns {boolean} True if counter can be decremented
 */
export const canDecrement = (counter, step = 1) => {
  if (!isValidCounter(counter)) {
    return false;
  }

  if (counter.min === null) {
    return true;
  }

  return counter.value - step >= counter.min;
};

/**
 * Validates that an object is a properly formed counter
 * 
 * @param {any} counter - Object to validate
 * @returns {boolean} True if valid counter object
 */
export const isValidCounter = (counter) => {
  return (
    counter &&
    typeof counter === 'object' &&
    typeof counter.value === 'number' &&
    !isNaN(counter.value) &&
    isFinite(counter.value) &&
    (counter.min === null || typeof counter.min === 'number') &&
    (counter.max === null || typeof counter.max === 'number')
  );
};

/**
 * Gets counter statistics and metadata
 * 
 * @param {Object} counter - Counter object
 * @returns {Object} Statistics object with useful information
 */
export const getCounterStats = (counter) => {
  if (!isValidCounter(counter)) {
    throw new Error('Invalid counter object provided');
  }

  const range = counter.max !== null && counter.min !== null 
    ? counter.max - counter.min 
    : null;

  const progress = range !== null 
    ? ((counter.value - (counter.min || 0)) / range) * 100
    : null;

  return {
    value: counter.value,
    min: counter.min,
    max: counter.max,
    range,
    progress,
    canIncrement: canIncrement(counter),
    canDecrement: canDecrement(counter),
    isAtMin: counter.min !== null && counter.value === counter.min,
    isAtMax: counter.max !== null && counter.value === counter.max,
    createdAt: counter.createdAt,
    lastModified: counter.lastModified
  };
};