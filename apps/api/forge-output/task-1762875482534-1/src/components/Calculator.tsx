/**
 * Main Calculator component using React hooks and functional programming principles
 */

import React, { useReducer, useCallback } from 'react';
import { calculatorReducer, initialState } from '../utils/calculatorLogic';
import { CalculatorAction } from '../types';
import './Calculator.css';

const Calculator: React.FC = () => {
  const [state, dispatch] = useReducer(calculatorReducer, initialState);

  // Memoized action creators
  const handleDigit = useCallback((digit: string) => {
    const action: CalculatorAction = { type: 'INPUT_DIGIT', payload: digit };
    dispatch(action);
  }, []);

  const handleOperation = useCallback((operation: '+' | '-' | '*' | '/') => {
    const action: CalculatorAction = { type: 'INPUT_OPERATION', payload: operation };
    dispatch(action);
  }, []);

  const handleEquals = useCallback(() => {
    dispatch({ type: 'CALCULATE' });
  }, []);

  const handleClear = useCallback(() => {
    dispatch({ type: 'CLEAR' });
  }, []);

  const handleClearEntry = useCallback(() => {
    dispatch({ type: 'CLEAR_ENTRY' });
  }, []);

  const handleDecimal = useCallback(() => {
    dispatch({ type: 'INPUT_DOT' });
  }, []);

  const handleToggleSign = useCallback(() => {
    dispatch({ type: 'TOGGLE_SIGN' });
  }, []);

  const handlePercentage = useCallback(() => {
    dispatch({ type: 'PERCENTAGE' });
  }, []);

  // Keyboard event handler
  const handleKeyPress = useCallback((event: React.KeyboardEvent) => {
    const { key } = event;
    
    if (/[0-9]/.test(key)) {
      handleDigit(key);
    } else if (['+', '-', '*', '/'].includes(key)) {
      handleOperation(key as '+' | '-' | '*' | '/');
    } else if (key === 'Enter' || key === '=') {
      handleEquals();
    } else if (key === 'Escape') {
      handleClear();
    } else if (key === 'Backspace') {
      handleClearEntry();
    } else if (key === '.') {
      handleDecimal();
    }
  }, [handleDigit, handleOperation, handleEquals, handleClear, handleClearEntry, handleDecimal]);

  return (
    <div className="calculator-container">
      <div className="calculator" onKeyDown={handleKeyPress} tabIndex={0}>
        <div className="calculator-header">
          <h1>Calculator</h1>
        </div>
        
        <div className={`calculator-display ${state.hasError ? 'error' : ''}`}>
          <span className="display-value">{state.display}</span>
          {state.operation && state.previousValue !== null && (
            <span className="operation-indicator">{state.operation}</span>
          )}
        </div>

        <div className="calculator-buttons">
          {/* First row - Clear functions and operations */}
          <button className="btn btn-secondary" onClick={handleClear}>
            AC
          </button>
          <button className="btn btn-secondary" onClick={handleClearEntry}>
            CE
          </button>
          <button className="btn btn-secondary" onClick={handlePercentage}>
            %
          </button>
          <button className="btn btn-operation" onClick={() => handleOperation('/')}>
            ÷
          </button>

          {/* Second row */}
          <button className="btn btn-number" onClick={() => handleDigit('7')}>
            7
          </button>
          <button className="btn btn-number" onClick={() => handleDigit('8')}>
            8
          </button>
          <button className="btn btn-number" onClick={() => handleDigit('9')}>
            9
          </button>
          <button className="btn btn-operation" onClick={() => handleOperation('*')}>
            ×
          </button>

          {/* Third row */}
          <button className="btn btn-number" onClick={() => handleDigit('4')}>
            4
          </button>
          <button className="btn btn-number" onClick={() => handleDigit('5')}>
            5
          </button>
          <button className="btn btn-number" onClick={() => handleDigit('6')}>
            6
          </button>
          <button className="btn btn-operation" onClick={() => handleOperation('-')}>
            −
          </button>

          {/* Fourth row */}
          <button className="btn btn-number" onClick={() => handleDigit('1')}>
            1
          </button>
          <button className="btn btn-number" onClick={() => handleDigit('2')}>
            2
          </button>
          <button className="btn btn-number" onClick={() => handleDigit('3')}>
            3
          </button>
          <button className="btn btn-operation" onClick={() => handleOperation('+')}>
            +
          </button>

          {/* Fifth row */}
          <button className="btn btn-secondary" onClick={handleToggleSign}>
            ±
          </button>
          <button className="btn btn-number" onClick={() => handleDigit('0')}>
            0
          </button>
          <button className="btn btn-number" onClick={handleDecimal}>
            .
          </button>
          <button className="btn btn-equals" onClick={handleEquals}>
            =
          </button>
        </div>

        <div className="calculator-footer">
          <p>Use keyboard for input • ESC to clear</p>
        </div>
      </div>
    </div>
  );
};

export default Calculator;