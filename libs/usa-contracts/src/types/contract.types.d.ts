/**
 * US-A Contract System Type Definitions
 * Zero-ambiguity contract specifications with deterministic validation
 */
/**
 * Contract metadata for tracking and versioning
 */
export interface USAContractMetadata {
    /** Unique identifier for the contract (UUID v4) */
    id: string;
    /** Semantic version of the contract */
    version: string;
    /** ISO 8601 timestamp of contract creation */
    timestamp: string;
    /** Author information */
    author: {
        /** Name or identifier of the contract author */
        name: string;
        /** Email address for contact */
        email?: string;
        /** T-Code URI reference to author profile */
        tcodeUri?: string;
    };
    /** Parent contract ID if this is a revision */
    parentId?: string;
    /** Tags for categorization and search */
    tags?: string[];
    /** Contract priority level */
    priority?: 'critical' | 'high' | 'medium' | 'low';
    /** Contract status */
    status: 'draft' | 'proposed' | 'approved' | 'active' | 'completed' | 'rejected';
    /** T-Code hash of the contract content for integrity */
    contentHash?: string;
}
/**
 * Intent structure defining the problem and solution
 */
export interface USAContractIntent {
    /** Clear problem statement */
    problem: {
        /** One-line problem summary */
        summary: string;
        /** Detailed problem description */
        description: string;
        /** Current state or pain points */
        currentState?: string;
        /** Impact if not solved */
        impact?: string;
        /** Affected users or systems */
        affectedEntities?: string[];
    };
    /** Proposed solution */
    solution: {
        /** One-line solution summary */
        summary: string;
        /** Detailed solution approach */
        approach: string;
        /** Expected outcome after implementation */
        expectedOutcome: string;
        /** Alternative approaches considered */
        alternatives?: string[];
        /** Rationale for chosen approach */
        rationale?: string;
    };
    /** Success metrics */
    metrics?: {
        /** Metric name */
        name: string;
        /** Current value */
        current?: number | string;
        /** Target value */
        target: number | string;
        /** Measurement unit */
        unit?: string;
        /** How to measure */
        measurement?: string;
    }[];
}
/**
 * Scope boundaries defining what is included/excluded
 */
export interface USAContractScope {
    /** Files and patterns included in scope */
    included: {
        /** Specific file paths */
        files?: string[];
        /** Directory paths */
        directories?: string[];
        /** Glob patterns for matching */
        patterns?: string[];
        /** Programming languages */
        languages?: string[];
        /** File extensions */
        extensions?: string[];
    };
    /** Files and patterns explicitly excluded */
    excluded?: {
        /** Specific file paths to exclude */
        files?: string[];
        /** Directory paths to exclude */
        directories?: string[];
        /** Glob patterns to exclude */
        patterns?: string[];
    };
    /** Dependency scope */
    dependencies?: {
        /** Include direct dependencies */
        direct?: boolean;
        /** Include transitive dependencies */
        transitive?: boolean;
        /** Specific packages to track */
        packages?: string[];
    };
    /** Maximum depth for directory traversal */
    maxDepth?: number;
    /** T-Code URIs for scope boundaries */
    tcodeRefs?: string[];
}
/**
 * Acceptance criteria for contract completion
 */
export interface USAContractAcceptanceCriteria {
    /** Unique ID for this criterion */
    id: string;
    /** Description of the criterion */
    description: string;
    /** Type of validation */
    type: 'automated' | 'manual' | 'hybrid';
    /** Validation specification */
    validation: {
        /** Test command or script */
        command?: string;
        /** Expected output or result */
        expected?: any;
        /** Tolerance for numeric comparisons */
        tolerance?: number;
        /** Regex pattern for string matching */
        pattern?: string;
        /** Custom validation function name */
        validator?: string;
    };
    /** Is this criterion required for contract completion */
    required: boolean;
    /** Weight for scoring (0-100) */
    weight?: number;
    /** Dependencies on other criteria */
    dependsOn?: string[];
}
/**
 * Compliance rules for contract execution
 */
export interface USAContractCompliance {
    /** Linting rules */
    linting?: {
        /** ESLint configuration */
        eslint?: {
            enabled: boolean;
            configFile?: string;
            maxErrors?: number;
            maxWarnings?: number;
        };
        /** Prettier configuration */
        prettier?: {
            enabled: boolean;
            configFile?: string;
        };
        /** Custom linters */
        custom?: Array<{
            name: string;
            command: string;
            configFile?: string;
        }>;
    };
    /** Test coverage requirements */
    coverage?: {
        /** Minimum statement coverage percentage */
        statements?: number;
        /** Minimum branch coverage percentage */
        branches?: number;
        /** Minimum function coverage percentage */
        functions?: number;
        /** Minimum line coverage percentage */
        lines?: number;
        /** Enforce coverage for specific files/patterns */
        enforceOn?: string[];
    };
    /** Security requirements */
    security?: {
        /** Run security audit */
        auditEnabled?: boolean;
        /** Maximum critical vulnerabilities allowed */
        maxCritical?: number;
        /** Maximum high vulnerabilities allowed */
        maxHigh?: number;
        /** OWASP compliance check */
        owaspEnabled?: boolean;
        /** Secret detection enabled */
        secretScanEnabled?: boolean;
    };
    /** Performance requirements */
    performance?: {
        /** Maximum build time in seconds */
        maxBuildTime?: number;
        /** Maximum bundle size in bytes */
        maxBundleSize?: number;
        /** Maximum memory usage in MB */
        maxMemoryUsage?: number;
        /** Latency requirements in ms */
        maxLatency?: number;
    };
    /** License compliance */
    license?: {
        /** Allowed licenses */
        allowed?: string[];
        /** Forbidden licenses */
        forbidden?: string[];
        /** Check transitive dependencies */
        checkTransitive?: boolean;
    };
}
/**
 * Execution context and environment
 */
export interface USAContractExecution {
    /** Execution environment */
    environment?: {
        /** Node.js version requirement */
        nodeVersion?: string;
        /** Required environment variables */
        variables?: Record<string, string>;
        /** Operating system constraints */
        os?: ('linux' | 'darwin' | 'win32')[];
    };
    /** Pre-execution hooks */
    preHooks?: Array<{
        name: string;
        command: string;
        continueOnError?: boolean;
    }>;
    /** Post-execution hooks */
    postHooks?: Array<{
        name: string;
        command: string;
        continueOnError?: boolean;
    }>;
    /** Timeout settings */
    timeout?: {
        /** Overall execution timeout in seconds */
        total?: number;
        /** Individual test timeout in seconds */
        test?: number;
        /** Build timeout in seconds */
        build?: number;
    };
    /** Rollback configuration */
    rollback?: {
        /** Enable automatic rollback on failure */
        enabled: boolean;
        /** Conditions that trigger rollback */
        triggers?: ('test-failure' | 'build-failure' | 'compliance-violation' | 'timeout')[];
        /** Strategy for rollback */
        strategy?: 'git-revert' | 'git-reset' | 'custom';
        /** Custom rollback command */
        command?: string;
    };
}
/**
 * Complete US-A Contract structure
 */
export interface USAContract {
    /** Contract metadata */
    metadata: USAContractMetadata;
    /** Intent (problem/solution) */
    intent: USAContractIntent;
    /** Scope boundaries */
    scope: USAContractScope;
    /** Acceptance criteria */
    acceptanceCriteria: USAContractAcceptanceCriteria[];
    /** Compliance rules */
    compliance?: USAContractCompliance;
    /** Execution configuration */
    execution?: USAContractExecution;
    /** Custom extensions */
    extensions?: Record<string, any>;
}
/**
 * Contract validation result
 */
export interface USAContractValidationResult {
    /** Overall validation status */
    valid: boolean;
    /** Validation timestamp */
    timestamp: string;
    /** Individual validation results */
    validations: Array<{
        /** Name of the validation */
        name: string;
        /** Did it pass */
        passed: boolean;
        /** Error or warning message */
        message?: string;
        /** Severity level */
        severity?: 'error' | 'warning' | 'info';
        /** Additional details */
        details?: any;
    }>;
    /** Performance metrics */
    performance?: {
        /** Total validation time in ms */
        duration: number;
        /** Individual validator timings */
        timings?: Record<string, number>;
    };
    /** Suggested fixes */
    suggestions?: Array<{
        /** What to fix */
        issue: string;
        /** How to fix it */
        fix: string;
        /** Is it auto-fixable */
        autoFixable?: boolean;
    }>;
}
/**
 * Contract generation request from natural language
 */
export interface USAContractGenerationRequest {
    /** Natural language description */
    description: string;
    /** Context about the project */
    context?: {
        /** Project type */
        projectType?: 'api' | 'library' | 'application' | 'service';
        /** Primary language */
        language?: string;
        /** Framework being used */
        framework?: string;
        /** Existing contracts to reference */
        relatedContracts?: string[];
    };
    /** Hints for generation */
    hints?: {
        /** Suggested scope */
        scope?: Partial<USAContractScope>;
        /** Suggested compliance rules */
        compliance?: Partial<USAContractCompliance>;
        /** Priority level */
        priority?: USAContractMetadata['priority'];
    };
}
/**
 * Contract diff for tracking changes
 */
export interface USAContractDiff {
    /** Original contract */
    original: USAContract;
    /** Modified contract */
    modified: USAContract;
    /** List of changes */
    changes: Array<{
        /** Path to the changed field */
        path: string;
        /** Type of change */
        type: 'added' | 'removed' | 'modified';
        /** Original value */
        oldValue?: any;
        /** New value */
        newValue?: any;
    }>;
    /** Impact analysis */
    impact?: {
        /** Does it change scope */
        scopeChanged: boolean;
        /** Does it change acceptance criteria */
        criteriaChanged: boolean;
        /** Does it change compliance rules */
        complianceChanged: boolean;
        /** Risk level of the change */
        riskLevel: 'low' | 'medium' | 'high';
    };
}
export declare function isUSAContract(obj: any): obj is USAContract;
export declare function isValidContractStatus(status: string): status is USAContractMetadata['status'];
export declare function isValidPriority(priority: string): priority is USAContractMetadata['priority'];
//# sourceMappingURL=contract.types.d.ts.map