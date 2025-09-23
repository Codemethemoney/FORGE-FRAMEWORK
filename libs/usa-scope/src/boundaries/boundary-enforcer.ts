/**
 * Boundary Enforcer - Enforces scope boundaries and constraints
 */

import * as path from 'path';
import { 
  ScopeBoundary, 
  ScopeItem, 
  ScopeViolation,
  ScopeStatistics 
} from '../types';

export class BoundaryEnforcer {
  /**
   * Check if items are within boundary constraints
   */
  enforce(
    items: ScopeItem[],
    boundary: ScopeBoundary,
    statistics: ScopeStatistics
  ): {
    valid: boolean;
    violations: ScopeViolation[];
    suggestions: string[];
  } {
    const violations: ScopeViolation[] = [];
    const suggestions: string[] = [];

    // Check file count boundary
    if (items.length > boundary.maxFiles) {
      violations.push({
        type: 'boundary',
        severity: 'error',
        message: `Scope contains ${items.length} files, exceeding maximum of ${boundary.maxFiles}`,
        actualValue: items.length,
        expectedValue: boundary.maxFiles,
        suggestion: 'Reduce scope or split into multiple contracts'
      });
      suggestions.push(`Consider limiting scope to ${boundary.maxFiles} most important files`);
    }

    // Check line count boundary
    if (statistics.totalLines > boundary.maxLines) {
      violations.push({
        type: 'boundary',
        severity: 'error',
        message: `Total lines (${statistics.totalLines}) exceeds maximum (${boundary.maxLines})`,
        actualValue: statistics.totalLines,
        expectedValue: boundary.maxLines,
        suggestion: 'Focus on smaller code sections'
      });
      suggestions.push('Break down large changes into smaller, incremental updates');
    }

    // Check size boundary
    if (statistics.totalSize > boundary.maxSize) {
      const sizeMB = (statistics.totalSize / 1024 / 1024).toFixed(2);
      const maxSizeMB = (boundary.maxSize / 1024 / 1024).toFixed(2);
      violations.push({
        type: 'size',
        severity: 'error',
        message: `Total size (${sizeMB}MB) exceeds maximum (${maxSizeMB}MB)`,
        actualValue: statistics.totalSize,
        expectedValue: boundary.maxSize,
        suggestion: 'Exclude large binary files or assets'
      });
      
      if (statistics.largestFile) {
        suggestions.push(`Largest file is ${statistics.largestFile} - consider excluding it`);
      }
    }

    // Check complexity boundary
    if (statistics.complexity > boundary.maxComplexity) {
      violations.push({
        type: 'complexity',
        severity: 'warning',
        message: `Cyclomatic complexity (${statistics.complexity}) exceeds maximum (${boundary.maxComplexity})`,
        actualValue: statistics.complexity,
        expectedValue: boundary.maxComplexity,
        path: statistics.mostComplexFile,
        suggestion: 'Refactor complex code before making changes'
      });
      
      if (statistics.mostComplexFile) {
        suggestions.push(`Most complex file: ${statistics.mostComplexFile} - consider refactoring first`);
      }
    }

    // Check depth boundary
    if (boundary.maxDepth && statistics.depth > boundary.maxDepth) {
      violations.push({
        type: 'depth',
        severity: 'warning',
        message: `Directory depth (${statistics.depth}) exceeds maximum (${boundary.maxDepth})`,
        actualValue: statistics.depth,
        expectedValue: boundary.maxDepth,
        suggestion: 'Flatten directory structure or adjust scope'
      });
      suggestions.push('Consider reorganizing deeply nested directories');
    }

    // Check allowed extensions
    if (boundary.allowedExtensions && boundary.allowedExtensions.length > 0) {
      const disallowedFiles = items.filter(item => {
        if (item.type !== 'file') return false;
        const ext = path.extname(item.path).toLowerCase();
        return !boundary.allowedExtensions!.includes(ext);
      });

      if (disallowedFiles.length > 0) {
        violations.push({
          type: 'pattern',
          severity: 'error',
          message: `Found ${disallowedFiles.length} files with disallowed extensions`,
          path: disallowedFiles[0].path,
          suggestion: `Only these extensions are allowed: ${boundary.allowedExtensions.join(', ')}`
        });
        suggestions.push(`Remove files with extensions not in: ${boundary.allowedExtensions.join(', ')}`);
      }
    }

    // Check forbidden patterns
    if (boundary.forbiddenPatterns && boundary.forbiddenPatterns.length > 0) {
      for (const pattern of boundary.forbiddenPatterns) {
        const matchingFiles = this.matchPattern(items, pattern);
        
        if (matchingFiles.length > 0) {
          violations.push({
            type: 'pattern',
            severity: 'error',
            message: `Forbidden pattern "${pattern}" matched ${matchingFiles.length} file(s)`,
            path: matchingFiles[0],
            suggestion: 'Remove or exclude files matching forbidden patterns'
          });
          suggestions.push(`Exclude files matching: ${pattern}`);
        }
      }
    }

    // Check for suspicious patterns in strict mode
    if (boundary.strictMode) {
      const suspiciousPatterns = this.checkSuspiciousPatterns(items);
      
      for (const suspicious of suspiciousPatterns) {
        violations.push({
          type: 'pattern',
          severity: 'warning',
          message: suspicious.message,
          path: suspicious.file,
          suggestion: suspicious.suggestion
        });
      }
    }

    return {
      valid: violations.filter(v => v.severity === 'error').length === 0,
      violations,
      suggestions
    };
  }

  /**
   * Check if scope can be expanded
   */
  canExpand(
    current: ScopeItem[],
    additional: ScopeItem[],
    boundary: ScopeBoundary,
    currentStats: ScopeStatistics
  ): boolean {
    // Check file count
    if (current.length + additional.length > boundary.maxFiles) {
      return false;
    }

    // Estimate additional lines (rough estimate)
    const avgLinesPerFile = currentStats.totalLines / Math.max(1, current.length);
    const estimatedAdditionalLines = additional.length * avgLinesPerFile;
    
    if (currentStats.totalLines + estimatedAdditionalLines > boundary.maxLines) {
      return false;
    }

    // Estimate additional size
    const avgSizePerFile = currentStats.totalSize / Math.max(1, current.length);
    const estimatedAdditionalSize = additional.length * avgSizePerFile;
    
    if (currentStats.totalSize + estimatedAdditionalSize > boundary.maxSize) {
      return false;
    }

    return true;
  }

  /**
   * Suggest optimal boundary based on current scope
   */
  suggestBoundary(
    items: ScopeItem[],
    statistics: ScopeStatistics
  ): ScopeBoundary {
    // Add 20% buffer to current values
    const buffer = 1.2;
    
    return {
      maxFiles: Math.ceil(items.length * buffer),
      maxLines: Math.ceil(statistics.totalLines * buffer),
      maxSize: Math.ceil(statistics.totalSize * buffer),
      maxComplexity: Math.ceil(statistics.complexity * buffer),
      maxDepth: statistics.depth + 2,
      strictMode: false
    };
  }

  /**
   * Calculate boundary utilization percentage
   */
  calculateUtilization(
    statistics: ScopeStatistics,
    boundary: ScopeBoundary
  ): {
    files: number;
    lines: number;
    size: number;
    complexity: number;
    overall: number;
  } {
    const fileUtilization = (statistics.totalFiles / boundary.maxFiles) * 100;
    const lineUtilization = (statistics.totalLines / boundary.maxLines) * 100;
    const sizeUtilization = (statistics.totalSize / boundary.maxSize) * 100;
    const complexityUtilization = (statistics.complexity / boundary.maxComplexity) * 100;
    
    const overall = (fileUtilization + lineUtilization + sizeUtilization + complexityUtilization) / 4;
    
    return {
      files: Math.min(100, fileUtilization),
      lines: Math.min(100, lineUtilization),
      size: Math.min(100, sizeUtilization),
      complexity: Math.min(100, complexityUtilization),
      overall: Math.min(100, overall)
    };
  }

  /**
   * Match files against a pattern
   */
  private matchPattern(items: ScopeItem[], pattern: string): string[] {
    const matches: string[] = [];
    const regex = this.patternToRegex(pattern);
    
    for (const item of items) {
      if (regex.test(item.path)) {
        matches.push(item.path);
      }
    }
    
    return matches;
  }

  /**
   * Convert pattern to regex
   */
  private patternToRegex(pattern: string): RegExp {
    // Convert glob pattern to regex
    let regexStr = pattern
      .replace(/[.+^${}()|[\]\\]/g, '\\$&') // Escape special chars
      .replace(/\*/g, '.*')  // * matches any characters
      .replace(/\?/g, '.');  // ? matches single character
    
    return new RegExp(`^${regexStr}$`);
  }

  /**
   * Check for suspicious patterns in strict mode
   */
  private checkSuspiciousPatterns(items: ScopeItem[]): Array<{
    file: string;
    message: string;
    suggestion: string;
  }> {
    const suspicious: Array<{ file: string; message: string; suggestion: string }> = [];
    
    for (const item of items) {
      if (item.type !== 'file') continue;
      
      // Check for temporary files
      if (item.path.includes('.tmp') || item.path.includes('.temp')) {
        suspicious.push({
          file: item.path,
          message: 'Temporary file detected in scope',
          suggestion: 'Exclude temporary files from scope'
        });
      }
      
      // Check for build artifacts
      if (item.path.includes('/dist/') || item.path.includes('/build/')) {
        suspicious.push({
          file: item.path,
          message: 'Build artifact detected in scope',
          suggestion: 'Exclude build outputs from scope'
        });
      }
      
      // Check for package files
      if (item.path.includes('node_modules/') || item.path.includes('vendor/')) {
        suspicious.push({
          file: item.path,
          message: 'Package/dependency file detected in scope',
          suggestion: 'Exclude third-party dependencies from scope'
        });
      }
      
      // Check for sensitive files
      if (item.path.includes('.env') || item.path.includes('secrets') || item.path.includes('credentials')) {
        suspicious.push({
          file: item.path,
          message: 'Potentially sensitive file detected',
          suggestion: 'Review and exclude sensitive configuration files'
        });
      }
    }
    
    return suspicious;
  }

  /**
   * Validate boundary configuration
   */
  validateBoundaryConfig(boundary: ScopeBoundary): {
    valid: boolean;
    errors: string[];
  } {
    const errors: string[] = [];
    
    if (boundary.maxFiles <= 0) {
      errors.push('maxFiles must be greater than 0');
    }
    
    if (boundary.maxLines <= 0) {
      errors.push('maxLines must be greater than 0');
    }
    
    if (boundary.maxSize <= 0) {
      errors.push('maxSize must be greater than 0');
    }
    
    if (boundary.maxComplexity <= 0) {
      errors.push('maxComplexity must be greater than 0');
    }
    
    if (boundary.maxDepth && boundary.maxDepth <= 0) {
      errors.push('maxDepth must be greater than 0');
    }
    
    if (boundary.forbiddenPatterns) {
      for (const pattern of boundary.forbiddenPatterns) {
        try {
          this.patternToRegex(pattern);
        } catch {
          errors.push(`Invalid forbidden pattern: ${pattern}`);
        }
      }
    }
    
    return {
      valid: errors.length === 0,
      errors
    };
  }
}
