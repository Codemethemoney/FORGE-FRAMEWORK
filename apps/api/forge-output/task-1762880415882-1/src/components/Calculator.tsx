/**
 * Calculator React component providing a user-friendly interface
 * for performing arithmetic operations
 */

import React, { useState, useCallback } from 'react';
import { CalculationResult, CalculatorProps } from '../types';
import { add, subtract } from '../utils/calculatorCore';
import './Calculator.css';

const Calculator: React.FC<CalculatorProps> = ({ 
  precision = 2, 
  showHistory = true 
}) => {
  // State management for calculator inputs and history
  const [firstNumber, setFirstNumber] = useState<string>('');
  const [secondNumber, setSecondNumber] = useState<string>('');
  const [result, setResult] = useState<CalculationResult | null>(null);
  const [history, setHistory] = useState<CalculationResult[]>([]);
  const [error, setError] = useState<string>('');

  /**
   * Handles arithmetic operations with error handling
   * @param operation - The operation function to execute
   * @param operationName - Human-readable operation name for UI
   */
  const handleOperation = useCallback((
    operation: (a: number, b: number) => CalculationResult,
    operationName: string
  ) => {
    try {
      // Clear any previous errors
      setError('');
      
      // Parse and validate inputs
      const num1 = parseFloat(firstNumber);
      const num2 = parseFloat(secondNumber);
      
      if (isNaN(num1) || isNaN(num2)) {
        throw new Error('Please enter valid numbers');
      }
      
      // Perform calculation
      const calculationResult = operation(num1, num2);
      setResult(calculationResult);
      
      // Update history if enabled
      if (showHistory) {
        setHistory(prev => [calculationResult, ...prev.slice(0, 9)]); // Keep last 10 results
      }
      
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      setResult(null);
    }
  }, [firstNumber, secondNumber, showHistory]);

  /**
   * Clears all inputs, results, and errors
   */
  const handleClear = useCallback(() => {
    setFirstNumber('');
    setSecondNumber('');
    setResult(null);
    setError('');
  }, []);

  /**
   * Clears calculation history
   */
  const clearHistory = useCallback(() => {
    setHistory([]);
  }, []);

  /**
   * Formats number for display with specified precision
   */
  const formatNumber = (num: number): string => {
    return num.toFixed(precision);
  };

  return (
    <div className="calculator">
      <div className="calculator__header">
        <h1 className="calculator__title">TypeScript Calculator</h1>
        <p className="calculator__subtitle">Functional Programming Implementation</p>
      </div>

      <div className="calculator__main">
        <div className="calculator__inputs">
          <div className="input-group">
            <label className="input-group__label" htmlFor="first-number">
              First Number
            </label>
            <input
              id="first-number"
              type="number"
              className="input-group__input"
              value={firstNumber}
              onChange={(e) => setFirstNumber(e.target.value)}
              placeholder="Enter first number"
              step="any"
            />
          </div>

          <div className="input-group">
            <label className="input-group__label" htmlFor="second-number">
              Second Number
            </label>
            <input
              id="second-number"
              type="number"
              className="input-group__input"
              value={secondNumber}
              onChange={(e) => setSecondNumber(e.target.value)}
              placeholder="Enter second number"
              step="any"
            />
          </div>
        </div>

        <div className="calculator__operations">
          <button
            className="btn btn--primary btn--add"
            onClick={() => handleOperation(add, 'Addition')}
            disabled={!firstNumber || !secondNumber}
          >
            Add (+)
          </button>
          
          <button
            className="btn btn--primary btn--subtract"
            onClick={() => handleOperation(subtract, 'Subtraction')}
            disabled={!firstNumber || !secondNumber}
          >
            Subtract (−)
          </button>
          
          <button
            className="btn btn--secondary"
            onClick={handleClear}
          >
            Clear
          </button>
        </div>

        {error && (
          <div className="calculator__error">
            <span className="error-icon">⚠️</span>
            {error}
          </div>
        )}

        {result && (
          <div className="calculator__result">
            <h3 className="result__title">Result</h3>
            <div className="result__content">
              <span className="result__value">{formatNumber(result.value)}</span>
              <span className="result__operation">
                {result.operands[0]} {result.operation === 'addition' ? '+' : '−'} {result.operands[1]}
              </span>
            </div>
          </div>
        )}

        {showHistory && history.length > 0 && (
          <div className="calculator__history">
            <div className="history__header">
              <h3 className="history__title">Recent Calculations</h3>
              <button 
                className="btn btn--small btn--secondary"
                onClick={clearHistory}
              >
                Clear History
              </button>
            </div>
            
            <div className="history__list">
              {history.map((calc, index) => (
                <div key={`${calc.timestamp.getTime()}-${index}`} className="history__item">
                  <span className="history__calculation">
                    {calc.operands[0]} {calc.operation === 'addition' ? '+' : '−'} {calc.operands[1]} = {formatNumber(calc.value)}
                  </span>
                  <span className="history__timestamp">
                    {calc.timestamp.toLocaleTimeString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Calculator;