/**
 * @fileoverview Code analysis for test generation
 * @module @forge/agent-test/analysis/code-analyzer
 * @version 1.0.0
 */

import * as parser from '@babel/parser';
import traverse from '@babel/traverse';
import * as t from '@babel/types';
import { Project, SourceFile, Node } from 'ts-morph';
import { ComplexityMetrics, HalsteadMetrics, RiskArea, TestAnalysisResult } from '../types';
import { TestParsingError } from '../errors';

/**
 * Code analyzer for understanding source code structure
 */
export class CodeAnalyzer {
  private readonly project: Project;

  constructor() {
    this.project = new Project({
      compilerOptions: {
        target: 99, // ESNext
        module: 99, // ESNext
        strict: true,
        esModuleInterop: true,
        skipLibCheck: true,
        forceConsistentCasingInFileNames: true
      }
    });
  }

  /**
   * Analyze source code
   */
  public async analyze(sourceCode: string, language: string): Promise<TestAnalysisResult> {
    try {
      const complexity = await this.analyzeComplexity(sourceCode, language);
      const testabilityScore = this.calculateTestabilityScore(complexity);
      const recommendedTestTypes = this.recommendTestTypes(complexity);
      const recommendedStrategies = this.recommendStrategies(complexity);
      const riskAreas = await this.identifyRiskAreas(sourceCode, language);
      const effortEstimate = this.estimateTestingEffort(complexity, riskAreas);

      return {
        complexity,
        testabilityScore,
        recommendedTestTypes,
        recommendedStrategies,
        riskAreas,
        effortEstimate
      };
    } catch (error) {
      throw new TestParsingError(
        `Failed to analyze source code: ${error.message}`,
        { language, error }
      );
    }
  }

  /**
   * Analyze code complexity
   */
  private async analyzeComplexity(sourceCode: string, language: string): Promise<ComplexityMetrics> {
    if (language === 'typescript' || language === 'javascript') {
      return this.analyzeJavaScriptComplexity(sourceCode);
    } else if (language === 'python') {
      return this.analyzePythonComplexity(sourceCode);
    } else if (language === 'java') {
      return this.analyzeJavaComplexity(sourceCode);
    } else {
      // Default complexity for unsupported languages
      return {
        cyclomatic: 1,
        cognitive: 1,
        halstead: this.getDefaultHalstead(),
        loc: sourceCode.split('\n').length,
        functions: 0,
        classes: 0
      };
    }
  }

  /**
   * Analyze JavaScript/TypeScript complexity
   */
  private analyzeJavaScriptComplexity(sourceCode: string): ComplexityMetrics {
    const ast = parser.parse(sourceCode, {
      sourceType: 'module',
      plugins: ['typescript', 'jsx', 'decorators-legacy']
    });

    let cyclomatic = 1; // Base complexity
    let cognitive = 0;
    let functions = 0;
    let classes = 0;
    const operators = new Set<string>();
    const operands = new Set<string>();
    let totalOperators = 0;
    let totalOperands = 0;

    traverse(ast, {
      // Count decision points for cyclomatic complexity
      IfStatement: () => cyclomatic++,
      ConditionalExpression: () => cyclomatic++,
      LogicalExpression: (path) => {
        if (path.node.operator === '&&' || path.node.operator === '||') {
          cyclomatic++;
        }
      },
      ForStatement: () => { cyclomatic++; cognitive += 3; },
      ForInStatement: () => { cyclomatic++; cognitive += 3; },
      ForOfStatement: () => { cyclomatic++; cognitive += 3; },
      WhileStatement: () => { cyclomatic++; cognitive += 3; },
      DoWhileStatement: () => { cyclomatic++; cognitive += 3; },
      SwitchCase: () => cyclomatic++,
      CatchClause: () => cyclomatic++,

      // Count functions and classes
      FunctionDeclaration: () => { functions++; cognitive++; },
      FunctionExpression: () => { functions++; cognitive++; },
      ArrowFunctionExpression: () => { functions++; cognitive++; },
      ClassDeclaration: () => { classes++; cognitive += 2; },
      ClassExpression: () => { classes++; cognitive += 2; },

      // Count operators and operands for Halstead metrics
      BinaryExpression: (path) => {
        operators.add(path.node.operator);
        totalOperators++;
      },
      UnaryExpression: (path) => {
        operators.add(path.node.operator);
        totalOperators++;
      },
      UpdateExpression: (path) => {
        operators.add(path.node.operator);
        totalOperators++;
      },
      AssignmentExpression: (path) => {
        operators.add(path.node.operator);
        totalOperators++;
      },
      Identifier: (path) => {
        operands.add(path.node.name);
        totalOperands++;
      },
      Literal: (path) => {
        if (path.node.value !== null) {
          operands.add(String(path.node.value));
          totalOperands++;
        }
      },

      // Cognitive complexity adjustments
      CallExpression: (path) => {
        // Recursive calls increase cognitive complexity
        if (t.isIdentifier(path.node.callee)) {
          cognitive += 0.5;
        }
      },
      MemberExpression: () => {
        // Deep nesting increases cognitive complexity
        cognitive += 0.1;
      }
    });

    // Calculate Halstead metrics
    const halstead = this.calculateHalstead(
      operators.size,
      operands.size,
      totalOperators,
      totalOperands
    );

    return {
      cyclomatic,
      cognitive: Math.round(cognitive),
      halstead,
      loc: sourceCode.split('\n').length,
      functions,
      classes
    };
  }

  /**
   * Analyze Python complexity (simplified)
   */
  private analyzePythonComplexity(sourceCode: string): ComplexityMetrics {
    const lines = sourceCode.split('\n');
    let cyclomatic = 1;
    let cognitive = 0;
    let functions = 0;
    let classes = 0;

    for (const line of lines) {
      const trimmed = line.trim();
      
      // Decision points
      if (trimmed.startsWith('if ') || trimmed.includes(' if ')) cyclomatic++;
      if (trimmed.startsWith('elif ')) cyclomatic++;
      if (trimmed.startsWith('for ')) { cyclomatic++; cognitive += 3; }
      if (trimmed.startsWith('while ')) { cyclomatic++; cognitive += 3; }
      if (trimmed.includes(' and ')) cyclomatic++;
      if (trimmed.includes(' or ')) cyclomatic++;
      if (trimmed.startsWith('except')) cyclomatic++;
      
      // Functions and classes
      if (trimmed.startsWith('def ')) { functions++; cognitive++; }
      if (trimmed.startsWith('class ')) { classes++; cognitive += 2; }
      if (trimmed.startsWith('lambda ')) { functions++; cognitive++; }
    }

    return {
      cyclomatic,
      cognitive,
      halstead: this.getDefaultHalstead(),
      loc: lines.length,
      functions,
      classes
    };
  }

  /**
   * Analyze Java complexity (simplified)
   */
  private analyzeJavaComplexity(sourceCode: string): ComplexityMetrics {
    const lines = sourceCode.split('\n');
    let cyclomatic = 1;
    let cognitive = 0;
    let functions = 0;
    let classes = 0;

    for (const line of lines) {
      const trimmed = line.trim();
      
      // Decision points
      if (trimmed.includes('if ') || trimmed.includes('if(')) cyclomatic++;
      if (trimmed.includes('else if')) cyclomatic++;
      if (trimmed.includes('for ') || trimmed.includes('for(')) { cyclomatic++; cognitive += 3; }
      if (trimmed.includes('while ') || trimmed.includes('while(')) { cyclomatic++; cognitive += 3; }
      if (trimmed.includes('&&')) cyclomatic++;
      if (trimmed.includes('||')) cyclomatic++;
      if (trimmed.includes('case ')) cyclomatic++;
      if (trimmed.includes('catch ') || trimmed.includes('catch(')) cyclomatic++;
      
      // Functions and classes
      if (trimmed.includes('void ') || trimmed.includes('public ') || 
          trimmed.includes('private ') || trimmed.includes('protected ')) {
        if (trimmed.includes('(') && trimmed.includes(')')) {
          functions++;
          cognitive++;
        }
      }
      if (trimmed.includes('class ')) { classes++; cognitive += 2; }
      if (trimmed.includes('interface ')) { classes++; cognitive += 2; }
    }

    return {
      cyclomatic,
      cognitive,
      halstead: this.getDefaultHalstead(),
      loc: lines.length,
      functions,
      classes
    };
  }

  /**
   * Calculate Halstead metrics
   */
  private calculateHalstead(
    uniqueOperators: number,
    uniqueOperands: number,
    totalOperators: number,
    totalOperands: number
  ): HalsteadMetrics {
    const vocabulary = uniqueOperators + uniqueOperands;
    const length = totalOperators + totalOperands;
    const volume = length * Math.log2(vocabulary || 1);
    const difficulty = (uniqueOperators / 2) * (totalOperands / (uniqueOperands || 1));
    const effort = volume * difficulty;
    const time = effort / 18; // Seconds
    const bugs = volume / 3000; // Estimated bugs

    return {
      length,
      vocabulary,
      volume: Math.round(volume),
      difficulty: Math.round(difficulty * 100) / 100,
      effort: Math.round(effort),
      time: Math.round(time),
      bugs: Math.round(bugs * 100) / 100
    };
  }

  /**
   * Get default Halstead metrics
   */
  private getDefaultHalstead(): HalsteadMetrics {
    return {
      length: 0,
      vocabulary: 0,
      volume: 0,
      difficulty: 0,
      effort: 0,
      time: 0,
      bugs: 0
    };
  }

  /**
   * Calculate testability score
   */
  private calculateTestabilityScore(complexity: ComplexityMetrics): number {
    let score = 100;

    // Deduct points for complexity
    score -= Math.min(complexity.cyclomatic * 2, 30);
    score -= Math.min(complexity.cognitive * 1, 20);
    
    // Deduct for size
    if (complexity.loc > 500) score -= 10;
    if (complexity.loc > 1000) score -= 10;
    
    // Deduct for too many functions/classes
    if (complexity.functions > 20) score -= 5;
    if (complexity.classes > 10) score -= 5;
    
    // Deduct for Halstead complexity
    if (complexity.halstead.difficulty > 20) score -= 10;
    if (complexity.halstead.bugs > 1) score -= 5;

    return Math.max(0, Math.min(100, score));
  }

  /**
   * Recommend test types based on complexity
   */
  private recommendTestTypes(complexity: ComplexityMetrics): string[] {
    const types: string[] = ['unit']; // Always recommend unit tests

    if (complexity.classes > 0) {
      types.push('integration');
    }

    if (complexity.cyclomatic > 10) {
      types.push('property'); // Property-based testing for complex logic
      types.push('mutation'); // Mutation testing for high complexity
    }

    if (complexity.functions > 5) {
      types.push('integration');
    }

    if (complexity.loc > 200) {
      types.push('integration');
      types.push('e2e');
    }

    return [...new Set(types)];
  }

  /**
   * Recommend test strategies
   */
  private recommendStrategies(complexity: ComplexityMetrics): string[] {
    const strategies: string[] = [];

    if (complexity.cyclomatic > 5) {
      strategies.push('test-first'); // TDD for complex logic
    }

    if (complexity.classes > 0) {
      strategies.push('behavior-driven'); // BDD for classes
    }

    if (complexity.cognitive > 10) {
      strategies.push('example-based'); // Examples for cognitive complexity
    }

    if (complexity.functions > 10) {
      strategies.push('data-driven'); // Data-driven for many functions
    }

    if (complexity.halstead.difficulty > 15) {
      strategies.push('specification-based'); // Specs for difficult code
    }

    return strategies.length > 0 ? strategies : ['example-based'];
  }

  /**
   * Identify risk areas in code
   */
  private async identifyRiskAreas(sourceCode: string, language: string): Promise<RiskArea[]> {
    const riskAreas: RiskArea[] = [];

    if (language === 'typescript' || language === 'javascript') {
      const ast = parser.parse(sourceCode, {
        sourceType: 'module',
        plugins: ['typescript', 'jsx', 'decorators-legacy']
      });

      traverse(ast, {
        // Identify complex functions
        FunctionDeclaration: (path) => {
          const complexity = this.calculateNodeComplexity(path.node);
          if (complexity > 10) {
            riskAreas.push({
              file: 'current',
              name: path.node.id?.name || 'anonymous',
              level: complexity > 20 ? 'critical' : complexity > 15 ? 'high' : 'medium',
              reasons: [`Cyclomatic complexity: ${complexity}`],
              recommendations: [
                'Break down into smaller functions',
                'Add comprehensive unit tests',
                'Consider refactoring'
              ]
            });
          }
        },

        // Identify deeply nested code
        BlockStatement: (path) => {
          const depth = this.getNodeDepth(path);
          if (depth > 4) {
            riskAreas.push({
              file: 'current',
              name: `Nested block at line ${path.node.loc?.start.line}`,
              level: depth > 6 ? 'high' : 'medium',
              reasons: [`Nesting depth: ${depth}`],
              recommendations: [
                'Reduce nesting levels',
                'Extract nested logic to functions',
                'Use early returns'
              ]
            });
          }
        },

        // Identify error-prone patterns
        TryStatement: (path) => {
          if (!path.node.handler) {
            riskAreas.push({
              file: 'current',
              name: `Try block at line ${path.node.loc?.start.line}`,
              level: 'medium',
              reasons: ['Try block without catch handler'],
              recommendations: ['Add proper error handling']
            });
          }
        },

        // Identify potential null/undefined issues
        MemberExpression: (path) => {
          if (!path.node.optional && this.isPotentialNullAccess(path)) {
            riskAreas.push({
              file: 'current',
              name: `Property access at line ${path.node.loc?.start.line}`,
              level: 'low',
              reasons: ['Potential null/undefined access'],
              recommendations: ['Add null checks or use optional chaining']
            });
          }
        }
      });
    }

    return riskAreas;
  }

  /**
   * Calculate node complexity
   */
  private calculateNodeComplexity(node: any): number {
    let complexity = 1;

    const countComplexity = (n: any): void => {
      if (!n) return;

      if (t.isIfStatement(n)) complexity++;
      if (t.isConditionalExpression(n)) complexity++;
      if (t.isLogicalExpression(n) && (n.operator === '&&' || n.operator === '||')) complexity++;
      if (t.isForStatement(n) || t.isForInStatement(n) || t.isForOfStatement(n)) complexity++;
      if (t.isWhileStatement(n) || t.isDoWhileStatement(n)) complexity++;
      if (t.isSwitchCase(n)) complexity++;
      if (t.isCatchClause(n)) complexity++;

      // Recursively check children
      Object.values(n).forEach(child => {
        if (typeof child === 'object') {
          if (Array.isArray(child)) {
            child.forEach(countComplexity);
          } else {
            countComplexity(child);
          }
        }
      });
    };

    countComplexity(node);
    return complexity;
  }

  /**
   * Get node depth
   */
  private getNodeDepth(path: any): number {
    let depth = 0;
    let current = path;

    while (current && current.parentPath) {
      if (t.isBlockStatement(current.node) || t.isFunction(current.node)) {
        depth++;
      }
      current = current.parentPath;
    }

    return depth;
  }

  /**
   * Check if member expression might access null
   */
  private isPotentialNullAccess(path: any): boolean {
    const object = path.node.object;
    
    // Simple heuristic: identifier that might be null
    if (t.isIdentifier(object)) {
      const name = object.name;
      // Common patterns that might be null
      return name.includes('response') || 
             name.includes('result') || 
             name.includes('data') ||
             name.includes('error');
    }

    return false;
  }

  /**
   * Estimate testing effort
   */
  private estimateTestingEffort(
    complexity: ComplexityMetrics,
    riskAreas: RiskArea[]
  ): any {
    // Base hours calculation
    let hours = 0;
    
    // Time per function (avg 0.5 hour per function)
    hours += complexity.functions * 0.5;
    
    // Time per class (avg 2 hours per class)
    hours += complexity.classes * 2;
    
    // Additional time for complexity
    hours += complexity.cyclomatic * 0.1;
    
    // Additional time for risk areas
    hours += riskAreas.filter(r => r.level === 'critical').length * 2;
    hours += riskAreas.filter(r => r.level === 'high').length * 1;
    hours += riskAreas.filter(r => r.level === 'medium').length * 0.5;

    // Breakdown by test type
    const breakdown = {
      unit: Math.round(hours * 0.5),
      integration: Math.round(hours * 0.3),
      e2e: Math.round(hours * 0.1),
      performance: Math.round(hours * 0.05),
      security: Math.round(hours * 0.05)
    };

    // Confidence based on complexity
    let confidence: 'low' | 'medium' | 'high' = 'medium';
    if (complexity.cyclomatic > 20 || complexity.cognitive > 30) {
      confidence = 'low';
    } else if (complexity.cyclomatic < 10 && complexity.cognitive < 15) {
      confidence = 'high';
    }

    return {
      hours: Math.round(hours),
      confidence,
      breakdown
    };
  }

  /**
   * Extract functions from source code
   */
  public extractFunctions(sourceCode: string, language: string): any[] {
    if (language === 'typescript' || language === 'javascript') {
      const sourceFile = this.project.createSourceFile('temp.ts', sourceCode, { overwrite: true });
      const functions = sourceFile.getFunctions();
      const methods = sourceFile.getClasses().flatMap(c => c.getMethods());
      return [...functions, ...methods];
    }
    return [];
  }

  /**
   * Extract classes from source code
   */
  public extractClasses(sourceCode: string, language: string): any[] {
    if (language === 'typescript' || language === 'javascript') {
      const sourceFile = this.project.createSourceFile('temp.ts', sourceCode, { overwrite: true });
      return sourceFile.getClasses();
    }
    return [];
  }

  /**
   * Extract dependencies
   */
  public extractDependencies(sourceCode: string, language: string): string[] {
    const dependencies: string[] = [];

    if (language === 'typescript' || language === 'javascript') {
      const ast = parser.parse(sourceCode, {
        sourceType: 'module',
        plugins: ['typescript', 'jsx', 'decorators-legacy']
      });

      traverse(ast, {
        ImportDeclaration: (path) => {
          dependencies.push(path.node.source.value);
        },
        CallExpression: (path) => {
          if (t.isIdentifier(path.node.callee, { name: 'require' })) {
            const arg = path.node.arguments[0];
            if (t.isStringLiteral(arg)) {
              dependencies.push(arg.value);
            }
          }
        }
      });
    }

    return [...new Set(dependencies)];
  }

  /**
   * Extract test points (functions that need testing)
   */
  public extractTestPoints(sourceCode: string, language: string): any[] {
    const testPoints: any[] = [];

    if (language === 'typescript' || language === 'javascript') {
      const sourceFile = this.project.createSourceFile('temp.ts', sourceCode, { overwrite: true });
      
      // Extract exported functions
      const functions = sourceFile.getFunctions();
      for (const func of functions) {
        if (func.isExported()) {
          testPoints.push({
            type: 'function',
            name: func.getName(),
            parameters: func.getParameters().map(p => ({
              name: p.getName(),
              type: p.getType().getText(),
              optional: p.isOptional()
            })),
            returnType: func.getReturnType().getText()
          });
        }
      }

      // Extract exported classes and their methods
      const classes = sourceFile.getClasses();
      for (const cls of classes) {
        if (cls.isExported()) {
          testPoints.push({
            type: 'class',
            name: cls.getName(),
            methods: cls.getMethods().filter(m => !m.isPrivate()).map(m => ({
              name: m.getName(),
              parameters: m.getParameters().map(p => ({
                name: p.getName(),
                type: p.getType().getText(),
                optional: p.isOptional()
              })),
              returnType: m.getReturnType().getText()
            }))
          });
        }
      }
    }

    return testPoints;
  }
}
