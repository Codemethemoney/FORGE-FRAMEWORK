import React, { useState, useCallback } from 'react';
import './Counter.css';

/**
 * Counter Component
 * 
 * A fully functional counter with increment, decrement, and reset functionality.
 * Features smooth animations, keyboard accessibility, and responsive design.
 * 
 * @returns {JSX.Element} The Counter component
 */
function Counter() {
  // State to track the current count value
  const [count, setCount] = useState(0);
  
  // State to track animation direction for visual feedback
  const [animationClass, setAnimationClass] = useState('');

  /**
   * Triggers animation effect when count changes
   * @param {string} direction - Animation direction ('up', 'down', or 'reset')
   */
  const triggerAnimation = useCallback((direction) => {
    setAnimationClass(direction);
    // Remove animation class after animation completes
    setTimeout(() => setAnimationClass(''), 300);
  }, []);

  /**
   * Increments the counter by 1
   */
  const increment = useCallback(() => {
    setCount(prevCount => prevCount + 1);
    triggerAnimation('up');
  }, [triggerAnimation]);

  /**
   * Decrements the counter by 1
   */
  const decrement = useCallback(() => {
    setCount(prevCount => prevCount - 1);
    triggerAnimation('down');
  }, [triggerAnimation]);

  /**
   * Resets the counter to 0
   */
  const reset = useCallback(() => {
    setCount(0);
    triggerAnimation('reset');
  }, [triggerAnimation]);

  /**
   * Handles keyboard events for accessibility
   * @param {KeyboardEvent} event - The keyboard event
   * @param {Function} action - The action to perform
   */
  const handleKeyPress = useCallback((event, action) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      action();
    }
  }, []);

  return (
    <div className="counter-container">
      <div className="counter-card">
        {/* Header Section */}
        <div className="counter-header">
          <h1 className="counter-title">Counter App</h1>
          <p className="counter-subtitle">Click buttons or use keyboard to interact</p>
        </div>

        {/* Display Section */}
        <div className="counter-display">
          <div className={`counter-value ${animationClass}`}>
            {count}
          </div>
          <div className="counter-label">Current Count</div>
        </div>

        {/* Controls Section */}
        <div className="counter-controls">
          {/* Decrement Button */}
          <button
            className="counter-btn counter-btn-decrement"
            onClick={decrement}
            onKeyDown={(e) => handleKeyPress(e, decrement)}
            aria-label="Decrement counter"
            title="Decrease count by 1"
          >
            <span className="btn-icon">−</span>
            <span className="btn-text">Decrease</span>
          </button>

          {/* Reset Button */}
          <button
            className="counter-btn counter-btn-reset"
            onClick={reset}
            onKeyDown={(e) => handleKeyPress(e, reset)}
            aria-label="Reset counter to zero"
            title="Reset count to 0"
            disabled={count === 0}
          >
            <span className="btn-icon">↻</span>
            <span className="btn-text">Reset</span>
          </button>

          {/* Increment Button */}
          <button
            className="counter-btn counter-btn-increment"
            onClick={increment}
            onKeyDown={(e) => handleKeyPress(e, increment)}
            aria-label="Increment counter"
            title="Increase count by 1"
          >
            <span className="btn-icon">+</span>
            <span className="btn-text">Increase</span>
          </button>
        </div>

        {/* Status Indicators */}
        <div className="counter-status">
          <div className="status-item">
            <span className="status-label">Status:</span>
            <span className={`status-value ${count > 0 ? 'positive' : count < 0 ? 'negative' : 'neutral'}`}>
              {count > 0 ? 'Positive' : count < 0 ? 'Negative' : 'Zero'}
            </span>
          </div>
          <div className="status-item">
            <span className="status-label">Absolute:</span>
            <span className="status-value">{Math.abs(count)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Counter;