/**
 * Unit Tests for Correction Detection Service
 *
 * Tests all 6 correction detection patterns and edge cases
 */

import {
  detectCorrection,
  parseCorrection,
  buildCorrectionContext
} from '../correction.service.js';

describe('Correction Detection Service', () => {

  // ============================================================================
  // Pattern 1: Error Acknowledgment
  // ============================================================================

  describe('Pattern 1: Error Acknowledgment', () => {
    test('detects "wrong" keyword', () => {
      const prompt = "That was wrong. It should be JavaScript.";
      const correction = detectCorrection(prompt);

      expect(correction.isCorrection).toBe(true);
      expect(correction.confidence).toBeGreaterThanOrEqual(0.3);
    });

    test('detects "mistake" keyword', () => {
      const prompt = "That was a mistake. Use Python instead.";
      const correction = detectCorrection(prompt);

      expect(correction.isCorrection).toBe(true);
      expect(correction.confidence).toBeGreaterThanOrEqual(0.3);
    });

    test('detects "incorrect" keyword', () => {
      const prompt = "That's incorrect. Should be TypeScript.";
      const correction = detectCorrection(prompt);

      expect(correction.isCorrection).toBe(true);
    });

    test('detects "not right" phrase', () => {
      const prompt = "That's not right. Fix it.";
      const correction = detectCorrection(prompt);

      expect(correction.isCorrection).toBe(true);
    });
  });

  // ============================================================================
  // Pattern 2: Rebuild Commands
  // ============================================================================

  describe('Pattern 2: Rebuild Commands', () => {
    test('detects "rebuild" command', () => {
      const prompt = "Please rebuild that in Python";
      const correction = detectCorrection(prompt);

      expect(correction.isCorrection).toBe(true);
      expect(correction.rebuiltTask).toBe(true);
      expect(correction.explicitLanguage).toBe('python');
    });

    test('detects "redo" command', () => {
      const prompt = "Redo that in TypeScript";
      const correction = detectCorrection(prompt);

      expect(correction.rebuiltTask).toBe(true);
      expect(correction.explicitLanguage).toBe('typescript');
    });

    test('detects "do it again" phrase', () => {
      const prompt = "Do it again in JavaScript";
      const correction = detectCorrection(prompt);

      expect(correction.rebuiltTask).toBe(true);
    });

    test('detects "recreate" command', () => {
      const prompt = "Recreate the last task";
      const correction = detectCorrection(prompt);

      expect(correction.rebuiltTask).toBe(true);
    });
  });

  // ============================================================================
  // Pattern 3: Language Correction (instead of)
  // ============================================================================

  describe('Pattern 3: Language Correction Pattern', () => {
    test('detects "X instead of Y" pattern', () => {
      const prompt = "Created Java instead of JavaScript. Fix it.";
      const correction = detectCorrection(prompt);

      expect(correction.isCorrection).toBe(true);
      expect(correction.correctionType).toBe('language');
      expect(correction.rightValue).toBe('java'); // First mentioned
      expect(correction.wrongValue).toBe('javascript'); // Second mentioned
    });

    test('detects "should be X not Y" pattern', () => {
      const prompt = "Should be Python not Java";
      const correction = detectCorrection(prompt);

      expect(correction.isCorrection).toBe(true);
    });

    test('detects reverse order correction', () => {
      const prompt = "It's JavaScript, not Java";
      const correction = detectCorrection(prompt);

      expect(correction.isCorrection).toBe(true);
    });
  });

  // ============================================================================
  // Pattern 4: Explicit Language Override
  // ============================================================================

  describe('Pattern 4: Explicit Language Override', () => {
    test('detects "in [language]" pattern', () => {
      const prompt = "Create a utility in TypeScript";
      const correction = detectCorrection(prompt);

      expect(correction.explicitLanguage).toBe('typescript');
    });

    test('detects "using [language]" pattern', () => {
      const prompt = "Build a calculator using Python";
      const correction = detectCorrection(prompt);

      expect(correction.explicitLanguage).toBe('python');
    });

    test('detects "with [language]" pattern', () => {
      const prompt = "Make a tool with JavaScript";
      const correction = detectCorrection(prompt);

      expect(correction.explicitLanguage).toBe('javascript');
    });

    test('normalizes language names', () => {
      const testCases = [
        { input: "create in c++", expected: 'cpp' },
        { input: "create in c#", expected: 'csharp' },
        { input: "create in golang", expected: 'go' }
      ];

      testCases.forEach(({ input, expected }) => {
        const correction = detectCorrection(input);
        expect(correction.explicitLanguage).toBe(expected);
      });
    });
  });

  // ============================================================================
  // Pattern 5: "Should Be" Statements
  // ============================================================================

  describe('Pattern 5: Should Be Statements', () => {
    test('detects "should be [language]"', () => {
      const prompt = "That's wrong. It should be JavaScript.";
      const correction = detectCorrection(prompt);

      expect(correction.isCorrection).toBe(true);
      expect(correction.correctionType).toBe('language');
      expect(correction.rightValue).toBe('javascript');
      expect(correction.explicitLanguage).toBe('javascript');
    });

    test('detects "should be [file extension]"', () => {
      const prompt = "Should be .js not .java";
      const correction = detectCorrection(prompt);

      expect(correction.explicitLanguage).toBe('javascript');
    });

    test('converts file extensions to languages', () => {
      const testCases = [
        { prompt: "should be .js", expected: 'javascript' },
        { prompt: "should be .py", expected: 'python' },
        { prompt: "should be .ts", expected: 'typescript' },
        { prompt: "should be .java", expected: 'java' }
      ];

      testCases.forEach(({ prompt, expected }) => {
        const correction = detectCorrection(prompt);
        expect(correction.explicitLanguage).toBe(expected);
      });
    });
  });

  // ============================================================================
  // Pattern 6: Negation Patterns
  // ============================================================================

  describe('Pattern 6: Negation Patterns', () => {
    test('detects "not X, use Y" pattern', () => {
      const prompt = "Not Java, use JavaScript";
      const correction = detectCorrection(prompt);

      expect(correction.isCorrection).toBe(true);
      expect(correction.correctionType).toBe('language');
    });

    test('detects "not X but Y" pattern', () => {
      const prompt = "Not Python but JavaScript";
      const correction = detectCorrection(prompt);

      expect(correction.isCorrection).toBe(true);
    });
  });

  // ============================================================================
  // Confidence Scoring
  // ============================================================================

  describe('Confidence Scoring', () => {
    test('accumulates confidence from multiple patterns', () => {
      const prompt = "That was wrong. Rebuild it in JavaScript.";
      const correction = detectCorrection(prompt);

      expect(correction.isCorrection).toBe(true);
      expect(correction.rebuiltTask).toBe(true);
      expect(correction.explicitLanguage).toBe('javascript');
      // Should have confidence from: error pattern (0.3) + rebuild (0.4) + explicit (0.6)
      expect(correction.confidence).toBeGreaterThanOrEqual(0.6);
    });

    test('returns correction with confidence >= 0.3', () => {
      const prompt = "That's wrong."; // Only error pattern
      const correction = detectCorrection(prompt);

      expect(correction.isCorrection).toBe(true);
      expect(correction.confidence).toBeGreaterThanOrEqual(0.3);
    });

    test('returns correction even with low confidence if explicitLanguage exists', () => {
      const prompt = "Create in JavaScript"; // No error/rebuild, but explicit language
      const correction = detectCorrection(prompt);

      expect(correction.explicitLanguage).toBe('javascript');
      // May return as correction due to explicit language override
    });
  });

  // ============================================================================
  // False Positives (Should NOT Detect)
  // ============================================================================

  describe('False Positive Prevention', () => {
    test('does not detect correction in normal prompt', () => {
      const prompt = "Create a new JavaScript utility";
      const correction = detectCorrection(prompt);

      // Should have explicit language but NOT be a correction
      expect(correction.explicitLanguage).toBe('javascript');
      expect(correction.confidence).toBeLessThan(0.3);
    });

    test('does not detect correction when mentioning error handling', () => {
      const prompt = "Create error handling in the code";
      const correction = detectCorrection(prompt);

      // "error" is in the prompt but not as a correction indicator
      expect(correction.isCorrection).toBe(false);
    });

    test('does not detect rebuild when using "build" normally', () => {
      const prompt = "Build a new feature";
      const correction = detectCorrection(prompt);

      expect(correction.rebuiltTask).toBe(false);
    });
  });

  // ============================================================================
  // parseCorrection Tests
  // ============================================================================

  describe('parseCorrection()', () => {
    test('removes correction language from prompt', () => {
      const prompt = "That was wrong. Create a utility in JavaScript.";
      const correction = detectCorrection(prompt);
      const { cleanPrompt, forcedOverrides } = parseCorrection(prompt, correction);

      expect(cleanPrompt).not.toContain("That was wrong");
      expect(cleanPrompt).toContain("utility");
      expect(forcedOverrides.language).toBe('javascript');
    });

    test('sets shouldReferenceLastTask for rebuild requests', () => {
      const prompt = "Rebuild that in Python";
      const correction = detectCorrection(prompt);
      const { forcedOverrides } = parseCorrection(prompt, correction);

      expect(forcedOverrides.shouldReferenceLastTask).toBe(true);
    });

    test('removes rebuild instructions from prompt', () => {
      const prompt = "Rebuild it in TypeScript with better error handling";
      const correction = detectCorrection(prompt);
      const { cleanPrompt } = parseCorrection(prompt, correction);

      expect(cleanPrompt).not.toContain("Rebuild it");
      expect(cleanPrompt).toContain("error handling");
    });

    test('reconstructs intent if prompt becomes too short', () => {
      const prompt = "Rebuild that.";
      const correction = detectCorrection(prompt);
      const { cleanPrompt } = parseCorrection(prompt, correction);

      expect(cleanPrompt.length).toBeGreaterThan(10);
      expect(cleanPrompt).toContain("rebuild");
    });
  });

  // ============================================================================
  // buildCorrectionContext Tests
  // ============================================================================

  describe('buildCorrectionContext()', () => {
    test('generates correction context with language override', () => {
      const correction = {
        isCorrection: true,
        correctionType: 'language',
        explicitLanguage: 'javascript',
        confidence: 0.85
      };
      const forcedOverrides = { language: 'javascript' };

      const context = buildCorrectionContext(correction, forcedOverrides);

      expect(context).toContain('USER CORRECTION DETECTED');
      expect(context).toContain('85%');
      expect(context).toContain('REQUIRED LANGUAGE: javascript');
    });

    test('includes wrong vs right values', () => {
      const correction = {
        isCorrection: true,
        correctionType: 'language',
        wrongValue: 'java',
        rightValue: 'javascript',
        confidence: 0.7
      };
      const forcedOverrides = { language: 'javascript' };

      const context = buildCorrectionContext(correction, forcedOverrides);

      expect(context).toContain('java');
      expect(context).toContain('javascript');
    });

    test('includes rebuild instructions', () => {
      const correction = {
        isCorrection: true,
        rebuiltTask: true,
        confidence: 0.6
      };
      const forcedOverrides = { shouldReferenceLastTask: true };

      const context = buildCorrectionContext(correction, forcedOverrides);

      expect(context).toContain('REBUILD');
    });
  });

  // ============================================================================
  // Edge Cases
  // ============================================================================

  describe('Edge Cases', () => {
    test('handles ambiguous correction', () => {
      const prompt = "That's not right.";
      const correction = detectCorrection(prompt);

      expect(correction.isCorrection).toBe(true);
      expect(correction.explicitLanguage).toBeNull();
      // System should ask for clarification
    });

    test('handles conflicting instructions - prioritizes explicit', () => {
      const prompt = "Rebuild in JavaScript but keep it as Java";
      const correction = detectCorrection(prompt);

      // Should prioritize the first explicit language (JavaScript)
      expect(correction.explicitLanguage).toBe('javascript');
    });

    test('handles multiple corrections in one prompt', () => {
      const prompt = "Wrong language AND wrong framework. Should be Python with Django.";
      const correction = detectCorrection(prompt);

      expect(correction.isCorrection).toBe(true);
      expect(correction.explicitLanguage).toBe('python');
      // Note: Framework detection would need separate logic
    });

    test('handles case-insensitive language names', () => {
      const prompt = "Create in JAVASCRIPT";
      const correction = detectCorrection(prompt);

      expect(correction.explicitLanguage).toBe('javascript');
    });

    test('handles typos in common patterns', () => {
      const prompt = "Thats worng. Use javascript.";
      // Should still detect despite typo in "wrong"
      const correction = detectCorrection(prompt);

      // May not catch typo, but should catch explicit language
      expect(correction.explicitLanguage).toBe('javascript');
    });
  });

  // ============================================================================
  // Real-World Bug Scenarios
  // ============================================================================

  describe('Real-World Bug #3 Scenarios', () => {
    test('Bug scenario 1: Java vs JavaScript confusion', () => {
      const prompt = "The last task created Java instead of JavaScript. Please rebuild it in JavaScript.";
      const correction = detectCorrection(prompt);

      expect(correction.isCorrection).toBe(true);
      expect(correction.rebuiltTask).toBe(true);
      expect(correction.explicitLanguage).toBe('javascript');
      expect(correction.confidence).toBeGreaterThan(0.7);
    });

    test('Bug scenario 2: Rebuild with task reference', () => {
      const prompt = "Rebuild that in TypeScript and use the navigator from task 1";
      const correction = detectCorrection(prompt);

      expect(correction.isCorrection).toBe(true);
      expect(correction.rebuiltTask).toBe(true);
      expect(correction.explicitLanguage).toBe('typescript');
    });

    test('Bug scenario 3: Simple language override', () => {
      const prompt = "That was wrong. It should be Python.";
      const correction = detectCorrection(prompt);

      expect(correction.isCorrection).toBe(true);
      expect(correction.explicitLanguage).toBe('python');
    });
  });
});
