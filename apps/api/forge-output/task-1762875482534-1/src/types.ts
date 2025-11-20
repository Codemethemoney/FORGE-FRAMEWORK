/**
 * Calculator-related type definitions
 */

export type Operation = '+' | '-' | '*' | '/' | '=';

export type CalculatorState = {
  display: string;
  previousValue: number | null;
  operation: Operation | null;
  waitingForOperand: boolean;
  hasError: boolean;
};

export type CalculatorAction = 
  | { type: 'INPUT_DIGIT'; payload: string }
  | { type: 'INPUT_DOT' }
  | { type: 'INPUT_OPERATION'; payload: Operation }
  | { type: 'CALCULATE' }
  | { type: 'CLEAR' }
  | { type: 'CLEAR_ENTRY' }
  | { type: 'TOGGLE_SIGN' }
  | { type: 'PERCENTAGE' };