/**
 * @fileoverview Testing Templates Index
 * @module @forge/bmad-templates/templates/testing
 */

export * from './unit-test-template';
export * from './integration-test-template';
export * from './e2e-test-template';

// Re-export commonly used templates
export { 
  UnitTestTemplate, 
  TDDTemplate, 
  MutationTestTemplate 
} from './unit-test-template';

export { 
  IntegrationTestTemplate, 
  APIIntegrationTemplate, 
  DatabaseIntegrationTemplate 
} from './integration-test-template';

export { 
  E2ETestTemplate, 
  VisualRegressionTemplate, 
  PerformanceTestTemplate 
} from './e2e-test-template';
