"use strict";
/**
 * @forge/usa-contracts
 * US-A Contract Engine - Main entry point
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
exports.RulePriority = exports.ValidationRulesEngine = exports.ContractValidator = exports.ContractParseError = exports.ContractParser = exports.verifyContractIntegrity = exports.calculateContractHash = exports.calculateContentHash = exports.getShortRef = exports.isValidContractId = exports.generateContractId = exports.SUPPORTED_LANGUAGES = exports.SUPPORTED_EXTENSIONS = exports.DEFAULT_COMPLIANCE = exports.DEFAULT_TIMEOUTS = exports.SEVERITY_LEVELS = exports.PRIORITY_WEIGHTS = exports.CONTRACT_STATUS_TRANSITIONS = exports.SCHEMA_IDS = exports.SCHEMA_PATHS = void 0;
// Export all types
__exportStar(require("./types/contract.types"), exports);
// Export schema paths for external use
exports.SCHEMA_PATHS = {
    JSON: '../../contracts/schemas/usa-contract.schema.json',
    YAML: '../../contracts/schemas/usa-contract.schema.yaml',
};
// Export schema IDs for reference
exports.SCHEMA_IDS = {
    JSON: 'https://forge-framework.dev/schemas/usa-contract.schema.json',
    YAML: 'https://forge-framework.dev/schemas/usa-contract.schema.yaml',
};
// Contract status transitions
exports.CONTRACT_STATUS_TRANSITIONS = {
    draft: ['proposed', 'rejected'],
    proposed: ['approved', 'rejected', 'draft'],
    approved: ['active', 'rejected'],
    active: ['completed', 'rejected'],
    completed: [],
    rejected: ['draft'],
};
// Priority weights for scoring
exports.PRIORITY_WEIGHTS = {
    critical: 100,
    high: 75,
    medium: 50,
    low: 25,
};
// Validation severity levels
exports.SEVERITY_LEVELS = {
    error: 3,
    warning: 2,
    info: 1,
};
// Default timeout values (in ms)
exports.DEFAULT_TIMEOUTS = {
    validation: 500,
    generation: 1000,
    scopeCalculation: 2000,
    ciGate: 30000,
};
// Default compliance thresholds
exports.DEFAULT_COMPLIANCE = {
    coverage: {
        statements: 95,
        branches: 90,
        functions: 95,
        lines: 95,
    },
    linting: {
        maxErrors: 0,
        maxWarnings: 10,
    },
    security: {
        maxCritical: 0,
        maxHigh: 0,
    },
    performance: {
        maxBuildTime: 300,
        maxLatency: 500,
    },
};
// Supported file extensions for scope
exports.SUPPORTED_EXTENSIONS = [
    '.ts',
    '.tsx',
    '.js',
    '.jsx',
    '.json',
    '.yaml',
    '.yml',
    '.md',
    '.html',
    '.css',
    '.scss',
    '.sass',
    '.less',
    '.py',
    '.go',
    '.rs',
    '.java',
    '.cs',
    '.cpp',
    '.c',
    '.h',
    '.hpp',
];
// Supported programming languages
exports.SUPPORTED_LANGUAGES = [
    'typescript',
    'javascript',
    'python',
    'go',
    'rust',
    'java',
    'csharp',
    'cpp',
    'c',
    'html',
    'css',
    'scss',
    'yaml',
    'json',
    'xml',
    'markdown',
];
// Export utility functions
var id_generator_1 = require("./utils/id-generator");
Object.defineProperty(exports, "generateContractId", { enumerable: true, get: function () { return id_generator_1.generateContractId; } });
Object.defineProperty(exports, "isValidContractId", { enumerable: true, get: function () { return id_generator_1.isValidContractId; } });
Object.defineProperty(exports, "getShortRef", { enumerable: true, get: function () { return id_generator_1.getShortRef; } });
var hash_calculator_1 = require("./utils/hash-calculator");
Object.defineProperty(exports, "calculateContentHash", { enumerable: true, get: function () { return hash_calculator_1.calculateContentHash; } });
Object.defineProperty(exports, "calculateContractHash", { enumerable: true, get: function () { return hash_calculator_1.calculateContractHash; } });
Object.defineProperty(exports, "verifyContractIntegrity", { enumerable: true, get: function () { return hash_calculator_1.verifyContractIntegrity; } });
// Export parser
var contract_parser_1 = require("./parser/contract-parser");
Object.defineProperty(exports, "ContractParser", { enumerable: true, get: function () { return contract_parser_1.ContractParser; } });
Object.defineProperty(exports, "ContractParseError", { enumerable: true, get: function () { return contract_parser_1.ContractParseError; } });
// Export validator
var contract_validator_1 = require("./validator/contract-validator");
Object.defineProperty(exports, "ContractValidator", { enumerable: true, get: function () { return contract_validator_1.ContractValidator; } });
// Export rules engine
var rules_engine_1 = require("./validator/rules-engine");
Object.defineProperty(exports, "ValidationRulesEngine", { enumerable: true, get: function () { return rules_engine_1.ValidationRulesEngine; } });
Object.defineProperty(exports, "RulePriority", { enumerable: true, get: function () { return rules_engine_1.RulePriority; } });
//# sourceMappingURL=index.js.map