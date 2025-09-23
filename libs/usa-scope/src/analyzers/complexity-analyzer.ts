/**
 * Complexity Analyzer - Analyzes code complexity metrics
 */

import * as path from 'path';
import { ComplexityMetrics } from '../types';

export class ComplexityAnalyzer {
  /**
   * Analyze code complexity for a file
   */
  async analyze(content: string, filePath: string): Promise<ComplexityMetrics> {
    const ext = path.extname(filePath).toLowerCase();
    
    // Determine language and apply appropriate analyzer
    switch (ext) {
      case '.js':
      case '.jsx':
      case '.ts':
      case '.tsx':
        return this.analyzeJavaScriptTypeScript(content);
      case '.py':
        return this.analyzePython(content);
      case '.java':
        return this.analyzeJava(content);
      case '.go':
        return this.analyzeGo(content);
      default:
        return this.analyzeGeneric(content);
    }
  }

  /**
   * Analyze JavaScript/TypeScript complexity
   */
  private analyzeJavaScriptTypeScript(content: string): ComplexityMetrics {
    let cyclomatic = 1; // Start with 1 for the function itself
    let cognitive = 0;
    const lines = content.split('\n');
    let linesOfCode = 0;
    let linesOfComments = 0;
    let nestingLevel = 0;
    let maxNesting = 0;

    // Keywords that increase cyclomatic complexity
    const branchingKeywords = [
      'if', 'else if', 'switch', 'case', 'catch', 'for', 'while', 'do',
      '&&', '||', '?', '??'
    ];

    // Keywords that increase cognitive complexity
    const cognitiveKeywords = [
      'if', 'else if', 'else', 'switch', 'for', 'while', 'do', 'catch',
      'break', 'continue', 'return', 'throw'
    ];

    for (const line of lines) {
      const trimmed = line.trim();
      
      // Skip empty lines
      if (trimmed.length === 0) continue;
      
      // Count comments
      if (trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*')) {
        linesOfComments++;
        continue;
      }
      
      linesOfCode++;
      
      // Count opening and closing braces for nesting
      const openBraces = (trimmed.match(/{/g) || []).length;
      const closeBraces = (trimmed.match(/}/g) || []).length;
      nestingLevel += openBraces - closeBraces;
      maxNesting = Math.max(maxNesting, nestingLevel);
      
      // Check for branching keywords
      for (const keyword of branchingKeywords) {
        const regex = new RegExp(`\\b${keyword}\\b`, 'g');
        const matches = trimmed.match(regex);
        if (matches) {
          cyclomatic += matches.length;
        }
      }
      
      // Check for cognitive keywords
      for (const keyword of cognitiveKeywords) {
        const regex = new RegExp(`\\b${keyword}\\b`, 'g');
        const matches = trimmed.match(regex);
        if (matches) {
          cognitive += matches.length * (1 + Math.floor(nestingLevel / 2));
        }
      }
    }

    // Calculate Halstead metrics (simplified)
    const operators = this.countOperators(content);
    const operands = this.countOperands(content);
    const uniqueOperators = operators.unique;
    const uniqueOperands = operands.unique;
    const totalOperators = operators.total;
    const totalOperands = operands.total;
    
    const vocabulary = uniqueOperators + uniqueOperands;
    const length = totalOperators + totalOperands;
    const difficulty = (uniqueOperators / 2) * (totalOperands / uniqueOperands);
    const effort = difficulty * length;
    
    // Calculate maintainability index
    const maintainability = this.calculateMaintainabilityIndex(
      linesOfCode,
      cyclomatic,
      effort
    );

    return {
      cyclomatic,
      cognitive,
      halstead: {
        vocabulary,
        length,
        difficulty,
        effort
      },
      maintainability,
      linesOfCode,
      linesOfComments
    };
  }

  /**
   * Analyze Python complexity
   */
  private analyzePython(content: string): ComplexityMetrics {
    let cyclomatic = 1;
    let cognitive = 0;
    const lines = content.split('\n');
    let linesOfCode = 0;
    let linesOfComments = 0;
    let indentLevel = 0;

    const branchingKeywords = [
      'if', 'elif', 'else', 'for', 'while', 'except', 'and', 'or'
    ];

    for (const line of lines) {
      const trimmed = line.trim();
      
      if (trimmed.length === 0) continue;
      
      if (trimmed.startsWith('#')) {
        linesOfComments++;
        continue;
      }
      
      linesOfCode++;
      
      // Calculate indent level
      const leadingSpaces = line.match(/^(\s*)/)?.[1].length || 0;
      indentLevel = Math.floor(leadingSpaces / 4);
      
      for (const keyword of branchingKeywords) {
        if (trimmed.startsWith(keyword + ' ') || trimmed.startsWith(keyword + ':')) {
          cyclomatic++;
          cognitive += 1 + indentLevel;
        }
      }
    }

    const maintainability = this.calculateMaintainabilityIndex(linesOfCode, cyclomatic, 0);

    return {
      cyclomatic,
      cognitive,
      halstead: {
        vocabulary: 0,
        length: 0,
        difficulty: 0,
        effort: 0
      },
      maintainability,
      linesOfCode,
      linesOfComments
    };
  }

  /**
   * Analyze Java complexity
   */
  private analyzeJava(content: string): ComplexityMetrics {
    let cyclomatic = 1;
    let cognitive = 0;
    const lines = content.split('\n');
    let linesOfCode = 0;
    let linesOfComments = 0;
    let inBlockComment = false;

    const branchingKeywords = [
      'if', 'else if', 'switch', 'case', 'catch', 'for', 'while', 'do'
    ];

    for (const line of lines) {
      const trimmed = line.trim();
      
      if (trimmed.length === 0) continue;
      
      // Handle block comments
      if (trimmed.startsWith('/*')) {
        inBlockComment = true;
      }
      if (inBlockComment) {
        linesOfComments++;
        if (trimmed.endsWith('*/')) {
          inBlockComment = false;
        }
        continue;
      }
      
      // Handle line comments
      if (trimmed.startsWith('//')) {
        linesOfComments++;
        continue;
      }
      
      linesOfCode++;
      
      for (const keyword of branchingKeywords) {
        const regex = new RegExp(`\\b${keyword}\\b`, 'g');
        const matches = trimmed.match(regex);
        if (matches) {
          cyclomatic += matches.length;
          cognitive += matches.length;
        }
      }
    }

    const maintainability = this.calculateMaintainabilityIndex(linesOfCode, cyclomatic, 0);

    return {
      cyclomatic,
      cognitive,
      halstead: {
        vocabulary: 0,
        length: 0,
        difficulty: 0,
        effort: 0
      },
      maintainability,
      linesOfCode,
      linesOfComments
    };
  }

  /**
   * Analyze Go complexity
   */
  private analyzeGo(content: string): ComplexityMetrics {
    let cyclomatic = 1;
    let cognitive = 0;
    const lines = content.split('\n');
    let linesOfCode = 0;
    let linesOfComments = 0;
    let inBlockComment = false;

    const branchingKeywords = [
      'if', 'else if', 'switch', 'case', 'for', 'range'
    ];

    for (const line of lines) {
      const trimmed = line.trim();
      
      if (trimmed.length === 0) continue;
      
      // Handle block comments
      if (trimmed.startsWith('/*')) {
        inBlockComment = true;
      }
      if (inBlockComment) {
        linesOfComments++;
        if (trimmed.endsWith('*/')) {
          inBlockComment = false;
        }
        continue;
      }
      
      // Handle line comments
      if (trimmed.startsWith('//')) {
        linesOfComments++;
        continue;
      }
      
      linesOfCode++;
      
      for (const keyword of branchingKeywords) {
        if (trimmed.includes(keyword + ' ') || trimmed.includes(keyword + '{')) {
          cyclomatic++;
          cognitive++;
        }
      }
    }

    const maintainability = this.calculateMaintainabilityIndex(linesOfCode, cyclomatic, 0);

    return {
      cyclomatic,
      cognitive,
      halstead: {
        vocabulary: 0,
        length: 0,
        difficulty: 0,
        effort: 0
      },
      maintainability,
      linesOfCode,
      linesOfComments
    };
  }

  /**
   * Generic complexity analysis for unknown file types
   */
  private analyzeGeneric(content: string): ComplexityMetrics {
    const lines = content.split('\n');
    const linesOfCode = lines.filter(l => l.trim().length > 0).length;
    
    return {
      cyclomatic: 1,
      cognitive: 0,
      halstead: {
        vocabulary: 0,
        length: 0,
        difficulty: 0,
        effort: 0
      },
      maintainability: 100,
      linesOfCode,
      linesOfComments: 0
    };
  }

  /**
   * Count operators in code
   */
  private countOperators(content: string): { unique: number; total: number } {
    const operators = [
      '+', '-', '*', '/', '%', '=', '==', '!=', '===', '!==',
      '<', '>', '<=', '>=', '&&', '||', '!', '&', '|', '^',
      '<<', '>>', '>>>', '~', '?', ':', '++', '--', '+=', '-=',
      '*=', '/=', '%=', '&=', '|=', '^=', '<<=', '>>=', '>>>='
    ];
    
    const found = new Map<string, number>();
    
    for (const op of operators) {
      const regex = new RegExp(op.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g');
      const matches = content.match(regex);
      if (matches) {
        found.set(op, matches.length);
      }
    }
    
    const unique = found.size;
    const total = Array.from(found.values()).reduce((sum, count) => sum + count, 0);
    
    return { unique, total };
  }

  /**
   * Count operands in code
   */
  private countOperands(content: string): { unique: number; total: number } {
    // Simple heuristic: count identifiers and literals
    const identifierRegex = /\b[a-zA-Z_][a-zA-Z0-9_]*\b/g;
    const numberRegex = /\b\d+(\.\d+)?\b/g;
    const stringRegex = /(['"`])(?:(?=(\\?))\2.)*?\1/g;
    
    const identifiers = content.match(identifierRegex) || [];
    const numbers = content.match(numberRegex) || [];
    const strings = content.match(stringRegex) || [];
    
    const allOperands = [...identifiers, ...numbers, ...strings];
    const unique = new Set(allOperands).size;
    const total = allOperands.length;
    
    return { unique, total };
  }

  /**
   * Calculate maintainability index
   * Based on the formula: MI = 171 - 5.2 * ln(V) - 0.23 * CC - 16.2 * ln(LOC)
   */
  private calculateMaintainabilityIndex(
    linesOfCode: number,
    cyclomaticComplexity: number,
    halsteadVolume: number
  ): number {
    if (linesOfCode === 0) return 100;
    
    const volume = halsteadVolume > 0 ? halsteadVolume : linesOfCode * 10;
    const mi = 171 - 
      5.2 * Math.log(volume) - 
      0.23 * cyclomaticComplexity - 
      16.2 * Math.log(linesOfCode);
    
    // Normalize to 0-100 scale
    return Math.max(0, Math.min(100, mi));
  }
}
