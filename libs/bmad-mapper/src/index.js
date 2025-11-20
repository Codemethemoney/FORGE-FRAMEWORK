"use strict";
/**
 * @fileoverview Main entry point for B-Mad Task-to-Contract Mapper
 * @module @forge/bmad-mapper
 */
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __exportStar = (this && this.__exportStar) || function(m, exports) {
    for (var p in m) if (p !== "default" && !Object.prototype.hasOwnProperty.call(exports, p)) __createBinding(exports, m, p);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PerformanceMonitor = exports.createLogger = exports.MappingCache = exports.ScopeOptimizer = exports.TraceabilityManager = exports.MappingValidator = exports.ComplianceMapper = exports.ScopeCalculator = exports.IntentFormulator = exports.RequirementExtractor = exports.RuleEngine = exports.TemplateSelector = exports.DependencyMapper = exports.TaskContractMapper = void 0;
// Export main engines
var task_contract_mapper_1 = require("./engine/task-contract-mapper");
Object.defineProperty(exports, "TaskContractMapper", { enumerable: true, get: function () { return task_contract_mapper_1.TaskContractMapper; } });
var dependency_mapper_1 = require("./engine/dependency-mapper");
Object.defineProperty(exports, "DependencyMapper", { enumerable: true, get: function () { return dependency_mapper_1.DependencyMapper; } });
// Export types
__exportStar(require("./types/mapper.types"), exports);
// Export patterns
var template_selector_1 = require("./patterns/template-selector");
Object.defineProperty(exports, "TemplateSelector", { enumerable: true, get: function () { return template_selector_1.TemplateSelector; } });
// Export rules
var rule_engine_1 = require("./rules/rule-engine");
Object.defineProperty(exports, "RuleEngine", { enumerable: true, get: function () { return rule_engine_1.RuleEngine; } });
// Export transformers
var requirement_extractor_1 = require("./transformers/requirement-extractor");
Object.defineProperty(exports, "RequirementExtractor", { enumerable: true, get: function () { return requirement_extractor_1.RequirementExtractor; } });
var intent_formulator_1 = require("./transformers/intent-formulator");
Object.defineProperty(exports, "IntentFormulator", { enumerable: true, get: function () { return intent_formulator_1.IntentFormulator; } });
var scope_calculator_1 = require("./transformers/scope-calculator");
Object.defineProperty(exports, "ScopeCalculator", { enumerable: true, get: function () { return scope_calculator_1.ScopeCalculator; } });
var compliance_mapper_1 = require("./transformers/compliance-mapper");
Object.defineProperty(exports, "ComplianceMapper", { enumerable: true, get: function () { return compliance_mapper_1.ComplianceMapper; } });
// Export validators
var mapping_validator_1 = require("./validators/mapping-validator");
Object.defineProperty(exports, "MappingValidator", { enumerable: true, get: function () { return mapping_validator_1.MappingValidator; } });
// Export traceability
var traceability_manager_1 = require("./traceability/traceability-manager");
Object.defineProperty(exports, "TraceabilityManager", { enumerable: true, get: function () { return traceability_manager_1.TraceabilityManager; } });
// Export optimization
var scope_optimizer_1 = require("./optimization/scope-optimizer");
Object.defineProperty(exports, "ScopeOptimizer", { enumerable: true, get: function () { return scope_optimizer_1.ScopeOptimizer; } });
// Export utilities
var mapping_cache_1 = require("./utils/mapping-cache");
Object.defineProperty(exports, "MappingCache", { enumerable: true, get: function () { return mapping_cache_1.MappingCache; } });
var logger_1 = require("./utils/logger");
Object.defineProperty(exports, "createLogger", { enumerable: true, get: function () { return logger_1.createLogger; } });
var performance_monitor_1 = require("./utils/performance-monitor");
Object.defineProperty(exports, "PerformanceMonitor", { enumerable: true, get: function () { return performance_monitor_1.PerformanceMonitor; } });
//# sourceMappingURL=index.js.map