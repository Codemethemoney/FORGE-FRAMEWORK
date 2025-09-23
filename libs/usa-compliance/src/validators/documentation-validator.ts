/**
 * Documentation Validator
 * Validates documentation coverage and quality
 */

import * as path from 'path';
import * as fs from 'fs/promises';
import { glob } from 'glob';
import {
  DocumentationConfig,
  CategoryDetails,
  FileCompliance,
  ComplianceIssue,
  DocumentationValidation,
  MissingDocumentation,
  InvalidDocumentation,
  FileDocumentation,
  DocumentationIssue
} from '../types';

interface JSDocComment {
  type: 'function' | 'class' | 'method' | 'property';
  name: string;
  line: number;
  hasDescription: boolean;
  hasParams: boolean;
  hasReturn: boolean;
  params: string[];
}

export class DocumentationValidator {
  /**
   * Validate documentation compliance
   */
  async validate(
    projectPath: string,
    config: DocumentationConfig
  ): Promise<{
    passed: boolean;
    score: number;
    details: CategoryDetails;
  }> {
    if (!config.enabled) {
      return {
        passed: true,
        score: 100,
        details: {
          totalChecks: 0,
          passedChecks: 0,
          failedChecks: 0,
          skippedChecks: 0
        }
      };
    }

    try {
      const issues: ComplianceIssue[] = [];
      
      // Check required documentation files
      const fileChecks = await this.checkRequiredFiles(projectPath, config);
      issues.push(...fileChecks);

      // Check JSDoc coverage if enabled
      let docValidation: DocumentationValidation | null = null;
      if (config.requireJsdoc) {
        docValidation = await this.checkJSDocCoverage(projectPath, config);
      }

      // Process documentation validation results
      const fileCompliance: FileCompliance[] = [];
      
      if (docValidation) {
        // Add missing documentation issues
        for (const missing of docValidation.missingDocs) {
          fileCompliance.push({
            path: missing.file,
            passed: false,
            issues: [{
              type: 'error',
              rule: 'missing-jsdoc',
              message: `Missing documentation for ${missing.type} "${missing.name}"`,
              line: missing.line,
              fixable: false
            }]
          });
        }

        // Add invalid documentation issues
        for (const invalid of docValidation.invalidDocs) {
          const file = fileCompliance.find(f => f.path === invalid.file);
          const issue: ComplianceIssue = {
            type: 'warning',
            rule: invalid.rule || 'invalid-jsdoc',
            message: invalid.message,
            line: invalid.line,
            fixable: false
          };

          if (file) {
            file.issues.push(issue);
          } else {
            fileCompliance.push({
              path: invalid.file,
              passed: false,
              issues: [issue]
            });
          }
        }
      }

      // Add file-level issues
      if (issues.length > 0) {
        fileCompliance.push({
          path: 'project',
          passed: issues.filter(i => i.type === 'error').length === 0,
          issues
        });
      }

      // Calculate metrics
      const coverage = docValidation?.coverage || 100;
      const passed = issues.filter(i => i.type === 'error').length === 0 &&
                    (!config.minCommentCoverage || coverage >= config.minCommentCoverage);

      // Calculate score
      let score = coverage;
      if (issues.filter(i => i.type === 'error').length > 0) {
        score = Math.max(0, score - 20); // Deduct for missing required files
      }

      return {
        passed,
        score: Math.round(score),
        details: {
          totalChecks: fileCompliance.length || 1,
          passedChecks: fileCompliance.filter(f => f.passed).length,
          failedChecks: fileCompliance.filter(f => !f.passed).length,
          skippedChecks: 0,
          metrics: {
            coverage,
            missingDocs: docValidation?.missingDocs.length || 0,
            invalidDocs: docValidation?.invalidDocs.length || 0
          },
          files: fileCompliance
        }
      };
    } catch (error) {
      console.error('Documentation validation failed:', error);
      return {
        passed: false,
        score: 0,
        details: {
          totalChecks: 0,
          passedChecks: 0,
          failedChecks: 0,
          skippedChecks: 0,
          metrics: { error: error.message }
        }
      };
    }
  }

  /**
   * Check for required documentation files
   */
  private async checkRequiredFiles(
    projectPath: string,
    config: DocumentationConfig
  ): Promise<ComplianceIssue[]> {
    const issues: ComplianceIssue[] = [];
    
    const requiredFiles = [
      { enabled: config.requireReadme, file: 'README.md', name: 'README' },
      { enabled: config.requireChangelog, file: 'CHANGELOG.md', name: 'Changelog' },
      { enabled: config.requireContributing, file: 'CONTRIBUTING.md', name: 'Contributing guide' },
      { enabled: config.requireLicense, file: 'LICENSE', name: 'License file' }
    ];

    for (const req of requiredFiles) {
      if (!req.enabled) continue;

      const exists = await this.fileExists(projectPath, req.file);
      if (!exists) {
        issues.push({
          type: 'error',
          rule: `missing-${req.file.toLowerCase().replace('.md', '')}`,
          message: `${req.name} is missing`,
          fixable: true,
          suggestion: `Create ${req.file} in project root`
        });
      } else {
        // Check if file has meaningful content
        const content = await this.checkFileContent(projectPath, req.file);
        if (!content.hasMeaningfulContent) {
          issues.push({
            type: 'warning',
            rule: `empty-${req.file.toLowerCase().replace('.md', '')}`,
            message: `${req.name} appears to be empty or template`,
            fixable: false,
            suggestion: `Add project-specific content to ${req.file}`
          });
        }
      }
    }

    return issues;
  }

  /**
   * Check if file exists
   */
  private async fileExists(projectPath: string, filename: string): Promise<boolean> {
    try {
      await fs.access(path.join(projectPath, filename));
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Check file content
   */
  private async checkFileContent(
    projectPath: string,
    filename: string
  ): Promise<{ hasMeaningfulContent: boolean }> {
    try {
      const content = await fs.readFile(path.join(projectPath, filename), 'utf-8');
      
      // Check if content is meaningful (not just template)
      const lines = content.split('\n').filter(l => l.trim().length > 0);
      const hasContent = lines.length > 5; // At least 5 non-empty lines
      const hasPlaceholders = content.includes('TODO') || 
                            content.includes('FIXME') ||
                            content.includes('[Your Name]') ||
                            content.includes('[Project Name]');
      
      return {
        hasMeaningfulContent: hasContent && !hasPlaceholders
      };
    } catch {
      return { hasMeaningfulContent: false };
    }
  }

  /**
   * Check JSDoc coverage
   */
  private async checkJSDocCoverage(
    projectPath: string,
    config: DocumentationConfig
  ): Promise<DocumentationValidation> {
    const files = await this.findSourceFiles(projectPath);
    const fileDocumentation: FileDocumentation[] = [];
    const missingDocs: MissingDocumentation[] = [];
    const invalidDocs: InvalidDocumentation[] = [];
    
    let totalElements = 0;
    let documentedElements = 0;

    for (const file of files) {
      const content = await fs.readFile(file, 'utf-8');
      const relativePath = path.relative(projectPath, file);
      
      // Extract functions, classes, methods that need documentation
      const elements = this.extractCodeElements(content, relativePath);
      const jsdocs = this.extractJSDocComments(content);
      
      let fileDocumented = 0;
      let fileUndocumented = 0;
      const fileIssues: DocumentationIssue[] = [];

      for (const element of elements) {
        totalElements++;
        
        // Check if element has JSDoc
        const hasDoc = this.hasJSDocForElement(element, jsdocs);
        
        if (hasDoc) {
          documentedElements++;
          fileDocumented++;
          
          // Validate JSDoc quality
          const validation = this.validateJSDoc(element, jsdocs, config.jsdocConfig);
          if (!validation.valid) {
            invalidDocs.push({
              file: relativePath,
              line: element.line,
              message: validation.message,
              rule: validation.rule
            });
            
            fileIssues.push({
              type: 'invalid',
              element: element.name,
              line: element.line,
              message: validation.message
            });
          }
        } else {
          fileUndocumented++;
          
          // Only report missing docs for public/exported elements
          if (this.isPublicElement(element, content)) {
            missingDocs.push({
              type: element.type,
              name: element.name,
              file: relativePath,
              line: element.line
            });
            
            fileIssues.push({
              type: 'missing',
              element: element.name,
              line: element.line,
              message: `Missing documentation for ${element.type}`
            });
          }
        }
      }

      if (elements.length > 0) {
        fileDocumentation.push({
          path: relativePath,
          documented: fileDocumented,
          undocumented: fileUndocumented,
          coverage: elements.length > 0 ? (fileDocumented / elements.length) * 100 : 100,
          issues: fileIssues
        });
      }
    }

    const coverage = totalElements > 0 ? (documentedElements / totalElements) * 100 : 100;

    return {
      valid: missingDocs.length === 0 && invalidDocs.length === 0,
      coverage,
      missingDocs,
      invalidDocs,
      files: fileDocumentation
    };
  }

  /**
   * Find source files
   */
  private async findSourceFiles(projectPath: string): Promise<string[]> {
    const patterns = [
      '**/*.js',
      '**/*.jsx',
      '**/*.ts',
      '**/*.tsx'
    ];

    const ignore = [
      '**/node_modules/**',
      '**/dist/**',
      '**/build/**',
      '**/coverage/**',
      '**/*.test.*',
      '**/*.spec.*',
      '**/*.d.ts'
    ];

    const files: string[] = [];
    
    for (const pattern of patterns) {
      const matches = await glob(pattern, {
        cwd: projectPath,
        absolute: true,
        ignore
      });
      files.push(...matches);
    }

    return files;
  }

  /**
   * Extract code elements that need documentation
   */
  private extractCodeElements(
    content: string,
    filename: string
  ): Array<{ type: string; name: string; line: number }> {
    const elements: Array<{ type: string; name: string; line: number }> = [];
    const lines = content.split('\n');
    
    // Patterns for different code elements
    const patterns = {
      function: /^\s*(?:export\s+)?(?:async\s+)?function\s+(\w+)/,
      arrowFunction: /^\s*(?:export\s+)?(?:const|let|var)\s+(\w+)\s*=\s*(?:async\s+)?(?:\([^)]*\)|[^=])\s*=>/,
      class: /^\s*(?:export\s+)?(?:abstract\s+)?class\s+(\w+)/,
      method: /^\s*(?:public|private|protected|static|async)?\s*(\w+)\s*\([^)]*\)\s*[:{]/,
      interface: /^\s*(?:export\s+)?interface\s+(\w+)/,
      type: /^\s*(?:export\s+)?type\s+(\w+)/
    };

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      
      for (const [type, pattern] of Object.entries(patterns)) {
        const match = line.match(pattern);
        if (match && match[1]) {
          // Skip constructor and common lifecycle methods
          if (!['constructor', 'render', 'componentDidMount', 'componentWillUnmount'].includes(match[1])) {
            elements.push({
              type,
              name: match[1],
              line: i + 1
            });
          }
        }
      }
    }

    return elements;
  }

  /**
   * Extract JSDoc comments
   */
  private extractJSDocComments(content: string): JSDocComment[] {
    const comments: JSDocComment[] = [];
    const jsdocRegex = /\/\*\*([\s\S]*?)\*\//g;
    const lines = content.split('\n');
    
    let match;
    while ((match = jsdocRegex.exec(content)) !== null) {
      const comment = match[1];
      const startIndex = content.substring(0, match.index).split('\n').length;
      
      // Parse JSDoc content
      const hasDescription = !comment.match(/^\s*\*\s*$/m);
      const hasParams = /@param/.test(comment);
      const hasReturn = /@returns?/.test(comment);
      const params = (comment.match(/@param\s+(?:\{[^}]*\}\s+)?(\w+)/g) || [])
        .map(p => p.replace(/@param\s+(?:\{[^}]*\}\s+)?/, ''));
      
      // Try to determine what this documents
      let type: JSDocComment['type'] = 'function';
      let name = 'unknown';
      
      // Look at the next non-comment line
      for (let i = startIndex; i < lines.length; i++) {
        const line = lines[i].trim();
        if (line && !line.startsWith('*')) {
          if (line.includes('class ')) {
            type = 'class';
            name = line.match(/class\s+(\w+)/)?.[1] || 'unknown';
          } else if (line.includes('function ')) {
            type = 'function';
            name = line.match(/function\s+(\w+)/)?.[1] || 'unknown';
          } else {
            const match = line.match(/(\w+)\s*[=:]/);
            if (match) {
              name = match[1];
            }
          }
          break;
        }
      }
      
      comments.push({
        type,
        name,
        line: startIndex,
        hasDescription,
        hasParams,
        hasReturn,
        params
      });
    }

    return comments;
  }

  /**
   * Check if element has JSDoc
   */
  private hasJSDocForElement(
    element: { type: string; name: string; line: number },
    jsdocs: JSDocComment[]
  ): boolean {
    // Look for JSDoc immediately before the element (within 2 lines)
    return jsdocs.some(doc => 
      Math.abs(doc.line - element.line) <= 2 &&
      (doc.name === element.name || doc.name === 'unknown')
    );
  }

  /**
   * Validate JSDoc quality
   */
  private validateJSDoc(
    element: { type: string; name: string; line: number },
    jsdocs: JSDocComment[],
    config?: any
  ): { valid: boolean; message: string; rule?: string } {
    const doc = jsdocs.find(d => 
      Math.abs(d.line - element.line) <= 2 &&
      (d.name === element.name || d.name === 'unknown')
    );
    
    if (!doc) {
      return { valid: true, message: '' };
    }

    if (config?.requireDescription && !doc.hasDescription) {
      return {
        valid: false,
        message: 'JSDoc is missing description',
        rule: 'jsdoc-description'
      };
    }

    if (config?.requireParam && element.type === 'function' && !doc.hasParams) {
      return {
        valid: false,
        message: 'JSDoc is missing @param tags',
        rule: 'jsdoc-params'
      };
    }

    if (config?.requireReturn && element.type === 'function' && !doc.hasReturn) {
      return {
        valid: false,
        message: 'JSDoc is missing @returns tag',
        rule: 'jsdoc-returns'
      };
    }

    return { valid: true, message: '' };
  }

  /**
   * Check if element is public/exported
   */
  private isPublicElement(
    element: { type: string; name: string; line: number },
    content: string
  ): boolean {
    const lines = content.split('\n');
    const line = lines[element.line - 1] || '';
    
    // Check for export keyword
    if (line.includes('export ')) {
      return true;
    }

    // Check for public keyword (TypeScript)
    if (line.includes('public ')) {
      return true;
    }

    // Skip private/protected members
    if (line.includes('private ') || line.includes('protected ')) {
      return false;
    }

    // Check if it's a class method (assume public by default)
    if (element.type === 'method') {
      return !line.startsWith('  _') && !line.startsWith('  #');
    }

    // Default to public for top-level elements
    return !element.name.startsWith('_');
  }
}
