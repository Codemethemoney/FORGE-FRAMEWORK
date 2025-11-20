import React, { useCallback, useMemo } from 'react';
import { createCounter, incrementCounter, decrementCounter } from './utils/counterUtils.js';
import './Counter.css';

/**
 * Counter component that displays a count value with increment and decrement functionality
 * Built using functional programming principles
 * 
 * @param {Object} props - Component props
 * @param {number} props.initialValue - Initial counter value (default: 0)
 * @param {number} props.step - Step size for increment/decrement (default: 1)
 * @param {number} props.min - Minimum allowed value (optional)
 * @param {number} props.max - Maximum allowed value (optional)
 * @param {Function} props.onChange - Callback fired when counter value changes
 * @returns {JSX.Element} Counter component
 */
const Counter = ({
  initialValue = 0,
  step = 1,
  min = null,
  max = null,
  onChange = null
}) => {
  // Initialize counter state using functional approach
  const [counter, setCounter] = React.useState(() => 
    createCounter(initialValue, { min, max })
  );

  // Memoized counter display value
  const displayValue = useMemo(() => counter.value, [counter.value]);

  // Memoized button states to prevent unnecessary re-renders
  const buttonStates = useMemo(() => ({
    canIncrement: max === null || counter.value < max,
    canDecrement: min === null || counter.value > min
  }), [counter.value, min, max]);

  /**
   * Handle increment action with bounds checking
   */
  const handleIncrement = useCallback(() => {
    const newCounter = incrementCounter(counter, step);
    
    // Only update if the value actually changed (respects bounds)
    if (newCounter.value !== counter.value) {
      setCounter(newCounter);
      onChange?.(newCounter.value);
    }
  }, [counter, step, onChange]);

  /**
   * Handle decrement action with bounds checking
   */
  const handleDecrement = useCallback(() => {
    const newCounter = decrementCounter(counter, step);
    
    // Only update if the value actually changed (respects bounds)
    if (newCounter.value !== counter.value) {
      setCounter(newCounter);
      onChange?.(newCounter.value);
    }
  }, [counter, step, onChange]);

  /**
   * Handle keyboard navigation for accessibility
   */
  const handleKeyDown = useCallback((event, action) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      action();
    }
  }, []);

  return (
    <div className="counter-container">
      <div className="counter-wrapper">
        <h2 className="counter-title">Counter</h2>
        
        <div className="counter-display">
          <span className="counter-value" aria-live="polite">
            {displayValue.toLocaleString()}
          </span>
        </div>

        <div className="counter-controls">
          <button
            type="button"
            className={`counter-btn counter-btn--decrement ${
              !buttonStates.canDecrement ? 'counter-btn--disabled' : ''
            }`}
            onClick={handleDecrement}
            onKeyDown={(e) => handleKeyDown(e, handleDecrement)}
            disabled={!buttonStates.canDecrement}
            aria-label={`Decrease counter by ${step}`}
            aria-describedby="counter-value"
          >
            <span className="counter-btn__icon">−</span>
            <span className="counter-btn__text">Decrease</span>
          </button>

          <button
            type="button"
            className={`counter-btn counter-btn--increment ${
              !buttonStates.canIncrement ? 'counter-btn--disabled' : ''
            }`}
            onClick={handleIncrement}
            onKeyDown={(e) => handleKeyDown(e, handleIncrement)}
            disabled={!buttonStates.canIncrement}
            aria-label={`Increase counter by ${step}`}
            aria-describedby="counter-value"
          >
            <span className="counter-btn__icon">+</span>
            <span className="counter-btn__text">Increase</span>
          </button>
        </div>

        {/* Display bounds information if provided */}
        {(min !== null || max !== null) && (
          <div className="counter-bounds">
            {min !== null && <span className="counter-bounds__min">Min: {min}</span>}
            {max !== null && <span className="counter-bounds__max">Max: {max}</span>}
          </div>
        )}
      </div>
    </div>
  );
};

export default Counter;