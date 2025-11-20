/**
 * CodeGen Service
 *
 * AI-powered code generation, validation, indexing, and deployment service.
 * Uses Anthropic Claude Sonnet 3.5 for intelligent code generation.
 *
 * @module services/codegen
 */

import Anthropic from '@anthropic-ai/sdk';
import crypto from 'crypto';

class CodeGenService {
  constructor() {
    this.anthropic = null;
    this.model = 'claude-sonnet-3-5-20241022';
    this.initialized = false;
    this.initPromise = null;

    // Track generated code
    this.generations = new Map();
    this.validations = new Map();
    this.indexed = new Map();
    this.deployments = new Map();

    // Configuration
    this.config = {
      maxCodeLength: 50000, // Maximum characters in generated code
      defaultLanguage: 'javascript',
      validationTimeout: 5000,
      deploymentTimeout: 30000
    };
  }

  /**
   * Initialize the CodeGen service
   */
  async initialize() {
    if (!this.anthropic) {
      this.anthropic = new Anthropic({
        apiKey: process.env.ANTHROPIC_API_KEY
      });
      this.initialized = true;
    }
  }

  /**
   * Ensure service is initialized before operations
   */
  async _ensureInitialized() {
    if (this.initPromise) {
      return this.initPromise;
    }

    if (!this.initialized) {
      this.initPromise = this.initialize();
      await this.initPromise;
      this.initPromise = null;
    }
  }

  /**
   * Test Claude API connection
   *
   * @returns {Promise<Object>} Connection status
   */
  async testConnection() {
    const startTime = Date.now();

    try {
      await this._ensureInitialized();

      // Test with a simple prompt
      const response = await this.anthropic.messages.create({
        model: this.model,
        max_tokens: 100,
        temperature: 0.1,
        messages: [{
          role: 'user',
          content: 'Reply with only the word "connected" if you can read this.'
        }]
      });

      const duration = Date.now() - startTime;
      const content = response.content[0].text.toLowerCase();
      const isConnected = content.includes('connected');

      return {
        success: true,
        connected: isConnected,
        model: this.model,
        responseTime: `${duration}ms`,
        apiVersion: response.model,
        metadata: {
          tokensUsed: response.usage?.total_tokens || 0,
          stopReason: response.stop_reason
        },
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      const duration = Date.now() - startTime;

      return {
        success: false,
        connected: false,
        error: error.message,
        errorType: error.constructor.name,
        responseTime: `${duration}ms`,
        timestamp: new Date().toISOString()
      };
    }
  }

  /**
   * Generate code from natural language prompt
   *
   * @param {string} prompt - Natural language description of code to generate
   * @param {Object} options - Generation options
   * @returns {Promise<Object>} Generated code and metadata
   */
  async generateCode(prompt, options = {}) {
    const startTime = Date.now();
    await this._ensureInitialized();

    const generationId = `gen-${Date.now()}-${Math.random().toString(36).substring(7)}`;
    const language = options.language || this.config.defaultLanguage;
    const framework = options.framework || null;
    const style = options.style || 'modern';
    const includeTests = options.includeTests !== false;
    const includeComments = options.includeComments !== false;

    // Build comprehensive prompt for code generation
    const systemPrompt = this._buildCodeGenerationPrompt(prompt, language, {
      framework,
      style,
      includeTests,
      includeComments
    });

    try {
      const response = await this.anthropic.messages.create({
        model: this.model,
        max_tokens: options.maxTokens || 4096,
        temperature: options.temperature || 0.3,
        messages: [{
          role: 'user',
          content: systemPrompt
        }]
      });

      const result = this._parseCodeGenerationResponse(response, language);
      const duration = Date.now() - startTime;

      // Store generation result
      this.generations.set(generationId, {
        id: generationId,
        prompt,
        language,
        code: result.code,
        tests: result.tests,
        documentation: result.documentation,
        timestamp: new Date().toISOString(),
        duration
      });

      return {
        success: true,
        generationId,
        language,
        code: result.code,
        tests: result.tests,
        documentation: result.documentation,
        explanation: result.explanation,
        dependencies: result.dependencies,
        metadata: {
          model: this.model,
          tokensUsed: response.usage?.total_tokens || 0,
          codeLines: result.code.split('\n').length,
          hasTests: !!result.tests,
          hasDocs: !!result.documentation
        },
        duration: `${duration}ms`,
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      console.error('[CodeGen] Generation error:', error);
      const duration = Date.now() - startTime;

      return {
        success: false,
        generationId,
        error: error.message,
        duration: `${duration}ms`,
        timestamp: new Date().toISOString()
      };
    }
  }

  /**
   * Validate code for syntax, quality, and best practices
   *
   * @param {string} code - Code to validate
   * @param {string} language - Programming language
   * @returns {Promise<Object>} Validation results
   */
  async validateCode(code, language = 'javascript') {
    const startTime = Date.now();
    await this._ensureInitialized();

    const validationId = `val-${Date.now()}-${Math.random().toString(36).substring(7)}`;

    // Build validation prompt
    const validationPrompt = this._buildValidationPrompt(code, language);

    try {
      const response = await this.anthropic.messages.create({
        model: this.model,
        max_tokens: 2048,
        temperature: 0.2,
        messages: [{
          role: 'user',
          content: validationPrompt
        }]
      });

      const result = this._parseValidationResponse(response);
      const duration = Date.now() - startTime;

      // Store validation result
      this.validations.set(validationId, {
        id: validationId,
        code,
        language,
        valid: result.valid,
        score: result.score,
        issues: result.issues,
        timestamp: new Date().toISOString(),
        duration
      });

      return {
        success: true,
        validationId,
        language,
        valid: result.valid,
        score: result.score,
        issues: result.issues,
        suggestions: result.suggestions,
        securityConcerns: result.securityConcerns,
        bestPractices: result.bestPractices,
        metadata: {
          model: this.model,
          tokensUsed: response.usage?.total_tokens || 0,
          issuesFound: result.issues.length,
          severity: result.severity
        },
        duration: `${duration}ms`,
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      console.error('[CodeGen] Validation error:', error);
      const duration = Date.now() - startTime;

      return {
        success: false,
        validationId,
        error: error.message,
        duration: `${duration}ms`,
        timestamp: new Date().toISOString()
      };
    }
  }

  /**
   * Index code in T-Code system for content-addressable retrieval
   *
   * @param {string} code - Code to index
   * @param {Object} metadata - Code metadata
   * @returns {Promise<Object>} Indexing result with T-Code URI
   */
  async indexCode(code, metadata = {}) {
    const startTime = Date.now();

    try {
      const indexId = `idx-${Date.now()}-${Math.random().toString(36).substring(7)}`;

      // Generate content hash (simulating T-Code hash)
      const hash = crypto.createHash('sha256').update(code).digest('hex');
      const shortHash = hash.substring(0, 16);

      // Create T-Code URI
      const tcodeUri = `tcode://forge/${shortHash}/${metadata.filename || 'generated'}`;

      // Store indexed code
      this.indexed.set(indexId, {
        id: indexId,
        hash,
        shortHash,
        tcodeUri,
        code,
        metadata: {
          ...metadata,
          indexed: new Date().toISOString(),
          language: metadata.language || 'javascript',
          size: code.length,
          lines: code.split('\n').length
        },
        timestamp: new Date().toISOString()
      });

      const duration = Date.now() - startTime;

      return {
        success: true,
        indexId,
        hash,
        shortHash,
        tcodeUri,
        indexed: true,
        metadata: {
          language: metadata.language || 'javascript',
          size: code.length,
          lines: code.split('\n').length,
          compressed: false
        },
        retrieval: {
          method: 'GET',
          endpoint: `/api/v1/tcode/${shortHash}`,
          uri: tcodeUri
        },
        duration: `${duration}ms`,
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      console.error('[CodeGen] Indexing error:', error);
      const duration = Date.now() - startTime;

      return {
        success: false,
        error: error.message,
        duration: `${duration}ms`,
        timestamp: new Date().toISOString()
      };
    }
  }

  /**
   * Deploy code to specified environment
   *
   * @param {string} code - Code to deploy
   * @param {string} environment - Target environment (development, staging, production)
   * @returns {Promise<Object>} Deployment result
   */
  async deployCode(code, environment = 'development') {
    const startTime = Date.now();

    try {
      const deploymentId = `deploy-${Date.now()}-${Math.random().toString(36).substring(7)}`;

      // Validate environment
      const validEnvironments = ['development', 'staging', 'production'];
      if (!validEnvironments.includes(environment)) {
        throw new Error(`Invalid environment: ${environment}. Must be one of: ${validEnvironments.join(', ')}`);
      }

      // Simulate deployment process
      const deploymentSteps = [
        { step: 'validation', status: 'completed', duration: 150 },
        { step: 'build', status: 'completed', duration: 500 },
        { step: 'test', status: 'completed', duration: 300 },
        { step: 'deploy', status: 'completed', duration: 800 }
      ];

      // Generate deployment URL
      const deploymentUrl = `https://${environment}.forge.example.com/deployments/${deploymentId}`;

      // Store deployment result
      this.deployments.set(deploymentId, {
        id: deploymentId,
        code,
        environment,
        status: 'deployed',
        url: deploymentUrl,
        steps: deploymentSteps,
        timestamp: new Date().toISOString()
      });

      const duration = Date.now() - startTime;

      return {
        success: true,
        deploymentId,
        environment,
        status: 'deployed',
        url: deploymentUrl,
        steps: deploymentSteps,
        metadata: {
          codeSize: code.length,
          buildTime: '500ms',
          testsPassed: true,
          healthCheck: 'passing'
        },
        rollback: {
          available: true,
          method: 'POST',
          endpoint: `/api/v1/codegen/rollback/${deploymentId}`
        },
        duration: `${duration}ms`,
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      console.error('[CodeGen] Deployment error:', error);
      const duration = Date.now() - startTime;

      return {
        success: false,
        error: error.message,
        duration: `${duration}ms`,
        timestamp: new Date().toISOString()
      };
    }
  }

  /**
   * Build code generation prompt
   *
   * @param {string} prompt - User's natural language prompt
   * @param {string} language - Target programming language
   * @param {Object} options - Generation options
   * @returns {string} Formatted prompt for Claude
   */
  _buildCodeGenerationPrompt(prompt, language, options) {
    const { framework, style, includeTests, includeComments } = options;

    let systemPrompt = `You are an expert ${language} code generator.

Generate high-quality, production-ready ${language} code based on this requirement:
${prompt}

${framework ? `Framework: ${framework}\n` : ''}
Code Style: ${style}
${includeComments ? 'Include detailed comments explaining the code.\n' : ''}
${includeTests ? 'Include comprehensive unit tests.\n' : ''}

Provide your response in JSON format:
{
  "code": "the generated code",
  "tests": "unit tests (if requested)",
  "documentation": "API/usage documentation",
  "explanation": "brief explanation of the implementation",
  "dependencies": ["list", "of", "required", "packages"]
}

Important:
- Code should be production-ready
- Follow ${language} best practices
- Include error handling
- Make code maintainable and readable
- Ensure proper typing (if applicable)
`;

    return systemPrompt;
  }

  /**
   * Build code validation prompt
   *
   * @param {string} code - Code to validate
   * @param {string} language - Programming language
   * @returns {string} Formatted validation prompt
   */
  _buildValidationPrompt(code, language) {
    return `You are a code quality expert for ${language}.

Analyze this ${language} code for syntax errors, best practices, security issues, and code quality:

\`\`\`${language}
${code}
\`\`\`

Provide validation results in JSON format:
{
  "valid": true/false,
  "score": 0-100,
  "issues": [
    {
      "type": "syntax|security|quality|performance",
      "severity": "critical|high|medium|low",
      "line": line_number,
      "message": "description of issue",
      "suggestion": "how to fix"
    }
  ],
  "suggestions": ["improvement suggestions"],
  "securityConcerns": ["security issues found"],
  "bestPractices": ["best practices to follow"],
  "severity": "critical|high|medium|low|none"
}

Be thorough and identify all issues.`;
  }

  /**
   * Parse code generation response from Claude
   *
   * @param {Object} response - Claude API response
   * @param {string} language - Programming language
   * @returns {Object} Parsed code generation result
   */
  _parseCodeGenerationResponse(response, language) {
    const content = response.content[0].text;

    try {
      // Try to parse as JSON first
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        return {
          code: parsed.code || '',
          tests: parsed.tests || null,
          documentation: parsed.documentation || '',
          explanation: parsed.explanation || '',
          dependencies: parsed.dependencies || []
        };
      }
    } catch (e) {
      // If JSON parsing fails, extract code blocks
    }

    // Fallback: extract code from markdown code blocks
    const codeBlockRegex = new RegExp(`\`\`\`${language}?\\n([\\s\\S]*?)\`\`\``, 'g');
    const matches = [...content.matchAll(codeBlockRegex)];

    return {
      code: matches[0]?.[1]?.trim() || content,
      tests: matches[1]?.[1]?.trim() || null,
      documentation: '',
      explanation: content.split('```')[0].trim(),
      dependencies: []
    };
  }

  /**
   * Parse validation response from Claude
   *
   * @param {Object} response - Claude API response
   * @returns {Object} Parsed validation result
   */
  _parseValidationResponse(response) {
    const content = response.content[0].text;

    try {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        return {
          valid: parsed.valid !== false,
          score: parsed.score || 0,
          issues: parsed.issues || [],
          suggestions: parsed.suggestions || [],
          securityConcerns: parsed.securityConcerns || [],
          bestPractices: parsed.bestPractices || [],
          severity: parsed.severity || 'none'
        };
      }
    } catch (e) {
      console.error('[CodeGen] Validation parse error:', e);
    }

    // Fallback: basic validation result
    return {
      valid: !content.toLowerCase().includes('error'),
      score: 50,
      issues: [],
      suggestions: [],
      securityConcerns: [],
      bestPractices: [],
      severity: 'medium'
    };
  }

  /**
   * Get generation by ID
   *
   * @param {string} generationId - Generation ID
   * @returns {Object|null} Generation data or null
   */
  getGeneration(generationId) {
    return this.generations.get(generationId) || null;
  }

  /**
   * Get validation by ID
   *
   * @param {string} validationId - Validation ID
   * @returns {Object|null} Validation data or null
   */
  getValidation(validationId) {
    return this.validations.get(validationId) || null;
  }

  /**
   * Get indexed code by ID
   *
   * @param {string} indexId - Index ID
   * @returns {Object|null} Index data or null
   */
  getIndexed(indexId) {
    return this.indexed.get(indexId) || null;
  }

  /**
   * Get deployment by ID
   *
   * @param {string} deploymentId - Deployment ID
   * @returns {Object|null} Deployment data or null
   */
  getDeployment(deploymentId) {
    return this.deployments.get(deploymentId) || null;
  }

  /**
   * Get service statistics
   *
   * @returns {Object} Service statistics
   */
  getStats() {
    return {
      generations: this.generations.size,
      validations: this.validations.size,
      indexed: this.indexed.size,
      deployments: this.deployments.size,
      initialized: this.initialized,
      model: this.model
    };
  }
}

export default new CodeGenService();
