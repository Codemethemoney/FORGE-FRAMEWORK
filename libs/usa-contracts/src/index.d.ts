/**
 * @forge/usa-contracts
 * US-A Contract Engine - Main entry point
 */
export * from './types/contract.types';
export declare const SCHEMA_PATHS: {
    readonly JSON: "../../contracts/schemas/usa-contract.schema.json";
    readonly YAML: "../../contracts/schemas/usa-contract.schema.yaml";
};
export declare const SCHEMA_IDS: {
    readonly JSON: "https://forge-framework.dev/schemas/usa-contract.schema.json";
    readonly YAML: "https://forge-framework.dev/schemas/usa-contract.schema.yaml";
};
export declare const CONTRACT_STATUS_TRANSITIONS: Record<string, string[]>;
export declare const PRIORITY_WEIGHTS: {
    readonly critical: 100;
    readonly high: 75;
    readonly medium: 50;
    readonly low: 25;
};
export declare const SEVERITY_LEVELS: {
    readonly error: 3;
    readonly warning: 2;
    readonly info: 1;
};
export declare const DEFAULT_TIMEOUTS: {
    readonly validation: 500;
    readonly generation: 1000;
    readonly scopeCalculation: 2000;
    readonly ciGate: 30000;
};
export declare const DEFAULT_COMPLIANCE: {
    readonly coverage: {
        readonly statements: 95;
        readonly branches: 90;
        readonly functions: 95;
        readonly lines: 95;
    };
    readonly linting: {
        readonly maxErrors: 0;
        readonly maxWarnings: 10;
    };
    readonly security: {
        readonly maxCritical: 0;
        readonly maxHigh: 0;
    };
    readonly performance: {
        readonly maxBuildTime: 300;
        readonly maxLatency: 500;
    };
};
export declare const SUPPORTED_EXTENSIONS: readonly [".ts", ".tsx", ".js", ".jsx", ".json", ".yaml", ".yml", ".md", ".html", ".css", ".scss", ".sass", ".less", ".py", ".go", ".rs", ".java", ".cs", ".cpp", ".c", ".h", ".hpp"];
export declare const SUPPORTED_LANGUAGES: readonly ["typescript", "javascript", "python", "go", "rust", "java", "csharp", "cpp", "c", "html", "css", "scss", "yaml", "json", "xml", "markdown"];
export { generateContractId, isValidContractId, getShortRef } from './utils/id-generator';
export { calculateContentHash, calculateContractHash, verifyContractIntegrity } from './utils/hash-calculator';
export { ContractParser, ContractParseError, ParseResult, ParseWarning, ParserOptions } from './parser/contract-parser';
export { ContractValidator, ValidatorConfig, ValidationRule, ValidationRuleResult } from './validator/contract-validator';
export { ValidationRulesEngine, RuleContext, RuleSet, ExecutionOptions, ExecutionResult, ValidationReport, RulePriority, EnhancedValidationRule } from './validator/rules-engine';
//# sourceMappingURL=index.d.ts.map