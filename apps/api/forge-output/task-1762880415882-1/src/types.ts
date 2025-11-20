/**
 * Type definitions for the calculator application
 */

/** Represents a calculator operation result */
export interface CalculationResult {
  value: number;
  operation: string;
  operands: number[];
  timestamp: Date;
}

/** Supported calculator operations */
export type CalculatorOperation = 'add' | 'subtract';

/** Calculator function signature */
export type CalculatorFunction = (a: number, b: number) => CalculationResult;

/** Props for the Calculator component */
export interface CalculatorProps {
  precision?: number;
  showHistory?: boolean;
}