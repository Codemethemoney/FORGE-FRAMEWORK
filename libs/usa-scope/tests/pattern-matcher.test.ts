/**
 * Pattern Matcher Tests
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { PatternMatcher } from '../src/patterns/pattern-matcher';

describe('PatternMatcher', () => {
  let matcher: PatternMatcher;

  beforeEach(() => {
    matcher = new PatternMatcher();
  });

  describe('match', () => {
    it('should match glob patterns', () => {
      const files = [
        'src/index.ts',
        'src/utils.ts',
        'src/components/Button.tsx',
        'tests/index.test.ts',
        'docs/readme.md'
      ];

      const result = matcher.match(files, 'src/**/*.ts');
      
      expect(result.matches).toContain('src/index.ts');
      expect(result.matches).toContain('src/utils.ts');
      expect(result.matches).not.toContain('src/components/Button.tsx');
      expect(result.excluded).toContain('tests/index.test.ts');
    });

    it('should match exact patterns', () => {
      const files = ['index.ts', 'main.ts', 'test.ts'];
      const result = matcher.match(files, 'index.ts');
      
      expect(result.matches).toHaveLength(1);
      expect(result.matches[0]).toBe('index.ts');
      expect(result.excluded).toHaveLength(2);
    });

    it('should match regex patterns', () => {
      const files = ['test1.ts', 'test2.ts', 'main.ts', 'test.spec.ts'];
      const result = matcher.match(files, '/test\\d+\\.ts/');
      
      expect(result.matches).toContain('test1.ts');
      expect(result.matches).toContain('test2.ts');
      expect(result.matches).not.toContain('main.ts');
    });

    it('should match multiple patterns', () => {
      const files = ['index.ts', 'main.js', 'style.css', 'test.ts'];
      const result = matcher.match(files, '*.ts,*.js');
      
      expect(result.matches).toContain('index.ts');
      expect(result.matches).toContain('main.js');
      expect(result.matches).toContain('test.ts');
      expect(result.matches).not.toContain('style.css');
    });

    it('should calculate confidence score', () => {
      const files = ['a.ts', 'b.ts', 'c.ts', 'd.ts', 'e.ts'];
      
      // Very broad pattern - low confidence
      const broadResult = matcher.match(files, '*');
      expect(broadResult.confidence).toBeLessThan(0.7);
      
      // Specific pattern - higher confidence
      const specificResult = matcher.match(files, 'a.ts');
      expect(specificResult.confidence).toBeGreaterThan(0.7);
    });

    it('should track performance metrics', () => {
      const files = new Array(100).fill(0).map((_, i) => `file${i}.ts`);
      const result = matcher.match(files, '*.ts');
      
      expect(result.performance.filesScanned).toBe(100);
      expect(result.performance.duration).toBeGreaterThanOrEqual(0);
    });
  });

  describe('matchesPattern', () => {
    it('should match glob patterns correctly', () => {
      expect(matcher.matchesPattern('src/index.ts', 'src/*.ts')).toBe(true);
      expect(matcher.matchesPattern('src/utils/helper.ts', 'src/*.ts')).toBe(false);
      expect(matcher.matchesPattern('src/utils/helper.ts', 'src/**/*.ts')).toBe(true);
    });

    it('should match exact patterns', () => {
      expect(matcher.matchesPattern('index.ts', 'index.ts')).toBe(true);
      expect(matcher.matchesPattern('index.ts', 'main.ts')).toBe(false);
    });

    it('should match substring patterns', () => {
      expect(matcher.matchesPattern('src/components/Button.tsx', 'Button')).toBe(true);
      expect(matcher.matchesPattern('src/components/Button.tsx', 'Modal')).toBe(false);
    });
  });

  describe('expand', () => {
    it('should expand brace patterns', () => {
      const expanded = matcher.expand('{src,tests,docs}/*.ts');
      
      expect(expanded).toContain('src/*.ts');
      expect(expanded).toContain('tests/*.ts');
      expect(expanded).toContain('docs/*.ts');
    });

    it('should handle nested braces', () => {
      const expanded = matcher.expand('src/{components,utils}/{*.ts,*.tsx}');
      
      expect(expanded).toContain('src/components/*.ts');
      expect(expanded).toContain('src/components/*.tsx');
      expect(expanded).toContain('src/utils/*.ts');
      expect(expanded).toContain('src/utils/*.tsx');
    });
  });

  describe('isValidPattern', () => {
    it('should validate glob patterns', () => {
      expect(matcher.isValidPattern('**/*.ts')).toBe(true);
      expect(matcher.isValidPattern('src/**/*.{ts,tsx}')).toBe(true);
    });

    it('should validate regex patterns', () => {
      expect(matcher.isValidPattern('/^test.*\\.ts$/')).toBe(true);
      expect(matcher.isValidPattern('/[invalid regex/')).toBe(false);
    });
  });

  describe('getPatternType', () => {
    it('should identify glob patterns', () => {
      expect(matcher.getPatternType('**/*.ts')).toBe('glob');
      expect(matcher.getPatternType('src/*.js')).toBe('glob');
    });

    it('should identify regex patterns', () => {
      expect(matcher.getPatternType('/^test.*/')).toBe('regex');
    });

    it('should identify multiple patterns', () => {
      expect(matcher.getPatternType('*.ts,*.js')).toBe('multiple');
    });

    it('should identify exact patterns', () => {
      expect(matcher.getPatternType('index.ts')).toBe('exact');
    });
  });

  describe('createPattern', () => {
    it('should create pattern from file list', () => {
      const files = [
        'src/components/Button.tsx',
        'src/components/Modal.tsx',
        'src/components/Form.tsx'
      ];

      const pattern = matcher.createPattern(files);
      expect(pattern).toContain('src/components/');
      expect(pattern).toContain('.tsx');
    });

    it('should handle mixed file types', () => {
      const files = [
        'src/index.ts',
        'src/style.css',
        'src/main.js'
      ];

      const pattern = matcher.createPattern(files);
      expect(pattern).toContain('src/');
      expect(pattern).toContain('**/*');
    });

    it('should handle single file', () => {
      const files = ['src/index.ts'];
      const pattern = matcher.createPattern(files);
      expect(pattern).toBe('src/index.ts');
    });

    it('should handle empty list', () => {
      const pattern = matcher.createPattern([]);
      expect(pattern).toBe('');
    });
  });

  describe('caching', () => {
    it('should cache pattern matches', () => {
      const files = ['a.ts', 'b.ts', 'c.ts'];
      const pattern = '*.ts';

      // First call - computes result
      const result1 = matcher.match(files, pattern);
      
      // Second call - should return cached result
      const result2 = matcher.match(files, pattern);
      
      expect(result1).toEqual(result2);
    });

    it('should clear cache', () => {
      const files = ['a.ts', 'b.ts'];
      matcher.match(files, '*.ts');
      
      matcher.clearCache();
      
      // After clearing, should compute again
      const result = matcher.match(files, '*.ts');
      expect(result).toBeDefined();
    });
  });
});
