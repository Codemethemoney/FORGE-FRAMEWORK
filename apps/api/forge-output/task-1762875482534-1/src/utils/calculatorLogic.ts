/**
 * Pure functional calculator logic utilities
 */

import { CalculatorState, CalculatorAction, Operation } from '../types';

/**
 * Performs arithmetic calculation between two numbers
 */
const performCalculation = (firstOperand: number, secondOperand: number, operation: Operation): number => {
  switch (operation) {
    case '+':
      return firstOperand + secondOperand;
    case '-':
      return firstOperand - secondOperand;
    case '*':
      return firstOperand * secondOperand;
    case '/':
      if (secondOperand === 0) {
        throw new Error('Division by zero');
      }
      return firstOperand / secondOperand;
    default:
      return secondOperand;
  }
};

/**
 * Formats a number for display, handling edge cases
 */
export const formatDisplay = (value: string | number): string => {
  const num = typeof value === 'string' ? parseFloat(value) : value;
  
  if (isNaN(num)) return '0';
  
  // Handle very large or very small numbers with scientific notation
  if (Math.abs(num) > 999999999999 || (Math.abs(num) < 0.000001 && num !== 0)) {
    return num.toExponential(5);
  }
  
  // Remove unnecessary decimal places
  const formatted = num.toString();
  return formatted.length > 12 ? parseFloat(formatted).toPrecision(12) : formatted;
};

/**
 * Initial calculator state
 */
export const initialState: CalculatorState = {
  display: '0',
  previousValue: null,
  operation: null,
  waitingForOperand: false,
  hasError: false,
};

/**
 * Pure reducer function for calculator state management
 */
export const calculatorReducer = (state: CalculatorState, action: CalculatorAction): CalculatorState => {
  try {
    switch (action.type) {
      case 'INPUT_DIGIT': {
        if (state.hasError) return initialState;
        
        if (state.waitingForOperand) {
          return {
            ...state,
            display: action.payload,
            waitingForOperand: false,
          };
        }
        
        return {
          ...state,
          display: state.display === '0' ? action.payload : state.display + action.payload,
        };
      }

      case 'INPUT_DOT': {
        if (state.hasError) return initialState;
        
        if (state.waitingForOperand) {
          return {
            ...state,
            display: '0.',
            waitingForOperand: false,
          };
        }
        
        if (state.display.indexOf('.') === -1) {
          return {
            ...state,
            display: state.display + '.',
          };
        }
        
        return state;
      }

      case 'INPUT_OPERATION': {
        if (state.hasError) return initialState;
        
        const inputValue = parseFloat(state.display);
        
        if (state.previousValue === null) {
          return {
            ...state,
            previousValue: inputValue,
            operation: action.payload,
            waitingForOperand: true,
          };
        }
        
        if (state.operation && state.waitingForOperand) {
          return {
            ...state,
            operation: action.payload,
          };
        }
        
        if (state.operation) {
          const result = performCalculation(state.previousValue, inputValue, state.operation);
          
          return {
            ...state,
            display: formatDisplay(result),
            previousValue: result,
            operation: action.payload,
            waitingForOperand: true,
          };
        }
        
        return state;
      }

      case 'CALCULATE': {
        if (state.hasError) return initialState;
        
        const inputValue = parseFloat(state.display);
        
        if (state.previousValue !== null && state.operation) {
          const result = performCalculation(state.previousValue, inputValue, state.operation);
          
          return {
            ...state,
            display: formatDisplay(result),
            previousValue: null,
            operation: null,
            waitingForOperand: true,
          };
        }
        
        return state;
      }

      case 'CLEAR': {
        return initialState;
      }

      case 'CLEAR_ENTRY': {
        if (state.hasError) return initialState;
        
        return {
          ...state,
          display: '0',
        };
      }

      case 'TOGGLE_SIGN': {
        if (state.hasError) return initialState;
        
        const value = parseFloat(state.display);
        if (value === 0) return state;
        
        return {
          ...state,
          display: formatDisplay(-value),
        };
      }

      case 'PERCENTAGE': {
        if (state.hasError) return initialState;
        
        const value = parseFloat(state.display);
        
        return {
          ...state,
          display: formatDisplay(value / 100),
        };
      }

      default:
        return state;
    }
  } catch (error) {
    // Handle calculation errors (like division by zero)
    return {
      ...initialState,
      display: 'Error',
      hasError: true,
    };
  }
};