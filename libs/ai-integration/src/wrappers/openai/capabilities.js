"use strict";
/**
 * @fileoverview OpenAI-specific implementations of AI capabilities
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.OpenAISpecializedCapabilities = exports.OpenAIReasoningCapabilities = exports.OpenAIAdvancedCapabilities = void 0;
class OpenAIAdvancedCapabilities {
    client;
    constructor(client) {
        this.client = client;
    }
    async decomposeTask(task, options) {
        const response = await this.client.chat.completions.create({
            model: options?.model || 'gpt-4-turbo',
            max_tokens: options?.maxTokens || 2000,
            temperature: options?.temperature || 0.7,
            messages: [{
                    role: 'user',
                    content: `Decompose this task into subtasks with dependencies: ${task}

Output format:
{
  "tasks": [
    {
      "id": "string",
      "description": "string",
      "dependencies": ["string"],
      "priority": number,
      "estimatedEffort": number
    }
  ],
  "suggestedOrder": ["string"],
  "rationale": "string"
}`,
                }],
        });
        return JSON.parse(response.choices[0].message.content);
    }
    async generateCode(spec, language, options) {
        const response = await this.client.chat.completions.create({
            model: options?.model || 'gpt-4-turbo',
            max_tokens: options?.maxTokens || 4000,
            temperature: options?.temperature || 0.7,
            messages: [{
                    role: 'user',
                    content: `Generate ${language} code for this specification: ${spec}

Requirements:
- Language: ${language}
${options?.style ? `- Style: ${options.style}` : ''}
${options?.architecture ? `- Architecture: ${options.architecture}` : ''}
${options?.includeTests ? '- Include unit tests' : ''}
${options?.includeDocs ? '- Include documentation' : ''}

Output format:
{
  "code": "string",
  "explanation": "string",
  "tests": "string (if requested)",
  "documentation": "string (if requested)",
  "dependencies": {"name": "version"},
  "buildSteps": ["string"]
}`,
                }],
        });
        return JSON.parse(response.choices[0].message.content);
    }
    async refactorCode(code, goals, options) {
        const response = await this.client.chat.completions.create({
            model: options?.model || 'gpt-4-turbo',
            max_tokens: options?.maxTokens || 4000,
            temperature: options?.temperature || 0.7,
            messages: [{
                    role: 'user',
                    content: `Refactor this code to achieve these goals: ${goals.join(', ')}

Code:
\`\`\`
${code}
\`\`\`

Output format:
{
  "refactoredCode": "string",
  "changes": [
    {
      "type": "string",
      "description": "string",
      "lineNumbers": [number]
    }
  ],
  "rationale": "string",
  "testUpdates": "string"
}`,
                }],
        });
        return JSON.parse(response.choices[0].message.content);
    }
    async designArchitecture(requirements, options) {
        const response = await this.client.chat.completions.create({
            model: options?.model || 'gpt-4-turbo',
            max_tokens: options?.maxTokens || 4000,
            temperature: options?.temperature || 0.7,
            messages: [{
                    role: 'user',
                    content: `Design a solution architecture for these requirements: ${requirements}

Style: ${options?.style || 'microservices'}
Scale: ${options?.scale || 'startup'}
${options?.includeDeployment ? 'Include deployment model' : ''}

Output format:
{
  "components": [
    {
      "name": "string",
      "purpose": "string",
      "dependencies": ["string"],
      "interfaces": ["string"],
      "implementation": "string"
    }
  ],
  "dataFlow": [
    {
      "from": "string",
      "to": "string",
      "dataType": "string",
      "protocol": "string"
    }
  ],
  "deploymentModel": {
    "services": {"name": {"scale": number, "resources": {}}},
    "infrastructure": {}
  }
}`,
                }],
        });
        return JSON.parse(response.choices[0].message.content);
    }
}
exports.OpenAIAdvancedCapabilities = OpenAIAdvancedCapabilities;
class OpenAIReasoningCapabilities {
    client;
    constructor(client) {
        this.client = client;
    }
    async generateReasoningChain(prompt, options) {
        const response = await this.client.chat.completions.create({
            model: options?.model || 'gpt-4-turbo',
            max_tokens: options?.maxTokens || 4000,
            temperature: options?.temperature || 0.7,
            messages: [{
                    role: 'user',
                    content: `Generate a chain of thought reasoning process for this question: ${prompt.initialQuestion}

${prompt.context ? `Context: ${prompt.context}` : ''}
${prompt.constraints ? `Constraints: ${prompt.constraints.join(', ')}` : ''}
${prompt.requiredSteps ? `Required steps: ${prompt.requiredSteps.join(', ')}` : ''}
${prompt.validationCriteria ? `Validation criteria: ${prompt.validationCriteria.join(', ')}` : ''}

Output format:
{
  "steps": [
    {
      "type": "string",
      "content": "string",
      "confidence": number,
      "sources": ["string"],
      "nextSteps": ["string"]
    }
  ],
  "finalConclusion": "string",
  "confidence": number,
  "alternatives": [
    {
      "conclusion": "string",
      "probability": number,
      "rationale": "string"
    }
  ],
  "metadata": {
    "startTime": number,
    "endTime": number,
    "modelUsed": "string",
    "tokensUsed": number
  }
}`,
                }],
        });
        return JSON.parse(response.choices[0].message.content);
    }
    async validateReasoning(chain, criteria) {
        const response = await this.client.chat.completions.create({
            model: 'gpt-4-turbo',
            max_tokens: 2000,
            temperature: 0.7,
            messages: [{
                    role: 'user',
                    content: `Validate this reasoning chain against these criteria: ${criteria.join(', ')}

Reasoning chain:
${JSON.stringify(chain, null, 2)}

Output format:
{
  "valid": boolean,
  "issues": ["string"],
  "suggestions": ["string"]
}`,
                }],
        });
        return JSON.parse(response.choices[0].message.content);
    }
    async extendReasoningChain(chain, newContext, options) {
        const response = await this.client.chat.completions.create({
            model: options?.model || 'gpt-4-turbo',
            max_tokens: 4000,
            temperature: options?.temperature || 0.7,
            messages: [{
                    role: 'user',
                    content: `Extend this reasoning chain with new context: ${newContext}

Current chain:
${JSON.stringify(chain, null, 2)}

Output format: Same as input ReasoningChain`,
                }],
        });
        return JSON.parse(response.choices[0].message.content);
    }
    async compareReasoningChains(chains, criteria) {
        const response = await this.client.chat.completions.create({
            model: 'gpt-4-turbo',
            max_tokens: 4000,
            temperature: 0.7,
            messages: [{
                    role: 'user',
                    content: `Compare these reasoning chains${criteria ? ` using criteria: ${criteria.join(', ')}` : ''}

Chains:
${JSON.stringify(chains, null, 2)}

Output format:
{
  "bestChain": ReasoningChain,
  "comparison": [
    {
      "chainId": "string",
      "strengths": ["string"],
      "weaknesses": ["string"],
      "score": number
    }
  ]
}`,
                }],
        });
        return JSON.parse(response.choices[0].message.content);
    }
}
exports.OpenAIReasoningCapabilities = OpenAIReasoningCapabilities;
class OpenAISpecializedCapabilities {
    client;
    constructor(client) {
        this.client = client;
    }
    async reviewCode(code, options) {
        const response = await this.client.chat.completions.create({
            model: 'gpt-4-turbo',
            max_tokens: 4000,
            temperature: 0.7,
            messages: [{
                    role: 'user',
                    content: `Review this code${options?.focusAreas ? ` focusing on: ${options.focusAreas.join(', ')}` : ''}
${options?.minSeverity ? `\nMinimum severity: ${options.minSeverity}` : ''}
${options?.includeStyleIssues ? '\nInclude style issues' : ''}

Code:
\`\`\`
${code}
\`\`\`

Output format:
{
  "issues": [
    {
      "type": "string",
      "severity": "string",
      "description": "string",
      "lineNumbers": [number],
      "suggestedFix": "string",
      "impact": "string"
    }
  ],
  "suggestions": [
    {
      "category": "string",
      "description": "string",
      "benefit": "string",
      "effort": "string"
    }
  ],
  "summary": {
    "codeQuality": number,
    "mainRisks": ["string"],
    "positiveAspects": ["string"]
  }
}`,
                }],
        });
        return JSON.parse(response.choices[0].message.content);
    }
    async generateTests(code, options) {
        const response = await this.client.chat.completions.create({
            model: 'gpt-4-turbo',
            max_tokens: 4000,
            temperature: 0.7,
            messages: [{
                    role: 'user',
                    content: `Generate tests for this code:
${options?.framework ? `\nFramework: ${options.framework}` : ''}
${options?.coverageTarget ? `\nCoverage target: ${options.coverageTarget}%` : ''}
${options?.includePerformanceTests ? '\nInclude performance tests' : ''}
${options?.mockStrategy ? `\nMock strategy: ${options.mockStrategy}` : ''}

Code:
\`\`\`
${code}
\`\`\`

Output format:
{
  "testSuite": "string",
  "coverage": {
    "statements": number,
    "branches": number,
    "functions": number,
    "lines": number
  },
  "testCases": [
    {
      "description": "string",
      "type": "string",
      "inputs": any,
      "expectedOutput": any,
      "setup": "string",
      "cleanup": "string"
    }
  ],
  "mocks": [
    {
      "target": "string",
      "implementation": "string",
      "purpose": "string"
    }
  ]
}`,
                }],
        });
        return JSON.parse(response.choices[0].message.content);
    }
    async generateDocumentation(code, options) {
        const response = await this.client.chat.completions.create({
            model: 'gpt-4-turbo',
            max_tokens: 4000,
            temperature: 0.7,
            messages: [{
                    role: 'user',
                    content: `Generate documentation for this code:
${options?.format ? `\nFormat: ${options.format}` : ''}
${options?.includeExamples ? '\nInclude examples' : ''}
${options?.includeArchitecture ? '\nInclude architecture' : ''}
${options?.apiStyle ? `\nAPI style: ${options.apiStyle}` : ''}

Code:
\`\`\`
${code}
\`\`\`

Output format:
{
  "overview": "string",
  "apis": [
    {
      "name": "string",
      "description": "string",
      "parameters": [
        {
          "name": "string",
          "type": "string",
          "description": "string",
          "required": boolean,
          "defaultValue": "string"
        }
      ],
      "returns": {
        "type": "string",
        "description": "string"
      },
      "examples": [
        {
          "description": "string",
          "code": "string",
          "output": "string"
        }
      ]
    }
  ],
  "architecture": {
    "components": ["string"],
    "dependencies": {"name": ["string"]},
    "dataFlow": "string"
  },
  "setup": {
    "requirements": ["string"],
    "steps": ["string"],
    "configuration": {}
  }
}`,
                }],
        });
        return JSON.parse(response.choices[0].message.content);
    }
    async analyzeBug(code, errorMessage, stackTrace, options) {
        const response = await this.client.chat.completions.create({
            model: 'gpt-4-turbo',
            max_tokens: 4000,
            temperature: 0.7,
            messages: [{
                    role: 'user',
                    content: `Analyze this bug:

Code:
\`\`\`
${code}
\`\`\`

Error: ${errorMessage}
${stackTrace ? `\nStack trace:\n${stackTrace}` : ''}
${options?.maxAnalysisTime ? `\nMax analysis time: ${options.maxAnalysisTime}ms` : ''}
${options?.includePreventionAdvice ? '\nInclude prevention advice' : ''}
${options?.requireTestCases ? '\nInclude test cases' : ''}

Output format:
{
  "rootCause": {
    "description": "string",
    "evidence": ["string"],
    "impactedComponents": ["string"]
  },
  "fix": {
    "description": "string",
    "changes": [
      {
        "file": "string",
        "lineNumbers": [number],
        "before": "string",
        "after": "string"
      }
    ],
    "sideEffects": ["string"],
    "testCases": ["string"]
  },
  "prevention": {
    "lessons": ["string"],
    "recommendations": ["string"],
    "monitoring": ["string"]
  }
}`,
                }],
        });
        return JSON.parse(response.choices[0].message.content);
    }
}
exports.OpenAISpecializedCapabilities = OpenAISpecializedCapabilities;
//# sourceMappingURL=capabilities.js.map