/**
 * Scope Boundary Calculator - Main Implementation
 * Precisely calculates and enforces file/directory scope boundaries
 */

import { glob } from 'glob';
import { minimatch } from 'minimatch';
import * as path from 'path';
import * as fs from 'fs/promises';
import ignore from 'ignore';
import {
  ScopeAnalysis,
  ScopeItem,
  ScopeBoundary,
  ScopeStatistics,
  ScopeViolation,
  ScopeContext,
  PatternMatch,
  ComplexityMetrics
} from './types';
import { USAContract, ContractScope } from '@forge/usa-contracts';
import { DiffAnalyzer } from './analyzers/diff-analyzer';
import { ComplexityAnalyzer } from './analyzers/complexity-analyzer';
import { PatternMatcher } from './patterns/pattern-matcher';
import { BoundaryEnforcer } from './boundaries/boundary-enforcer';
import { GitAnalyzer } from './analyzers/git-analyzer';

export class ScopeCalculator {
  private context: ScopeContext;
  private diffAnalyzer: DiffAnalyzer;
  private complexityAnalyzer: ComplexityAnalyzer;
  private patternMatcher: PatternMatcher;
  private boundaryEnforcer: BoundaryEnforcer;
  private gitAnalyzer: GitAnalyzer;
  private ignorer: ReturnType<typeof ignore>;
  private cache: Map<string, any> = new Map();

  constructor(context: ScopeContext) {
    this.context = context;
    this.diffAnalyzer = new DiffAnalyzer(context);
    this.complexityAnalyzer = new ComplexityAnalyzer();
    this.patternMatcher = new PatternMatcher();
    this.boundaryEnforcer = new BoundaryEnforcer();
    this.gitAnalyzer = new GitAnalyzer(context);
    this.ignorer = ignore();
    
    // Setup default ignore patterns
    const defaultIgnorePatterns = [
      'node_modules/**',
      '.git/**',
      '*.log',
      '.DS_Store',
      'dist/**',
      'build/**',
      'coverage/**',
      '.next/**',
      '.cache/**'
    ];
    
    this.ignorer.add([...defaultIgnorePatterns, ...(context.ignorePatterns || [])]);
  }

  /**
   * Calculate complete scope analysis for a contract
   */
  async calculate(contract: USAContract): Promise<ScopeAnalysis> {
    const startTime = performance.now();
    const scope = contract.scope;
    const boundary = scope.boundary;

    try {
      // Collect all files in scope
      const included = await this.collectIncludedFiles(scope);
      const excluded = await this.collectExcludedFiles(scope);

      // Filter out ignored files
      const filteredIncluded = this.filterIgnored(included);
      const filteredExcluded = this.filterIgnored(excluded);

      // Remove excluded files from included
      const finalIncluded = this.applyExclusions(filteredIncluded, filteredExcluded);

      // Calculate statistics
      const statistics = await this.calculateStatistics(finalIncluded);

      // Check for violations
      const violations = await this.checkViolations(
        finalIncluded,
        boundary,
        statistics
      );

      // Get git analysis if available
      const gitAnalysis = await this.gitAnalyzer.analyze();

      // Calculate confidence score
      const confidence = this.calculateConfidence(
        finalIncluded,
        violations,
        statistics
      );

      // Generate recommendations
      const recommendations = this.generateRecommendations(
        violations,
        statistics,
        boundary
      );

      const duration = performance.now() - startTime;
      console.log(`Scope calculation completed in ${duration.toFixed(2)}ms`);

      return {
        included: finalIncluded,
        excluded: filteredExcluded,
        boundary,
        statistics,
        violations,
        confidence,
        recommendations,
        gitAnalysis
      };
    } catch (error) {
      console.error('Scope calculation failed:', error);
      throw error;
    }
  }

  /**
   * Collect all included files based on scope definition
   */
  private async collectIncludedFiles(scope: ContractScope): Promise<ScopeItem[]> {
    const items: ScopeItem[] = [];
    const processedPaths = new Set<string>();

    for (const inclusion of scope.included) {
      if (inclusion.type === 'pattern') {
        const matches = await this.matchPattern(inclusion.path);
        for (const match of matches) {
          const relativePath = path.relative(this.context.workingDirectory, match);
          if (!processedPaths.has(relativePath)) {
            processedPaths.add(relativePath);
            const stat = await fs.stat(match);
            items.push({
              path: relativePath,
              type: 'file',
              reason: `Matched pattern: ${inclusion.path}`,
              matched: true,
              size: stat.size,
              lastModified: stat.mtime.getTime()
            });
          }
        }
      } else {
        const fullPath = path.join(this.context.workingDirectory, inclusion.path);
        const exists = await this.pathExists(fullPath);
        
        if (exists) {
          const stat = await fs.stat(fullPath);
          const relativePath = inclusion.path;
          
          if (!processedPaths.has(relativePath)) {
            processedPaths.add(relativePath);
            items.push({
              path: relativePath,
              type: stat.isDirectory() ? 'directory' : 'file',
              reason: inclusion.reason,
              matched: true,
              size: stat.size,
              lastModified: stat.mtime.getTime()
            });

            // If directory, collect all files within
            if (stat.isDirectory()) {
              const dirFiles = await this.collectDirectoryFiles(inclusion.path);
              for (const file of dirFiles) {
                if (!processedPaths.has(file.path)) {
                  processedPaths.add(file.path);
                  items.push(file);
                }
              }
            }
          }
        }
      }
    }

    return items;
  }

  /**
   * Collect all excluded files
   */
  private async collectExcludedFiles(scope: ContractScope): Promise<ScopeItem[]> {
    const items: ScopeItem[] = [];

    for (const exclusion of scope.excluded) {
      if (exclusion.type === 'pattern') {
        const matches = await this.matchPattern(exclusion.path);
        for (const match of matches) {
          items.push({
            path: path.relative(this.context.workingDirectory, match),
            type: 'file',
            reason: `Excluded by pattern: ${exclusion.path}`
          });
        }
      } else {
        items.push({
          path: exclusion.path,
          type: exclusion.type,
          reason: exclusion.reason
        });
      }
    }

    return items;
  }

  /**
   * Match files against a pattern
   */
  private async matchPattern(pattern: string): Promise<string[]> {
    const cacheKey = `pattern:${pattern}`;
    if (this.context.cacheEnabled && this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey);
    }

    const globPattern = path.join(this.context.workingDirectory, pattern);
    try {
      const matches = await glob(globPattern, {
        dot: this.context.includeHidden,
        follow: this.context.followSymlinks
      });
      
      if (this.context.cacheEnabled) {
        this.cache.set(cacheKey, matches);
      }
      
      return matches;
    } catch (error) {
      console.warn(`Pattern matching failed for ${pattern}:`, error);
      return [];
    }
  }

  /**
   * Collect all files within a directory
   */
  private async collectDirectoryFiles(dir: string): Promise<ScopeItem[]> {
    const fullPath = path.join(this.context.workingDirectory, dir);
    const pattern = path.join(fullPath, '**/*');
    
    const files = await glob(pattern, {
      nodir: true,
      dot: this.context.includeHidden,
      follow: this.context.followSymlinks
    });

    const items: ScopeItem[] = [];
    for (const file of files) {
      const stat = await fs.stat(file);
      items.push({
        path: path.relative(this.context.workingDirectory, file),
        type: 'file',
        reason: `Contained in directory: ${dir}`,
        matched: true,
        size: stat.size,
        lastModified: stat.mtime.getTime()
      });
    }

    return items;
  }

  /**
   * Filter out ignored files
   */
  private filterIgnored(items: ScopeItem[]): ScopeItem[] {
    return items.filter(item => {
      const relativePath = item.path;
      return !this.ignorer.ignores(relativePath);
    });
  }

  /**
   * Remove excluded files from included list
   */
  private applyExclusions(included: ScopeItem[], excluded: ScopeItem[]): ScopeItem[] {
    const excludedPaths = new Set(excluded.map(e => e.path));
    return included.filter(item => !excludedPaths.has(item.path));
  }

  /**
   * Calculate statistics for the scope
   */
  private async calculateStatistics(items: ScopeItem[]): Promise<ScopeStatistics> {
    const stats: ScopeStatistics = {
      totalFiles: 0,
      totalLines: 0,
      totalSize: 0,
      fileTypes: {},
      complexity: 0,
      depth: 0,
      averageFileSize: 0,
      largestFile: undefined,
      mostComplexFile: undefined
    };

    const fileItems = items.filter(item => item.type === 'file');
    stats.totalFiles = fileItems.length;

    let largestSize = 0;
    let highestComplexity = 0;

    for (const item of fileItems) {
      const fullPath = path.join(this.context.workingDirectory, item.path);
      
      try {
        const fileStat = await fs.stat(fullPath);
        stats.totalSize += fileStat.size;

        // Track largest file
        if (fileStat.size > largestSize) {
          largestSize = fileStat.size;
          stats.largestFile = item.path;
        }

        // Count file types
        const ext = path.extname(item.path).toLowerCase() || '.no-extension';
        stats.fileTypes[ext] = (stats.fileTypes[ext] || 0) + 1;

        // Calculate depth
        const depth = item.path.split(path.sep).length;
        stats.depth = Math.max(stats.depth, depth);

        // Count lines and complexity for text files
        if (this.isTextFile(item.path)) {
          const content = await fs.readFile(fullPath, 'utf-8');
          const lines = content.split('\n').length;
          stats.totalLines += lines;

          // Calculate complexity for source files
          if (this.isSourceFile(item.path)) {
            const complexity = await this.complexityAnalyzer.analyze(content, item.path);
            stats.complexity += complexity.cyclomatic;
            
            if (complexity.cyclomatic > highestComplexity) {
              highestComplexity = complexity.cyclomatic;
              stats.mostComplexFile = item.path;
            }
          }
        }
      } catch (error) {
        console.warn(`Failed to analyze ${item.path}:`, error);
      }
    }

    stats.averageFileSize = stats.totalFiles > 0 ? stats.totalSize / stats.totalFiles : 0;

    return stats;
  }

  /**
   * Check for boundary violations
   */
  private async checkViolations(
    items: ScopeItem[],
    boundary: ScopeBoundary,
    statistics: ScopeStatistics
  ): Promise<ScopeViolation[]> {
    const violations: ScopeViolation[] = [];

    // Check file count
    if (statistics.totalFiles > boundary.maxFiles) {
      violations.push({
        type: 'boundary',
        severity: 'error',
        message: `File count (${statistics.totalFiles}) exceeds maximum (${boundary.maxFiles})`,
        actualValue: statistics.totalFiles,
        expectedValue: boundary.maxFiles,
        suggestion: 'Consider splitting into multiple contracts or increasing the boundary limit'
      });
    }

    // Check line count
    if (statistics.totalLines > boundary.maxLines) {
      violations.push({
        type: 'boundary',
        severity: 'error',
        message: `Total lines (${statistics.totalLines}) exceeds maximum (${boundary.maxLines})`,
        actualValue: statistics.totalLines,
        expectedValue: boundary.maxLines,
        suggestion: 'Reduce scope or increase line limit'
      });
    }

    // Check total size
    if (statistics.totalSize > boundary.maxSize) {
      violations.push({
        type: 'size',
        severity: 'error',
        message: `Total size (${(statistics.totalSize / 1024 / 1024).toFixed(2)}MB) exceeds maximum (${(boundary.maxSize / 1024 / 1024).toFixed(2)}MB)`,
        actualValue: statistics.totalSize,
        expectedValue: boundary.maxSize,
        suggestion: 'Remove large files or binary assets from scope'
      });
    }

    // Check complexity
    if (statistics.complexity > boundary.maxComplexity) {
      violations.push({
        type: 'complexity',
        severity: 'warning',
        message: `Total complexity (${statistics.complexity}) exceeds maximum (${boundary.maxComplexity})`,
        path: statistics.mostComplexFile,
        actualValue: statistics.complexity,
        expectedValue: boundary.maxComplexity,
        suggestion: 'Refactor complex code before making changes'
      });
    }

    // Check depth
    if (boundary.maxDepth && statistics.depth > boundary.maxDepth) {
      violations.push({
        type: 'depth',
        severity: 'warning',
        message: `Directory depth (${statistics.depth}) exceeds maximum (${boundary.maxDepth})`,
        actualValue: statistics.depth,
        expectedValue: boundary.maxDepth,
        suggestion: 'Flatten directory structure or adjust depth limit'
      });
    }

    // Check forbidden patterns
    if (boundary.forbiddenPatterns) {
      for (const pattern of boundary.forbiddenPatterns) {
        const matches = items.filter(item => minimatch(item.path, pattern));
        if (matches.length > 0) {
          violations.push({
            type: 'pattern',
            severity: 'error',
            message: `Forbidden pattern "${pattern}" matched ${matches.length} file(s)`,
            path: matches[0].path,
            suggestion: 'Remove files matching forbidden patterns from scope'
          });
        }
      }
    }

    return violations;
  }

  /**
   * Calculate confidence score
   */
  private calculateConfidence(
    items: ScopeItem[],
    violations: ScopeViolation[],
    statistics: ScopeStatistics
  ): number {
    let confidence = 1.0;

    // Reduce confidence for violations
    const errorCount = violations.filter(v => v.severity === 'error').length;
    const warningCount = violations.filter(v => v.severity === 'warning').length;
    confidence -= errorCount * 0.15;
    confidence -= warningCount * 0.05;

    // Reduce confidence for large scopes
    if (statistics.totalFiles > 100) {
      confidence -= 0.1;
    }
    if (statistics.totalLines > 10000) {
      confidence -= 0.1;
    }

    // Reduce confidence for high complexity
    if (statistics.complexity > 100) {
      confidence -= 0.1;
    }

    return Math.max(0, Math.min(1, confidence));
  }

  /**
   * Generate recommendations based on analysis
   */
  private generateRecommendations(
    violations: ScopeViolation[],
    statistics: ScopeStatistics,
    boundary: ScopeBoundary
  ): string[] {
    const recommendations: string[] = [];

    if (violations.length > 0) {
      recommendations.push(`Address ${violations.length} violation(s) before proceeding`);
    }

    if (statistics.totalFiles > boundary.maxFiles * 0.8) {
      recommendations.push('Scope is approaching file count limit - consider splitting into smaller changes');
    }

    if (statistics.complexity > boundary.maxComplexity * 0.8) {
      recommendations.push('High complexity detected - consider refactoring before changes');
    }

    const jsFiles = statistics.fileTypes['.js'] || 0;
    const tsFiles = statistics.fileTypes['.ts'] || 0;
    if (jsFiles > 0 && tsFiles > 0) {
      recommendations.push('Mixed JavaScript/TypeScript files - consider standardizing');
    }

    if (statistics.averageFileSize > 50000) {
      recommendations.push('Large average file size - consider breaking down large files');
    }

    return recommendations;
  }

  /**
   * Check if a file is a text file
   */
  private isTextFile(filePath: string): boolean {
    const textExtensions = [
      '.txt', '.md', '.js', '.ts', '.jsx', '.tsx', '.json', '.yaml', '.yml',
      '.html', '.css', '.scss', '.sass', '.less', '.xml', '.sh', '.bash',
      '.py', '.rb', '.go', '.rs', '.java', '.c', '.cpp', '.h', '.hpp'
    ];
    const ext = path.extname(filePath).toLowerCase();
    return textExtensions.includes(ext);
  }

  /**
   * Check if a file is a source code file
   */
  private isSourceFile(filePath: string): boolean {
    const sourceExtensions = [
      '.js', '.ts', '.jsx', '.tsx', '.py', '.rb', '.go', '.rs', 
      '.java', '.c', '.cpp', '.cs', '.php', '.swift', '.kt'
    ];
    const ext = path.extname(filePath).toLowerCase();
    return sourceExtensions.includes(ext);
  }

  /**
   * Check if a path exists
   */
  private async pathExists(filePath: string): Promise<boolean> {
    try {
      await fs.access(filePath);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Clear cache
   */
  clearCache(): void {
    this.cache.clear();
  }
}
