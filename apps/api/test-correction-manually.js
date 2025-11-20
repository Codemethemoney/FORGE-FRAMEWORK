/**
 * Manual Test Runner for Correction Detection
 */

import { detectCorrection, parseCorrection, buildCorrectionContext } from './src/services/correction.service.js';
import colors from 'colors';

console.log(colors.cyan.bold('\n=== CORRECTION DETECTION MANUAL TESTS ===\n'));

const tests = [
  {
    name: 'Bug #3 Scenario: Java vs JavaScript correction',
    prompt: 'The last task created Java instead of JavaScript. Please rebuild it in JavaScript.',
    expected: {
      isCorrection: true,
      rebuiltTask: true,
      explicitLanguage: 'javascript',
      minConfidence: 0.7
    }
  },
  {
    name: 'Simple "wrong" detection',
    prompt: 'That was wrong. It should be JavaScript.',
    expected: {
      isCorrection: true,
      explicitLanguage: 'javascript',
      minConfidence: 0.3
    }
  },
  {
    name: 'Rebuild command with language',
    prompt: 'Rebuild that in TypeScript',
    expected: {
      isCorrection: true,
      rebuiltTask: true,
      explicitLanguage: 'typescript'
    }
  },
  {
    name: 'Explicit language override (not a correction)',
    prompt: 'Create a utility in Python',
    expected: {
      explicitLanguage: 'python'
      // Note: May not be flagged as correction due to low confidence
    }
  },
  {
    name: 'False positive test: Normal prompt',
    prompt: 'Create a new JavaScript utility',
    expected: {
      // Note: "JavaScript utility" doesn't match "in/using/with JavaScript" patterns
      // This is correct - prevents false positives for normal prompts
      explicitLanguage: null,
      isCorrection: false // Should NOT be detected as correction
    }
  },
  {
    name: 'Complex correction with task reference',
    prompt: 'No, the last task created Java instead of JavaScript. Please rebuild it in JavaScript and use the navigator from task 1.',
    expected: {
      isCorrection: true,
      rebuiltTask: true,
      explicitLanguage: 'javascript'
    }
  },
  {
    name: 'Language normalization: C++',
    prompt: 'Rebuild in c++',
    expected: {
      explicitLanguage: 'cpp'
    }
  },
  {
    name: 'File extension to language conversion',
    prompt: 'Should be .js not .java',
    expected: {
      isCorrection: true,
      explicitLanguage: 'javascript'
    }
  }
];

let passed = 0;
let failed = 0;

tests.forEach((test, index) => {
  console.log(colors.yellow(`\nTest ${index + 1}: ${test.name}`));
  console.log(colors.gray(`Prompt: "${test.prompt}"`));

  const correction = detectCorrection(test.prompt);
  const { cleanPrompt, forcedOverrides } = parseCorrection(test.prompt, correction);

  console.log(colors.blue('Detection Result:'));
  console.log(`  isCorrection: ${correction.isCorrection}`);
  console.log(`  correctionType: ${correction.correctionType}`);
  console.log(`  explicitLanguage: ${correction.explicitLanguage}`);
  console.log(`  rebuiltTask: ${correction.rebuiltTask}`);
  console.log(`  confidence: ${correction.confidence}`);
  console.log(`  wrongValue: ${correction.wrongValue}`);
  console.log(`  rightValue: ${correction.rightValue}`);

  console.log(colors.blue('Parse Result:'));
  console.log(`  cleanPrompt: "${cleanPrompt}"`);
  console.log(`  forcedOverrides:`, forcedOverrides);

  // Validate expectations
  let testPassed = true;
  const failures = [];

  if (test.expected.isCorrection !== undefined && correction.isCorrection !== test.expected.isCorrection) {
    testPassed = false;
    failures.push(`Expected isCorrection=${test.expected.isCorrection}, got ${correction.isCorrection}`);
  }

  if (test.expected.rebuiltTask !== undefined && correction.rebuiltTask !== test.expected.rebuiltTask) {
    testPassed = false;
    failures.push(`Expected rebuiltTask=${test.expected.rebuiltTask}, got ${correction.rebuiltTask}`);
  }

  if (test.expected.explicitLanguage !== undefined && correction.explicitLanguage !== test.expected.explicitLanguage) {
    testPassed = false;
    failures.push(`Expected explicitLanguage="${test.expected.explicitLanguage}", got "${correction.explicitLanguage}"`);
  }

  if (test.expected.minConfidence !== undefined && correction.confidence < test.expected.minConfidence) {
    testPassed = false;
    failures.push(`Expected confidence >= ${test.expected.minConfidence}, got ${correction.confidence}`);
  }

  if (testPassed) {
    console.log(colors.green('✓ PASS'));
    passed++;
  } else {
    console.log(colors.red('✗ FAIL'));
    failures.forEach(f => console.log(colors.red(`  - ${f}`)));
    failed++;
  }

  // Show correction context for correction tests
  if (correction.isCorrection) {
    console.log(colors.magenta('\nCorrection Context (would be sent to AI):'));
    const context = buildCorrectionContext(correction, forcedOverrides);
    console.log(colors.gray(context));
  }
});

console.log(colors.cyan.bold('\n=== TEST SUMMARY ==='));
console.log(colors.green(`Passed: ${passed}/${tests.length}`));
console.log(colors.red(`Failed: ${failed}/${tests.length}`));

if (failed === 0) {
  console.log(colors.green.bold('\n✓ ALL TESTS PASSED!\n'));
  process.exit(0);
} else {
  console.log(colors.red.bold('\n✗ SOME TESTS FAILED\n'));
  process.exit(1);
}
