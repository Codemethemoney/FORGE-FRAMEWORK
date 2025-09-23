/**
 * @fileoverview Static code analyzer for TypeScript/JavaScript
 * @module @forge/agent-audit/analyzers
 * @version 1.0.0
 */

import * as ts from 'typescript';
import { ESLint } from 'eslint';
import * as path from 'path';
import * as fs from 'fs/promises';
import {
  AuditFinding,
  AuditContext,
  AuditType,
  Severity,
  FindingCategory,
  CodeLocation,
  ComplexityMetrics,
} from '../types';
import { StaticAnalysisError, ParseError } from '../errors';

/**
 * Static analyzer configuration
 */
export interface StaticAnalyzerConfig {
  tsConfig?: string;
  eslintConfig?: ESLint.Options;
  enableTypeChecking?: boolean;
  enableComplexityAnalysis?: boolean;
  enableDeadCodeDetection?: boolean;
  enableDuplicationDetection?: boolean;
  maxComplexity?: number;
  maxDepth?: number;
  maxLineLength?: number;
  maxFileLength?: number;
  customRules?: StaticAnalysisRule[];
}

/**
 * Static analysis rule
 */
export interface StaticAnalysisRule {
  id: string;
  name: string;
  description: string;
  severity: Severity;
  category: FindingCategory;
  check: (node: ts.Node, context: StaticAnalysisContext) => AuditFinding | null;
}

/**
 * Static analysis context
 */
export interface StaticAnalysisContext {
  sourceFile: ts.SourceFile;
  program?: ts.Program;
  typeChecker?: ts.TypeChecker;
  filePath: string;
  sourceCode: string;
}

/**
 * Static code analyzer
 */
export class StaticAnalyzer {
  private config: StaticAnalyzerConfig;
  private eslint: ESLint;
  private program?: ts.Program;
  private typeChecker?: ts.TypeChecker;
  private customRules: Map<string, StaticAnalysisRule>;

  constructor(config: StaticAnalyzerConfig = {}) {
    this.config = this.initializeConfig(config);
    this.eslint = new ESLint(this.config.eslintConfig || {});
    this.customRules = new Map(config.customRules?.map(r => [r.id, r]) || []);
    
    if (this.config.enableTypeChecking) {
      this.initializeTypeScript();
    }
  }

  /**
   * Initialize configuration with defaults
   */
  private initializeConfig(config: StaticAnalyzerConfig): StaticAnalyzerConfig {
    return {
      enableTypeChecking: true,
      enableComplexityAnalysis: true,
      enableDeadCodeDetection: true,
      enableDuplicationDetection: true,
      maxComplexity: 10,
      maxDepth: 5,
      maxLineLength: 120,
      maxFileLength: 500,
      ...config,
    };
  }

  /**
   * Initialize TypeScript program
   */
  private initializeTypeScript(): void {
    try {
      const configPath = this.config.tsConfig || ts.findConfigFile(
        process.cwd(),
        ts.sys.fileExists,
        'tsconfig.json'
      );

      if (configPath) {
        const configFile = ts.readConfigFile(configPath, ts.sys.readFile);
        const parsedConfig = ts.parseJsonConfigFileContent(
          configFile.config,
          ts.sys,
          path.dirname(configPath)
        );

        this.program = ts.createProgram(
          parsedConfig.fileNames,
          parsedConfig.options
        );
        this.typeChecker = this.program.getTypeChecker();
      }
    } catch (error) {
      throw new StaticAnalysisError(
        `Failed to initialize TypeScript: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  /**
   * Analyze code
   */
  public async analyze(context: AuditContext): Promise<AuditFinding[]> {
    const findings: AuditFinding[] = [];

    for (const file of context.files) {
      try {
        // Skip non-TypeScript/JavaScript files
        if (!this.isAnalyzableFile(file)) continue;

        // Read file content
        const sourceCode = await fs.readFile(file, 'utf-8');

        // Run ESLint
        const eslintFindings = await this.runESLint(file, sourceCode);
        findings.push(...eslintFindings);

        // Run TypeScript analysis
        if (this.config.enableTypeChecking) {
          const tsFindings = await this.runTypeScriptAnalysis(file, sourceCode);
          findings.push(...tsFindings);
        }

        // Run complexity analysis
        if (this.config.enableComplexityAnalysis) {
          const complexityFindings = await this.analyzeComplexity(file, sourceCode);
          findings.push(...complexityFindings);
        }

        // Run dead code detection
        if (this.config.enableDeadCodeDetection) {
          const deadCodeFindings = await this.detectDeadCode(file, sourceCode);
          findings.push(...deadCodeFindings);
        }

        // Run custom rules
        const customFindings = await this.runCustomRules(file, sourceCode);
        findings.push(...customFindings);

      } catch (error) {
        if (error instanceof ParseError) {
          findings.push(this.createParseErrorFinding(file, error));
        } else {
          throw error;
        }
      }
    }

    return findings;
  }

  /**
   * Check if file is analyzable
   */
  private isAnalyzableFile(file: string): boolean {
    const ext = path.extname(file).toLowerCase();
    return ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs'].includes(ext);
  }

  /**
   * Run ESLint analysis
   */
  private async runESLint(file: string, sourceCode: string): Promise<AuditFinding[]> {
    const findings: AuditFinding[] = [];

    try {
      const results = await this.eslint.lintText(sourceCode, { filePath: file });

      for (const result of results) {
        for (const message of result.messages) {
          findings.push({
            id: `eslint-${file}-${message.line}-${message.column}`,
            type: AuditType.STATIC_ANALYSIS,
            category: this.mapESLintCategory(message),
            severity: this.mapESLintSeverity(message.severity),
            rule: message.ruleId || 'unknown',
            message: message.message,
            location: {
              file,
              line: message.line,
              column: message.column,
              endLine: message.endLine,
              endColumn: message.endColumn,
            },
            autoFixAvailable: !!message.fix,
            autoFix: message.fix ? async () => {
              // Auto-fix implementation
            } : undefined,
          });
        }
      }
    } catch (error) {
      throw new StaticAnalysisError(
        `ESLint analysis failed for ${file}: ${error instanceof Error ? error.message : String(error)}`
      );
    }

    return findings;
  }

  /**
   * Run TypeScript analysis
   */
  private async runTypeScriptAnalysis(
    file: string,
    sourceCode: string
  ): Promise<AuditFinding[]> {
    const findings: AuditFinding[] = [];

    if (!this.program || !this.typeChecker) {
      return findings;
    }

    const sourceFile = this.program.getSourceFile(file) ||
      ts.createSourceFile(file, sourceCode, ts.ScriptTarget.Latest, true);

    // Type checking
    const diagnostics = [
      ...this.program.getSemanticDiagnostics(sourceFile),
      ...this.program.getSyntacticDiagnostics(sourceFile),
      ...this.program.getDeclarationDiagnostics(sourceFile),
    ];

    for (const diagnostic of diagnostics) {
      const { line, character } = sourceFile.getLineAndCharacterOfPosition(
        diagnostic.start || 0
      );

      findings.push({
        id: `ts-${file}-${line}-${character}`,
        type: AuditType.STATIC_ANALYSIS,
        category: this.mapTSCategory(diagnostic),
        severity: this.mapTSSeverity(diagnostic.category),
        rule: `TS${diagnostic.code}`,
        message: ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'),
        location: {
          file: diagnostic.file?.fileName || file,
          line: line + 1,
          column: character + 1,
        },
      });
    }

    // Additional TypeScript-specific checks
    this.visitNode(sourceFile, (node) => {
      // Check for any type
      if (this.isAnyType(node)) {
        findings.push(this.createAnyTypeFinding(file, node, sourceFile));
      }

      // Check for unused variables
      if (this.isUnusedVariable(node)) {
        findings.push(this.createUnusedVariableFinding(file, node, sourceFile));
      }

      // Check for missing return types
      if (this.isMissingReturnType(node)) {
        findings.push(this.createMissingReturnTypeFinding(file, node, sourceFile));
      }
    });

    return findings;
  }

  /**
   * Analyze code complexity
   */
  private async analyzeComplexity(
    file: string,
    sourceCode: string
  ): Promise<AuditFinding[]> {
    const findings: AuditFinding[] = [];
    const sourceFile = ts.createSourceFile(
      file,
      sourceCode,
      ts.ScriptTarget.Latest,
      true
    );

    const complexityMap = new Map<ts.Node, number>();
    
    // Calculate cyclomatic complexity
    this.visitNode(sourceFile, (node) => {
      const complexity = this.calculateCyclomaticComplexity(node);
      if (complexity > 0) {
        complexityMap.set(node, complexity);
      }
    });

    // Check for high complexity
    for (const [node, complexity] of complexityMap) {
      if (complexity > this.config.maxComplexity!) {
        const { line, character } = sourceFile.getLineAndCharacterOfPosition(
          node.getStart()
        );

        findings.push({
          id: `complexity-${file}-${line}-${character}`,
          type: AuditType.MAINTAINABILITY,
          category: FindingCategory.CODE_SMELL,
          severity: complexity > this.config.maxComplexity! * 2 ? Severity.HIGH : Severity.MEDIUM,
          rule: 'cyclomatic-complexity',
          message: `Function has a cyclomatic complexity of ${complexity} (max: ${this.config.maxComplexity})`,
          location: {
            file,
            line: line + 1,
            column: character + 1,
          },
          metadata: {
            complexity,
            threshold: this.config.maxComplexity,
          },
        });
      }
    }

    // Check nesting depth
    this.checkNestingDepth(sourceFile, file, findings);

    // Check cognitive complexity
    this.checkCognitiveComplexity(sourceFile, file, findings);

    return findings;
  }

  /**
   * Detect dead code
   */
  private async detectDeadCode(
    file: string,
    sourceCode: string
  ): Promise<AuditFinding[]> {
    const findings: AuditFinding[] = [];
    const sourceFile = ts.createSourceFile(
      file,
      sourceCode,
      ts.ScriptTarget.Latest,
      true
    );

    this.visitNode(sourceFile, (node) => {
      // Check for unreachable code
      if (this.isUnreachableCode(node)) {
        findings.push(this.createUnreachableCodeFinding(file, node, sourceFile));
      }

      // Check for dead assignments
      if (this.isDeadAssignment(node)) {
        findings.push(this.createDeadAssignmentFinding(file, node, sourceFile));
      }

      // Check for unused exports
      if (this.isUnusedExport(node)) {
        findings.push(this.createUnusedExportFinding(file, node, sourceFile));
      }
    });

    return findings;
  }

  /**
   * Run custom rules
   */
  private async runCustomRules(
    file: string,
    sourceCode: string
  ): Promise<AuditFinding[]> {
    const findings: AuditFinding[] = [];
    const sourceFile = ts.createSourceFile(
      file,
      sourceCode,
      ts.ScriptTarget.Latest,
      true
    );

    const context: StaticAnalysisContext = {
      sourceFile,
      program: this.program,
      typeChecker: this.typeChecker,
      filePath: file,
      sourceCode,
    };

    for (const rule of this.customRules.values()) {
      this.visitNode(sourceFile, (node) => {
        const finding = rule.check(node, context);
        if (finding) {
          findings.push(finding);
        }
      });
    }

    return findings;
  }

  /**
   * Visit AST nodes
   */
  private visitNode(node: ts.Node, visitor: (node: ts.Node) => void): void {
    visitor(node);
    ts.forEachChild(node, (child) => this.visitNode(child, visitor));
  }

  /**
   * Calculate cyclomatic complexity
   */
  private calculateCyclomaticComplexity(node: ts.Node): number {
    let complexity = 0;

    if (ts.isFunctionDeclaration(node) || 
        ts.isMethodDeclaration(node) || 
        ts.isArrowFunction(node) ||
        ts.isFunctionExpression(node)) {
      complexity = 1; // Base complexity

      this.visitNode(node, (child) => {
        if (ts.isIfStatement(child) ||
            ts.isConditionalExpression(child) ||
            ts.isForStatement(child) ||
            ts.isForInStatement(child) ||
            ts.isForOfStatement(child) ||
            ts.isWhileStatement(child) ||
            ts.isDoStatement(child) ||
            ts.isCaseClause(child) ||
            ts.isCatchClause(child)) {
          complexity++;
        }

        // Logical operators
        if (ts.isBinaryExpression(child)) {
          const op = child.operatorToken.kind;
          if (op === ts.SyntaxKind.AmpersandAmpersandToken ||
              op === ts.SyntaxKind.BarBarToken ||
              op === ts.SyntaxKind.QuestionQuestionToken) {
            complexity++;
          }
        }
      });
    }

    return complexity;
  }

  /**
   * Check nesting depth
   */
  private checkNestingDepth(
    sourceFile: ts.SourceFile,
    file: string,
    findings: AuditFinding[]
  ): void {
    const checkDepth = (node: ts.Node, depth: number = 0): void => {
      if (depth > this.config.maxDepth!) {
        const { line, character } = sourceFile.getLineAndCharacterOfPosition(
          node.getStart()
        );

        findings.push({
          id: `depth-${file}-${line}-${character}`,
          type: AuditType.MAINTAINABILITY,
          category: FindingCategory.CODE_SMELL,
          severity: Severity.MEDIUM,
          rule: 'max-depth',
          message: `Nesting depth of ${depth} exceeds maximum of ${this.config.maxDepth}`,
          location: {
            file,
            line: line + 1,
            column: character + 1,
          },
        });
      }

      ts.forEachChild(node, (child) => {
        let newDepth = depth;
        if (ts.isBlock(child) || 
            ts.isIfStatement(child) ||
            ts.isForStatement(child) ||
            ts.isWhileStatement(child)) {
          newDepth++;
        }
        checkDepth(child, newDepth);
      });
    };

    checkDepth(sourceFile);
  }

  /**
   * Check cognitive complexity
   */
  private checkCognitiveComplexity(
    sourceFile: ts.SourceFile,
    file: string,
    findings: AuditFinding[]
  ): void {
    // Implementation of cognitive complexity calculation
    // This is a simplified version
    const calculateCognitive = (node: ts.Node, nesting: number = 0): number => {
      let complexity = 0;

      ts.forEachChild(node, (child) => {
        if (ts.isIfStatement(child)) {
          complexity += 1 + nesting;
          complexity += calculateCognitive(child, nesting + 1);
        } else if (ts.isForStatement(child) || 
                   ts.isWhileStatement(child) ||
                   ts.isDoStatement(child)) {
          complexity += 1 + nesting;
          complexity += calculateCognitive(child, nesting + 1);
        } else if (ts.isSwitchStatement(child)) {
          complexity += 1 + nesting;
          complexity += calculateCognitive(child, nesting + 1);
        } else if (ts.isCatchClause(child)) {
          complexity += 1 + nesting;
          complexity += calculateCognitive(child, nesting + 1);
        } else {
          complexity += calculateCognitive(child, nesting);
        }
      });

      return complexity;
    };

    const complexity = calculateCognitive(sourceFile);
    if (complexity > 15) {
      findings.push({
        id: `cognitive-${file}`,
        type: AuditType.MAINTAINABILITY,
        category: FindingCategory.CODE_SMELL,
        severity: complexity > 30 ? Severity.HIGH : Severity.MEDIUM,
        rule: 'cognitive-complexity',
        message: `File has high cognitive complexity: ${complexity}`,
        location: {
          file,
          line: 1,
          column: 1,
        },
      });
    }
  }

  // Helper methods for type checking
  private isAnyType(node: ts.Node): boolean {
    if (!this.typeChecker) return false;
    
    if (ts.isVariableDeclaration(node) || 
        ts.isParameter(node) ||
        ts.isPropertyDeclaration(node)) {
      const type = this.typeChecker.getTypeAtLocation(node);
      return type.flags === ts.TypeFlags.Any;
    }
    return false;
  }

  private isUnusedVariable(node: ts.Node): boolean {
    // Simplified check - real implementation would be more complex
    if (ts.isVariableDeclaration(node) && node.name && ts.isIdentifier(node.name)) {
      const symbol = this.typeChecker?.getSymbolAtLocation(node.name);
      // Check if symbol is referenced
      return false; // Placeholder
    }
    return false;
  }

  private isMissingReturnType(node: ts.Node): boolean {
    if (ts.isFunctionDeclaration(node) || ts.isMethodDeclaration(node)) {
      return !node.type;
    }
    return false;
  }

  private isUnreachableCode(node: ts.Node): boolean {
    // Check for code after return/throw/break/continue
    return false; // Placeholder
  }

  private isDeadAssignment(node: ts.Node): boolean {
    // Check for assignments that are never read
    return false; // Placeholder
  }

  private isUnusedExport(node: ts.Node): boolean {
    // Check for exports that are never imported
    return false; // Placeholder
  }

  // Helper methods for creating findings
  private createAnyTypeFinding(
    file: string,
    node: ts.Node,
    sourceFile: ts.SourceFile
  ): AuditFinding {
    const { line, character } = sourceFile.getLineAndCharacterOfPosition(node.getStart());
    return {
      id: `any-type-${file}-${line}-${character}`,
      type: AuditType.STATIC_ANALYSIS,
      category: FindingCategory.CODE_SMELL,
      severity: Severity.MEDIUM,
      rule: 'no-any',
      message: 'Avoid using "any" type',
      location: {
        file,
        line: line + 1,
        column: character + 1,
      },
      suggestion: 'Use a more specific type or unknown',
    };
  }

  private createUnusedVariableFinding(
    file: string,
    node: ts.Node,
    sourceFile: ts.SourceFile
  ): AuditFinding {
    const { line, character } = sourceFile.getLineAndCharacterOfPosition(node.getStart());
    return {
      id: `unused-var-${file}-${line}-${character}`,
      type: AuditType.STATIC_ANALYSIS,
      category: FindingCategory.CODE_SMELL,
      severity: Severity.LOW,
      rule: 'no-unused-vars',
      message: 'Variable is declared but never used',
      location: {
        file,
        line: line + 1,
        column: character + 1,
      },
    };
  }

  private createMissingReturnTypeFinding(
    file: string,
    node: ts.Node,
    sourceFile: ts.SourceFile
  ): AuditFinding {
    const { line, character } = sourceFile.getLineAndCharacterOfPosition(node.getStart());
    return {
      id: `missing-return-${file}-${line}-${character}`,
      type: AuditType.STATIC_ANALYSIS,
      category: FindingCategory.BEST_PRACTICE,
      severity: Severity.LOW,
      rule: 'explicit-return-type',
      message: 'Function is missing explicit return type',
      location: {
        file,
        line: line + 1,
        column: character + 1,
      },
    };
  }

  private createUnreachableCodeFinding(
    file: string,
    node: ts.Node,
    sourceFile: ts.SourceFile
  ): AuditFinding {
    const { line, character } = sourceFile.getLineAndCharacterOfPosition(node.getStart());
    return {
      id: `unreachable-${file}-${line}-${character}`,
      type: AuditType.STATIC_ANALYSIS,
      category: FindingCategory.BUG,
      severity: Severity.HIGH,
      rule: 'no-unreachable',
      message: 'Unreachable code detected',
      location: {
        file,
        line: line + 1,
        column: character + 1,
      },
    };
  }

  private createDeadAssignmentFinding(
    file: string,
    node: ts.Node,
    sourceFile: ts.SourceFile
  ): AuditFinding {
    const { line, character } = sourceFile.getLineAndCharacterOfPosition(node.getStart());
    return {
      id: `dead-assignment-${file}-${line}-${character}`,
      type: AuditType.STATIC_ANALYSIS,
      category: FindingCategory.CODE_SMELL,
      severity: Severity.MEDIUM,
      rule: 'no-dead-assignment',
      message: 'Value is assigned but never used',
      location: {
        file,
        line: line + 1,
        column: character + 1,
      },
    };
  }

  private createUnusedExportFinding(
    file: string,
    node: ts.Node,
    sourceFile: ts.SourceFile
  ): AuditFinding {
    const { line, character } = sourceFile.getLineAndCharacterOfPosition(node.getStart());
    return {
      id: `unused-export-${file}-${line}-${character}`,
      type: AuditType.STATIC_ANALYSIS,
      category: FindingCategory.CODE_SMELL,
      severity: Severity.LOW,
      rule: 'no-unused-exports',
      message: 'Export is never imported',
      location: {
        file,
        line: line + 1,
        column: character + 1,
      },
    };
  }

  private createParseErrorFinding(file: string, error: ParseError): AuditFinding {
    return {
      id: `parse-error-${file}`,
      type: AuditType.STATIC_ANALYSIS,
      category: FindingCategory.BUG,
      severity: Severity.CRITICAL,
      rule: 'parse-error',
      message: error.message,
      location: {
        file,
        line: error.line || 1,
        column: error.column || 1,
      },
    };
  }

  // Mapping functions
  private mapESLintSeverity(severity: number): Severity {
    return severity === 2 ? Severity.HIGH : Severity.MEDIUM;
  }

  private mapESLintCategory(message: any): FindingCategory {
    if (message.ruleId?.includes('security')) return FindingCategory.SECURITY;
    if (message.ruleId?.includes('a11y')) return FindingCategory.ACCESSIBILITY;
    if (message.ruleId?.includes('style')) return FindingCategory.STYLE;
    return FindingCategory.CODE_SMELL;
  }

  private mapTSSeverity(category: ts.DiagnosticCategory): Severity {
    switch (category) {
      case ts.DiagnosticCategory.Error:
        return Severity.HIGH;
      case ts.DiagnosticCategory.Warning:
        return Severity.MEDIUM;
      case ts.DiagnosticCategory.Suggestion:
      case ts.DiagnosticCategory.Message:
        return Severity.LOW;
      default:
        return Severity.INFO;
    }
  }

  private mapTSCategory(diagnostic: ts.Diagnostic): FindingCategory {
    const code = diagnostic.code;
    if (code >= 1000 && code < 2000) return FindingCategory.BUG;
    if (code >= 2000 && code < 3000) return FindingCategory.BUG;
    if (code >= 6000 && code < 7000) return FindingCategory.BEST_PRACTICE;
    return FindingCategory.CODE_SMELL;
  }

  /**
   * Get complexity metrics
   */
  public async getComplexityMetrics(file: string): Promise<ComplexityMetrics> {
    const sourceCode = await fs.readFile(file, 'utf-8');
    const sourceFile = ts.createSourceFile(
      file,
      sourceCode,
      ts.ScriptTarget.Latest,
      true
    );

    let totalCyclomatic = 0;
    let functionCount = 0;
    let maxComplexity = 0;

    this.visitNode(sourceFile, (node) => {
      const complexity = this.calculateCyclomaticComplexity(node);
      if (complexity > 0) {
        totalCyclomatic += complexity;
        functionCount++;
        maxComplexity = Math.max(maxComplexity, complexity);
      }
    });

    const cognitive = this.calculateCognitiveComplexity(sourceFile);
    const halstead = this.calculateHalsteadMetrics(sourceFile);

    return {
      cyclomatic: totalCyclomatic,
      cognitive,
      halstead,
      averagePerFunction: functionCount > 0 ? totalCyclomatic / functionCount : 0,
      maxPerFunction: maxComplexity,
    };
  }

  private calculateCognitiveComplexity(sourceFile: ts.SourceFile): number {
    // Simplified implementation
    return 10;
  }

  private calculateHalsteadMetrics(sourceFile: ts.SourceFile): any {
    // Simplified implementation
    return {
      difficulty: 10,
      volume: 100,
      effort: 1000,
      time: 60,
      bugs: 0.03,
    };
  }
}
