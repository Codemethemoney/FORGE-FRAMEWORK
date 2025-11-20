/**
 * Counter Component - A functional counter with increment and decrement capabilities
 * 
 * This component provides a clean, accessible counter interface with the following features:
 * - Increment/decrement functionality
 * - Keyboard accessibility
 * - Visual feedback for interactions
 * - Responsive design
 */

import React, { useState, useCallback } from 'react';
import './Counter.css';

/**
 * Pure function to increment a counter value
 * @param {number} current - Current counter value
 * @returns {number} Incremented value
 */
const increment = (current) => current + 1;

/**
 * Pure function to decrement a counter value
 * @param {number} current - Current counter value
 * @returns {number} Decremented value
 */
const decrement = (current) => current - 1;

/**
 * Pure function to reset counter to initial value
 * @param {number} initialValue - Initial counter value
 * @returns {number} Reset value
 */
const reset = (initialValue) => initialValue;

/**
 * Counter component using functional programming principles
 * @param {Object} props - Component props
 * @param {number} props.initialValue - Initial counter value (default: 0)
 * @param {number} props.min - Minimum allowed value (optional)
 * @param {number} props.max - Maximum allowed value (optional)
 * @param {Function} props.onChange - Callback fired when counter value changes
 * @returns {JSX.Element} Counter component
 */
const Counter = ({ 
  initialValue = 0, 
  min = -Infinity, 
  max = Infinity, 
  onChange = () => {} 
}) => {
  const [count, setCount] = useState(initialValue);

  /**
   * Handles counter updates with boundary checks
   * @param {Function} operation - Pure function to apply to current count
   */
  const updateCounter = useCallback((operation) => {
    setCount(prevCount => {
      const newValue = operation(prevCount);
      
      // Apply boundary constraints
      const constrainedValue = Math.min(Math.max(newValue, min), max);
      
      // Only update if value actually changed
      if (constrainedValue !== prevCount) {
        // Call onChange callback with new value
        setTimeout(() => onChange(constrainedValue), 0);
        return constrainedValue;
      }
      
      return prevCount;
    });
  }, [min, max, onChange]);

  /**
   * Memoized handlers to prevent unnecessary re-renders
   */
  const handleIncrement = useCallback(() => {
    updateCounter(increment);
  }, [updateCounter]);

  const handleDecrement = useCallback(() => {
    updateCounter(decrement);
  }, [updateCounter]);

  const handleReset = useCallback(() => {
    updateCounter(() => reset(initialValue));
  }, [updateCounter, initialValue]);

  /**
   * Keyboard event handler for accessibility
   */
  const handleKeyDown = useCallback((event, action) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      action();
    }
  }, []);

  // Check if buttons should be disabled based on boundaries
  const isIncrementDisabled = count >= max;
  const isDecrementDisabled = count <= min;

  return (
    <div className="counter-container">
      <div className="counter-card">
        <h2 className="counter-title">Counter</h2>
        
        <div className="counter-display">
          <span className="counter-value" aria-live="polite" aria-label={`Current count: ${count}`}>
            {count}
          </span>
        </div>

        <div className="counter-controls">
          <button
            className={`counter-btn counter-btn--decrement ${isDecrementDisabled ? 'counter-btn--disabled' : ''}`}
            onClick={handleDecrement}
            onKeyDown={(e) => handleKeyDown(e, handleDecrement)}
            disabled={isDecrementDisabled}
            aria-label={`Decrease count. Current value: ${count}`}
            type="button"
          >
            <span className="btn-icon">−</span>
            <span className="btn-text">Decrement</span>
          </button>

          <button
            className="counter-btn counter-btn--reset"
            onClick={handleReset}
            onKeyDown={(e) => handleKeyDown(e, handleReset)}
            aria-label={`Reset count to ${initialValue}. Current value: ${count}`}
            type="button"
          >
            <span className="btn-icon">↻</span>
            <span className="btn-text">Reset</span>
          </button>

          <button
            className={`counter-btn counter-btn--increment ${isIncrementDisabled ? 'counter-btn--disabled' : ''}`}
            onClick={handleIncrement}
            onKeyDown={(e) => handleKeyDown(e, handleIncrement)}
            disabled={isIncrementDisabled}
            aria-label={`Increase count. Current value: ${count}`}
            type="button"
          >
            <span className="btn-icon">+</span>
            <span className="btn-text">Increment</span>
          </button>
        </div>

        {/* Display boundary information if applicable */}
        {(min !== -Infinity || max !== Infinity) && (
          <div className="counter-info">
            <small className="counter-bounds">
              Range: {min === -Infinity ? '−∞' : min} to {max === Infinity ? '+∞' : max}
            </small>
          </div>
        )}
      </div>
    </div>
  );
};

export default Counter;