"use strict";
/**
 * @fileoverview Developer Agent for code generation and synthesis
 * @module @forge/agent-core/agents/developer
 * @version 1.0.0
 * @license MIT
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.DeveloperAgent = exports.ContextWindowSize = void 0;
const base_agent_1 = require("../base/base-agent");
const types_1 = require("../types");
const message_broker_1 = require("../communication/message-broker");
/**
 * Code generation context window sizes
 */
var ContextWindowSize;
(function (ContextWindowSize) {
    ContextWindowSize[ContextWindowSize["SMALL"] = 4096] = "SMALL";
    ContextWindowSize[ContextWindowSize["MEDIUM"] = 8192] = "MEDIUM";
    ContextWindowSize[ContextWindowSize["LARGE"] = 16384] = "LARGE";
    ContextWindowSize[ContextWindowSize["XLARGE"] = 32768] = "XLARGE";
})(ContextWindowSize || (exports.ContextWindowSize = ContextWindowSize = {}));
/**
 * Developer Agent for code generation and synthesis
 */
class DeveloperAgent extends base_agent_1.BaseAgent {
    codeTemplates = new Map();
    contextManager = new Map();
    currentContextSize = 0;
    maxContextSize;
    constructor(config) {
        super({
            name: config?.name || 'DeveloperAgent',
            role: types_1.AgentRole.DEVELOPER,
            version: config?.version || '1.0.0',
            capabilities: [
                {
                    name: 'code-generation',
                    version: '1.0.0',
                    description: 'Generate code from specifications',
                },
                {
                    name: 'code-refactoring',
                    version: '1.0.0',
                    description: 'Refactor existing code',
                },
                {
                    name: 'code-review',
                    version: '1.0.0',
                    description: 'Review and analyze code',
                },
                {
                    name: 'incremental-generation',
                    version: '1.0.0',
                    description: 'Generate code incrementally with context windows',
                },
            ],
            ...config,
        });
        this.maxContextSize = config?.customConfig?.maxContextSize || ContextWindowSize.LARGE;
        this.initializeTemplates();
    }
    /**
     * Initialize code templates
     */
    initializeTemplates() {
        // TypeScript class template
        this.codeTemplates.set('typescript-class', `
/**
 * @fileoverview {{description}}
 * @module {{module}}
 * @version {{version}}
 */

export class {{className}} {
  {{properties}}

  constructor({{constructorParams}}) {
    {{constructorBody}}
  }

  {{methods}}
}
    `.trim());
        // React component template
        this.codeTemplates.set('react-component', `
import React from 'react';

interface {{componentName}}Props {
  {{props}}
}

export const {{componentName}}: React.FC<{{componentName}}Props> = ({
  {{destructuredProps}}
}) => {
  {{hooks}}

  return (
    {{jsx}}
  );
};
    `.trim());
        // More templates can be added here
    }
    /**
     * Initialize the developer agent
     */
    async onInitialize(context) {
        this.log(types_1.LogLevel.INFO, 'Initializing Developer Agent', {
            agentId: this.id,
            maxContextSize: this.maxContextSize,
        });
        // Subscribe to message broker
        message_broker_1.messageBroker.subscribe(this.id, async (message) => {
            await this.receive(message);
        });
    }
    /**
     * Start the developer agent
     */
    async onStart() {
        this.log(types_1.LogLevel.INFO, 'Developer Agent started');
    }
    /**
     * Pause the developer agent
     */
    async onPause() {
        this.log(types_1.LogLevel.INFO, 'Developer Agent paused');
    }
    /**
     * Resume the developer agent
     */
    async onResume() {
        this.log(types_1.LogLevel.INFO, 'Developer Agent resumed');
    }
    /**
     * Shutdown the developer agent
     */
    async onShutdown() {
        this.log(types_1.LogLevel.INFO, 'Developer Agent shutting down');
        this.codeTemplates.clear();
        this.contextManager.clear();
        message_broker_1.messageBroker.unsubscribe(this.id);
    }
    /**
     * Check if developer can handle a task
     */
    onCanHandle(task) {
        const supportedTypes = [
            'generate-code',
            'refactor-code',
            'review-code',
            'code-generation',
            'implementation',
            'optimization',
        ];
        return supportedTypes.includes(task.type);
    }
    /**
     * Plan code generation tasks
     */
    async onPlan(task) {
        const subtasks = [];
        // Analyze the task and break it down if needed
        if (this.requiresIncrementalGeneration(task)) {
            // Break into smaller chunks for incremental generation
            const chunks = this.splitIntoChunks(task);
            subtasks.push(...chunks);
        }
        else {
            // Single generation task
            subtasks.push(task);
        }
        return subtasks;
    }
    /**
     * Execute code generation task
     */
    async onExecute(task) {
        this.log(types_1.LogLevel.INFO, 'Executing code generation task', {
            taskId: task.id,
            taskType: task.type,
        });
        try {
            const request = task.payload;
            let result;
            switch (task.type) {
                case 'generate-code':
                case 'code-generation':
                    result = await this.generateCode(request);
                    break;
                case 'refactor-code':
                    result = await this.refactorCode(request);
                    break;
                case 'review-code':
                    result = await this.reviewCode(request);
                    break;
                default:
                    throw new Error(`Unsupported task type: ${task.type}`);
            }
            return {
                taskId: task.id,
                success: true,
                data: result,
                duration: Date.now() - task.createdAt,
                metrics: this.getMetrics(),
            };
        }
        catch (error) {
            this.log(types_1.LogLevel.ERROR, 'Code generation failed', {
                taskId: task.id,
                error: error instanceof Error ? error.message : String(error),
            });
            return {
                taskId: task.id,
                success: false,
                error: {
                    code: 'CODE_GENERATION_ERROR',
                    message: error instanceof Error ? error.message : String(error),
                    timestamp: Date.now(),
                    taskId: task.id,
                    agentId: this.id,
                    retryable: true,
                },
                duration: Date.now() - task.createdAt,
                metrics: this.getMetrics(),
            };
        }
    }
    /**
     * Validate generated code
     */
    async onValidate(result) {
        if (!result.success || !result.data) {
            return false;
        }
        const codeResult = result.data;
        // Basic validation checks
        if (!codeResult.code || codeResult.code.trim().length === 0) {
            return false;
        }
        // Check for syntax errors (simplified)
        try {
            this.validateSyntax(codeResult.code, codeResult.language);
            return true;
        }
        catch {
            return false;
        }
    }
    /**
     * Send a message
     */
    async onSend(message) {
        await message_broker_1.messageBroker.send(message);
    }
    /**
     * Receive a message
     */
    async onReceive(message) {
        this.log(types_1.LogLevel.DEBUG, 'Received message', {
            messageId: message.id,
            from: message.from,
            type: message.type,
        });
    }
    /**
     * Generate code from specification
     */
    async generateCode(request) {
        this.log(types_1.LogLevel.DEBUG, 'Generating code', {
            language: request.language,
            framework: request.framework,
            contextWindow: request.contextWindow,
        });
        // Manage context window
        const contextSize = request.contextWindow || ContextWindowSize.MEDIUM;
        this.manageContextWindow(contextSize);
        // Generate code based on specification
        const code = await this.synthesizeCode(request);
        // Generate tests if requested
        let tests;
        if (request.includeTests) {
            tests = await this.generateTests(code, request.language);
        }
        // Generate documentation if requested
        let documentation;
        if (request.includeDocumentation) {
            documentation = await this.generateDocumentation(code, request.language);
        }
        // Calculate metrics
        const metadata = this.calculateCodeMetrics(code);
        return {
            code,
            language: request.language,
            framework: request.framework,
            tests,
            documentation,
            metadata,
        };
    }
    /**
     * Synthesize code from specification
     */
    async synthesizeCode(request) {
        // This is a simplified implementation
        // In a real system, this would use AI/ML models or sophisticated templates
        const template = this.codeTemplates.get(`${request.language}-class`);
        if (!template) {
            // Generate basic code structure
            return this.generateBasicCode(request);
        }
        // Use template and fill in based on specification
        return this.fillTemplate(template, request);
    }
    /**
     * Generate basic code structure
     */
    generateBasicCode(request) {
        const { specification, language, style } = request;
        // Parse specification to extract requirements
        const requirements = this.parseSpecification(specification);
        // Generate code based on language and style
        switch (language.toLowerCase()) {
            case 'typescript':
            case 'javascript':
                return this.generateTypeScriptCode(requirements, style);
            case 'python':
                return this.generatePythonCode(requirements, style);
            case 'java':
                return this.generateJavaCode(requirements, style);
            default:
                return `// Generated code for ${language}\n// Specification: ${specification}`;
        }
    }
    /**
     * Parse specification to extract requirements
     */
    parseSpecification(specification) {
        // Simple parsing - in reality this would be more sophisticated
        return {
            className: 'GeneratedClass',
            methods: ['initialize', 'execute', 'cleanup'],
            properties: ['id', 'name', 'status'],
            description: specification,
        };
    }
    /**
     * Generate TypeScript code
     */
    generateTypeScriptCode(requirements, style) {
        const { className, methods, properties, description } = requirements;
        let code = `/**\n * ${description}\n */\n\n`;
        if (style === 'functional') {
            // Generate functional style code
            code += `export const ${className} = (() => {\n`;
            code += `  let state = {\n`;
            properties.forEach((prop) => {
                code += `    ${prop}: undefined,\n`;
            });
            code += `  };\n\n`;
            methods.forEach((method) => {
                code += `  const ${method} = () => {\n`;
                code += `    // Implementation\n`;
                code += `  };\n\n`;
            });
            code += `  return { ${methods.join(', ')} };\n`;
            code += `})();\n`;
        }
        else {
            // Generate class-based code
            code += `export class ${className} {\n`;
            // Properties
            properties.forEach((prop) => {
                code += `  private ${prop}: any;\n`;
            });
            code += '\n';
            // Constructor
            code += `  constructor() {\n`;
            code += `    // Initialize properties\n`;
            code += `  }\n\n`;
            // Methods
            methods.forEach((method) => {
                code += `  public ${method}(): void {\n`;
                code += `    // Implementation\n`;
                code += `  }\n\n`;
            });
            code += `}\n`;
        }
        return code;
    }
    /**
     * Generate Python code
     */
    generatePythonCode(requirements, style) {
        const { className, methods, properties, description } = requirements;
        let code = `"""\n${description}\n"""\n\n`;
        code += `class ${className}:\n`;
        code += `    """${className} implementation"""\n\n`;
        // Constructor
        code += `    def __init__(self):\n`;
        code += `        """Initialize ${className}"""\n`;
        properties.forEach((prop) => {
            code += `        self.${prop} = None\n`;
        });
        code += '\n';
        // Methods
        methods.forEach((method) => {
            code += `    def ${method}(self):\n`;
            code += `        """${method} implementation"""\n`;
            code += `        pass\n\n`;
        });
        return code;
    }
    /**
     * Generate Java code
     */
    generateJavaCode(requirements, style) {
        const { className, methods, properties, description } = requirements;
        let code = `/**\n * ${description}\n */\n`;
        code += `public class ${className} {\n`;
        // Properties
        properties.forEach((prop) => {
            code += `    private Object ${prop};\n`;
        });
        code += '\n';
        // Constructor
        code += `    public ${className}() {\n`;
        code += `        // Initialize properties\n`;
        code += `    }\n\n`;
        // Methods
        methods.forEach((method) => {
            code += `    public void ${method}() {\n`;
            code += `        // Implementation\n`;
            code += `    }\n\n`;
        });
        code += `}\n`;
        return code;
    }
    /**
     * Fill template with values
     */
    fillTemplate(template, request) {
        // Simple template filling - in reality would be more sophisticated
        return template
            .replace(/\{\{description\}\}/g, request.specification)
            .replace(/\{\{module\}\}/g, '@forge/generated')
            .replace(/\{\{version\}\}/g, '1.0.0')
            .replace(/\{\{className\}\}/g, 'GeneratedClass');
    }
    /**
     * Generate tests for code
     */
    async generateTests(code, language) {
        // Simplified test generation
        switch (language.toLowerCase()) {
            case 'typescript':
            case 'javascript':
                return this.generateJestTests(code);
            case 'python':
                return this.generatePytestTests(code);
            default:
                return `// Tests for ${language} code`;
        }
    }
    /**
     * Generate Jest tests
     */
    generateJestTests(code) {
        return `
describe('Generated Code Tests', () => {
  it('should initialize correctly', () => {
    // Test implementation
    expect(true).toBe(true);
  });

  it('should execute successfully', () => {
    // Test implementation
    expect(true).toBe(true);
  });
});
    `.trim();
    }
    /**
     * Generate Pytest tests
     */
    generatePytestTests(code) {
        return `
import pytest

class TestGeneratedCode:
    def test_initialization(self):
        """Test initialization"""
        assert True
    
    def test_execution(self):
        """Test execution"""
        assert True
    `.trim();
    }
    /**
     * Generate documentation
     */
    async generateDocumentation(code, language) {
        return `
# Generated Code Documentation

## Overview
This code was automatically generated based on the provided specification.

## Language
${language}

## Usage
\`\`\`${language}
// Example usage
\`\`\`

## API Reference
Generated API documentation would go here.
    `.trim();
    }
    /**
     * Calculate code metrics
     */
    calculateCodeMetrics(code) {
        const lines = code.split('\n');
        const linesOfCode = lines.filter(line => line.trim().length > 0).length;
        // Simplified complexity calculation
        const complexity = this.calculateCyclomaticComplexity(code);
        // Estimate tokens (simplified)
        const tokensUsed = Math.ceil(code.length / 4);
        return {
            linesOfCode,
            complexity,
            tokensUsed,
        };
    }
    /**
     * Calculate cyclomatic complexity
     */
    calculateCyclomaticComplexity(code) {
        // Simplified complexity calculation
        const conditionals = (code.match(/if|else|switch|case|for|while|catch/g) || []).length;
        return conditionals + 1;
    }
    /**
     * Refactor code
     */
    async refactorCode(request) {
        // Simplified refactoring implementation
        const code = request.code || '';
        // Apply refactoring patterns
        const refactoredCode = this.applyRefactoringPatterns(code, request.language);
        return {
            code: refactoredCode,
            language: request.language,
            metadata: this.calculateCodeMetrics(refactoredCode),
        };
    }
    /**
     * Apply refactoring patterns
     */
    applyRefactoringPatterns(code, language) {
        // Simplified refactoring - in reality would be more sophisticated
        return code
            .replace(/var /g, 'const ') // Use const instead of var
            .replace(/function\s+(\w+)/g, 'const $1 = function'); // Convert to arrow functions
    }
    /**
     * Review code
     */
    async reviewCode(request) {
        const code = request.code || '';
        // Perform code review
        const reviewComments = this.performCodeReview(code, request.language);
        return {
            code: code,
            language: request.language,
            documentation: reviewComments,
            metadata: this.calculateCodeMetrics(code),
        };
    }
    /**
     * Perform code review
     */
    performCodeReview(code, language) {
        const issues = [];
        // Check for common issues
        if (code.includes('var ')) {
            issues.push('- Consider using const or let instead of var');
        }
        if (!code.includes('/**')) {
            issues.push('- Add JSDoc comments for better documentation');
        }
        if (code.length > 500 && !code.includes('function') && !code.includes('class')) {
            issues.push('- Consider breaking down into smaller functions');
        }
        return `
# Code Review

## Issues Found
${issues.length > 0 ? issues.join('\n') : 'No major issues found'}

## Recommendations
- Ensure proper error handling
- Add unit tests
- Consider edge cases
    `.trim();
    }
    /**
     * Validate syntax
     */
    validateSyntax(code, language) {
        // Simplified syntax validation
        // In reality, would use proper parsers
        if (language.toLowerCase() === 'javascript' || language.toLowerCase() === 'typescript') {
            // Check for basic syntax errors
            const openBraces = (code.match(/\{/g) || []).length;
            const closeBraces = (code.match(/\}/g) || []).length;
            if (openBraces !== closeBraces) {
                throw new Error('Mismatched braces');
            }
        }
    }
    /**
     * Check if task requires incremental generation
     */
    requiresIncrementalGeneration(task) {
        const request = task.payload;
        const estimatedSize = this.estimateGeneratedCodeSize(request);
        return estimatedSize > this.maxContextSize;
    }
    /**
     * Estimate generated code size
     */
    estimateGeneratedCodeSize(request) {
        // Simplified estimation
        const specLength = (request.specification || '').length;
        return specLength * 10; // Assume 10x expansion
    }
    /**
     * Split task into chunks for incremental generation
     */
    splitIntoChunks(task) {
        // Simplified chunking - in reality would be more sophisticated
        const chunks = [];
        // Create chunks based on context window size
        // This is a placeholder implementation
        chunks.push({
            ...task,
            id: `${task.id}-chunk-1`,
            metadata: { ...task.metadata, chunk: 1, totalChunks: 1 },
        });
        return chunks;
    }
    /**
     * Manage context window
     */
    manageContextWindow(size) {
        if (this.currentContextSize > size) {
            // Evict old context to make room
            this.evictOldContext(this.currentContextSize - size);
        }
        this.currentContextSize = size;
    }
    /**
     * Evict old context
     */
    evictOldContext(bytesToEvict) {
        // Remove oldest context entries
        const entries = Array.from(this.contextManager.entries());
        let evicted = 0;
        for (const [key, value] of entries) {
            if (evicted >= bytesToEvict)
                break;
            const size = JSON.stringify(value).length;
            this.contextManager.delete(key);
            evicted += size;
        }
    }
}
exports.DeveloperAgent = DeveloperAgent;
//# sourceMappingURL=developer-agent.js.map