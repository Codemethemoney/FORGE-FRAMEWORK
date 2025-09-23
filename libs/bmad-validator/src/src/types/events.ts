/**
 * @fileoverview Event types for the validation system
 * @module @forge/bmad-validator/types/events
 */

import {
  ValidationPhase,
  ValidationSeverity,
  ValidationType,
  BaseValidationEvent,
  ValidationStartedEvent,
  ValidationCompletedEvent,
  CheckpointValidationEvent,
  CriterionValidationEvent,
  ConfidenceUpdateEvent,
  ValidationRetryEvent
} from '@forge/bmad-interfaces';

// Re-export for convenience
export {
  BaseValidationEvent,
  ValidationStartedEvent,
  ValidationCompletedEvent,
  CheckpointValidationEvent,
  CriterionValidationEvent,
  ConfidenceUpdateEvent,
  ValidationRetryEvent
};
