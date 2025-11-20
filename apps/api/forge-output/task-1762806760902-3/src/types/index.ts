/**
 * Type definitions for the React TypeScript application
 * Centralizes all type declarations for better maintainability
 */

export interface Feature {
  readonly id: number;
  readonly title: string;
  readonly description: string;
  readonly icon: string;
  readonly category: 'development' | 'framework' | 'performance' | 'design';
}

export interface User {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly avatar?: string;
  readonly role: 'admin' | 'user' | 'guest';
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface ApiResponse<T> {
  readonly data: T;
  readonly message: string;
  readonly success: boolean;
  readonly timestamp: string;
}

export interface LoadingState {
  readonly isLoading: boolean;
  readonly error: string | null;
  readonly progress?: number;
}

export type Theme = 'light' | 'dark' | 'system';

export type ButtonVariant = 'primary' | 'secondary' | 'success' | 'warning' | 'danger';

export type Size = 'small' | 'medium' | 'large';

// Utility types
export type Optional<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;
export type RequiredKeys<T> = {
  [K in keyof T]-?: {} extends Pick<T, K> ? never : K;
}[keyof T];