import type { ValidationResult } from '../types';

/**
 * Validate todo input
 */
export const validateTodoInput = (title: string): ValidationResult => {
  if (!title || !title.trim()) {
    return { isValid: false, error: 'Todo title is required' };
  }

  if (title.trim().length < 3) {
    return { isValid: false, error: 'Todo title must be at least 3 characters' };
  }

  if (title.trim().length > 200) {
    return { isValid: false, error: 'Todo title must be less than 200 characters' };
  }

  return { isValid: true };
};