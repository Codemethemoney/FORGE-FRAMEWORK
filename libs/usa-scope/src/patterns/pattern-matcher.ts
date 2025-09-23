/**
 * Pattern Matcher - Advanced pattern matching for file paths
 */

import { minimatch } from 'minimatch';
import * as micromatch from 'micromatch';
import * as path from 'path';
import { PatternMatch } from '../types';

export class PatternMatcher {
  private cache: Map<string, PatternMatch> = new Map();

  /**
   * Match files against a pattern with detailed results
   */
  match(files: string[], pattern: string): PatternMatch {
    const cacheKey = `${pattern}:${files.length}`;
    
    if (this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey)!;
    }

    const startTime = performance.now();
    const matches: string[] = [];
    const excluded: string[] = [];
    
    // Normalize pattern
    const normalizedPattern = this.normalizePattern(pattern);
    
    // Check each file
    for (const file of files) {
      if (this.matchesPattern(file, normalizedPattern)) {
        matches.push(file);
      } else {
        excluded.push(file);
      }
    }
    
    const duration = performance.now() - startTime;
    
    // Calculate confidence based on pattern specificity
    const confidence = this.calculatePatternConfidence(pattern, matches.length, files.length);
    
    const result: PatternMatch = {
      pattern,
      matches,
      excluded,
      confidence,
      performance: {
        duration,
        filesScanned: files.length
      }
    };
    
    this.cache.set(cacheKey, result);
    return result;
  }

  /**
   * Match multiple patterns
   */
  matchMultiple(files: string[], patterns: string[]): PatternMatch[] {
    return patterns.map(pattern => this.match(files, pattern));
  }

  /**
   * Check if a file matches a pattern
   */
  matchesPattern(file: string, pattern: string): boolean {
    // Try different matching strategies
    if (pattern.includes('**') || pattern.includes('*')) {
      // Glob pattern
      return minimatch(file, pattern, { dot: true });
    } else if (pattern.startsWith('/') && pattern.endsWith('/')) {
      // Regex pattern
      try {
        const regex = new RegExp(pattern.slice(1, -1));
        return regex.test(file);
      } catch {
        return false;
      }
    } else if (pattern.includes(',')) {
      // Multiple patterns
      const subpatterns = pattern.split(',').map(p => p.trim());
      return subpatterns.some(p => this.matchesPattern(file, p));
    } else {
      // Exact match or substring
      return file === pattern || file.includes(pattern);
    }
  }

  /**
   * Expand a pattern to all possible matches
   */
  expand(pattern: string, basePath: string = ''): string[] {
    const expanded: string[] = [];
    
    if (pattern.includes('{')) {
      // Brace expansion
      const bracePattern = pattern.match(/{([^}]+)}/);
      if (bracePattern) {
        const options = bracePattern[1].split(',');
        for (const option of options) {
          const expandedPattern = pattern.replace(bracePattern[0], option.trim());
          expanded.push(...this.expand(expandedPattern, basePath));
        }
      }
    } else {
      expanded.push(path.join(basePath, pattern));
    }
    
    return expanded;
  }

  /**
   * Check if a pattern is valid
   */
  isValidPattern(pattern: string): boolean {
    try {
      // Test minimatch
      minimatch('test', pattern);
      
      // Test regex if applicable
      if (pattern.startsWith('/') && pattern.endsWith('/')) {
        new RegExp(pattern.slice(1, -1));
      }
      
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Get pattern type
   */
  getPatternType(pattern: string): 'glob' | 'regex' | 'exact' | 'multiple' {
    if (pattern.includes('**') || pattern.includes('*')) {
      return 'glob';
    } else if (pattern.startsWith('/') && pattern.endsWith('/')) {
      return 'regex';
    } else if (pattern.includes(',')) {
      return 'multiple';
    } else {
      return 'exact';
    }
  }

  /**
   * Normalize a pattern for consistent matching
   */
  private normalizePattern(pattern: string): string {
    // Remove leading/trailing whitespace
    let normalized = pattern.trim();
    
    // Convert Windows paths to Unix
    normalized = normalized.replace(/\\/g, '/');
    
    // Remove duplicate slashes
    normalized = normalized.replace(/\/+/g, '/');
    
    // Remove trailing slash unless it's a directory pattern
    if (normalized.endsWith('/') && !normalized.endsWith('*/')) {
      normalized = normalized.slice(0, -1);
    }
    
    return normalized;
  }

  /**
   * Calculate confidence score for a pattern match
   */
  private calculatePatternConfidence(
    pattern: string,
    matchCount: number,
    totalCount: number
  ): number {
    let confidence = 1.0;
    
    // Reduce confidence for overly broad patterns
    if (pattern === '**/*' || pattern === '*') {
      confidence *= 0.5;
    }
    
    // Reduce confidence for patterns matching too many files
    const matchRatio = matchCount / totalCount;
    if (matchRatio > 0.8) {
      confidence *= 0.7;
    } else if (matchRatio < 0.01) {
      confidence *= 0.8;
    }
    
    // Increase confidence for specific patterns
    if (pattern.includes('/') && !pattern.includes('*')) {
      confidence *= 1.2;
    }
    
    // Increase confidence for file extension patterns
    if (pattern.match(/\.\w+$/)) {
      confidence *= 1.1;
    }
    
    return Math.min(1.0, Math.max(0.1, confidence));
  }

  /**
   * Create pattern from file list
   */
  createPattern(files: string[]): string {
    if (files.length === 0) return '';
    if (files.length === 1) return files[0];
    
    // Find common prefix
    const prefix = this.findCommonPrefix(files);
    
    // Find common suffix
    const suffix = this.findCommonSuffix(files);
    
    // Check if all files have the same extension
    const extensions = files.map(f => path.extname(f));
    const uniqueExtensions = new Set(extensions);
    
    if (uniqueExtensions.size === 1 && prefix) {
      return `${prefix}**/*${extensions[0]}`;
    } else if (prefix && suffix) {
      return `${prefix}**${suffix}`;
    } else if (prefix) {
      return `${prefix}**/*`;
    } else {
      return '**/*';
    }
  }

  /**
   * Find common prefix among files
   */
  private findCommonPrefix(files: string[]): string {
    if (files.length === 0) return '';
    
    let prefix = files[0];
    
    for (let i = 1; i < files.length; i++) {
      const file = files[i];
      let j = 0;
      
      while (j < prefix.length && j < file.length && prefix[j] === file[j]) {
        j++;
      }
      
      prefix = prefix.slice(0, j);
      
      if (prefix.length === 0) break;
    }
    
    // Trim to last directory separator
    const lastSep = prefix.lastIndexOf('/');
    if (lastSep > 0) {
      prefix = prefix.slice(0, lastSep + 1);
    }
    
    return prefix;
  }

  /**
   * Find common suffix among files
   */
  private findCommonSuffix(files: string[]): string {
    if (files.length === 0) return '';
    
    const reversed = files.map(f => f.split('').reverse().join(''));
    const reversedPrefix = this.findCommonPrefix(reversed);
    
    return reversedPrefix.split('').reverse().join('');
  }

  /**
   * Clear pattern cache
   */
  clearCache(): void {
    this.cache.clear();
  }
}
