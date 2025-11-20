/**
 * Correction Detection Service
 *
 * Detects when users are correcting previous mistakes and extracts
 * the corrected values to override automatic detection.
 */

/**
 * Detects if the user is correcting a previous mistake
 * Returns correction intent and what should be corrected
 */
export function detectCorrection(prompt) {
  const correction = {
    isCorrection: false,
    correctionType: null,
    explicitLanguage: null,
    rebuiltTask: false,
    wrongValue: null,
    rightValue: null,
    confidence: 0
  };

  // Pattern 1: Explicit "wrong/mistake/error" language
  const errorPatterns = [
    /\b(wrong|incorrect|mistake|error|messed up|screwed up|not right|bad)\b/i,
    /\b(should have been|supposed to be|meant to be)\b/i,
    /\b(instead of|rather than|not)\b/i,
    /\b(no,|nope,|nah,)\s/i
  ];

  for (const pattern of errorPatterns) {
    if (pattern.test(prompt)) {
      correction.isCorrection = true;
      correction.confidence += 0.3;
      break;
    }
  }

  // Pattern 2: "rebuild/redo/retry/fix" commands
  const rebuildPatterns = [
    /\b(rebuild|redo|retry|recreate|regenerate|fix|correct|remake)\b/i,
    /\bdo (it|that|this) (again|over)\b/i,
    /\btry (again|that again|once more)\b/i,
    /\b(change|switch|convert) (it|that|this) to\b/i
  ];

  for (const pattern of rebuildPatterns) {
    if (pattern.test(prompt)) {
      correction.isCorrection = true;
      correction.rebuiltTask = true;
      correction.confidence += 0.4;
      break;
    }
  }

  // Pattern 3: Language correction detection (X instead of Y)
  const languageCorrectionPattern = /\b(c\+\+|c#|java|javascript|python|typescript|ruby|rust|go|golang|csharp)(?:\s|[,;.]).*\b(instead of|not|rather than|versus|vs)\s+(c\+\+|c#|java|javascript|python|typescript|ruby|rust|go|golang|csharp)(?:\s|$|[,;.])/i;

  const languageMatch = prompt.match(languageCorrectionPattern);
  if (languageMatch) {
    correction.isCorrection = true;
    correction.correctionType = 'language';
    correction.confidence += 0.5;

    // Pattern: "X instead of Y" or "X rather than Y"
    // X is what they DON'T want (WRONG), Y is what they DO want (RIGHT)
    // Example: "Java instead of JavaScript" means Java=WRONG, JavaScript=RIGHT
    let wrongLang = languageMatch[1].toLowerCase();  // First = wrong
    let rightLang = languageMatch[3].toLowerCase();  // After "instead of" = right

    // Normalize
    rightLang = normalizeLanguageName(rightLang);
    wrongLang = normalizeLanguageName(wrongLang);

    correction.rightValue = rightLang;
    correction.wrongValue = wrongLang;
  }

  // Pattern 4: Explicit language override (highest priority)
  // Note: Can't use \b after c++ or c# since +/# aren't word characters
  const explicitLanguagePatterns = [
    /\bin\s+(c\+\+|c#|javascript|java|python|typescript|ruby|rust|go|golang|csharp)(?:\s|$|[,;.])/i,
    /\busing\s+(c\+\+|c#|javascript|java|python|typescript|ruby|rust|go|golang|csharp)(?:\s|$|[,;.])/i,
    /\bwith\s+(c\+\+|c#|javascript|java|python|typescript|ruby|rust|go|golang|csharp)(?:\s|$|[,;.])/i,
    /\bas\s+(?:a\s+)?(c\+\+|c#|javascript|java|python|typescript|ruby|rust|go|golang|csharp)(?:\s|$|[,;.])/i,
    /\bto\s+(c\+\+|c#|javascript|java|python|typescript|ruby|rust|go|golang|csharp)(?:\s|$|[,;.])/i
  ];

  for (const pattern of explicitLanguagePatterns) {
    const match = prompt.match(pattern);
    if (match) {
      let lang = match[1].toLowerCase();
      lang = normalizeLanguageName(lang);

      correction.explicitLanguage = lang;
      correction.confidence += 0.6;

      // If there's also an error pattern, it's definitely a correction
      if (correction.isCorrection) {
        correction.correctionType = 'language';
        correction.rightValue = lang;
      }
      break;
    }
  }

  // Pattern 5: "should be X" statements
  const shouldBePattern = /\bshould\s+be\s+(c\+\+|c#|javascript|java|python|typescript|ruby|rust|go|golang|csharp|\.js|\.java|\.py|\.ts|\.jsx|\.tsx|\.rs|\.rb|\.go|\.cpp|\.cc|\.c)(?:\s|$|[,;.])/i;
  const shouldBeMatch = prompt.match(shouldBePattern);
  if (shouldBeMatch) {
    correction.isCorrection = true;
    correction.correctionType = 'language';
    correction.confidence += 0.7;

    let value = shouldBeMatch[1].toLowerCase();

    // Convert file extensions to languages
    if (value.startsWith('.')) {
      const extMap = {
        '.js': 'javascript',
        '.jsx': 'javascript',
        '.ts': 'typescript',
        '.tsx': 'typescript',
        '.py': 'python',
        '.java': 'java',
        '.rs': 'rust',
        '.rb': 'ruby',
        '.go': 'go'
      };
      value = extMap[value] || value;
    } else {
      value = normalizeLanguageName(value);
    }

    correction.rightValue = value;
    correction.explicitLanguage = value;
  }

  // Pattern 6: Negation patterns ("not X, Y")
  const negationPattern = /\b(not|no)\s+(java|javascript|python|typescript|ruby|rust|go|golang|c\+\+|c#)[,\s]+(use\s+)?(java|javascript|python|typescript|ruby|rust|go|golang|c\+\+|c#)/i;
  const negationMatch = prompt.match(negationPattern);
  if (negationMatch) {
    correction.isCorrection = true;
    correction.correctionType = 'language';
    correction.confidence += 0.6;

    let wrongLang = normalizeLanguageName(negationMatch[2].toLowerCase());
    let rightLang = normalizeLanguageName(negationMatch[4].toLowerCase());

    correction.wrongValue = wrongLang;
    correction.rightValue = rightLang;
    correction.explicitLanguage = rightLang;
  }

  // Cap confidence at 1.0 (100%)
  correction.confidence = Math.min(1.0, correction.confidence);

  // Only return as correction if confidence is high enough
  if (correction.confidence >= 0.3 || correction.explicitLanguage) {
    console.log(`[CORRECTION] Detected with confidence: ${correction.confidence.toFixed(2)}`);
    return correction;
  }

  return { ...correction, isCorrection: false };
}

/**
 * Normalizes language names to standard format
 */
function normalizeLanguageName(lang) {
  const normalizations = {
    'c++': 'cpp',
    'c#': 'csharp',
    'golang': 'go',
    'js': 'javascript',
    'ts': 'typescript',
    'py': 'python',
    'rb': 'ruby',
    'rs': 'rust'
  };

  return normalizations[lang] || lang;
}

/**
 * Extracts user intent from a correction prompt
 * Returns cleaned prompt without correction metadata
 */
export function parseCorrection(prompt, correction) {
  if (!correction.isCorrection) {
    return {
      cleanPrompt: prompt,
      forcedOverrides: {},
      shouldReferenceLastTask: false
    };
  }

  let cleanPrompt = prompt;
  const forcedOverrides = {};

  // If explicit language is stated, force it
  if (correction.explicitLanguage) {
    forcedOverrides.language = correction.explicitLanguage;
    console.log(`[CORRECTION] Language override: ${correction.explicitLanguage}`);
  }

  // If it's a rebuild request, reference the last task
  if (correction.rebuiltTask) {
    forcedOverrides.shouldReferenceLastTask = true;

    // Remove rebuild instructions from prompt
    cleanPrompt = cleanPrompt.replace(/\b(rebuild|redo|retry|recreate|regenerate|fix|correct|remake)\s+(it|that|this)\b/gi, '');
    cleanPrompt = cleanPrompt.replace(/\b(do it again|try again|try once more)\b/gi, '');
    cleanPrompt = cleanPrompt.replace(/\b(change|switch|convert) (it|that|this) to\b/gi, 'create in');
  }

  // Remove error acknowledgment phrases
  cleanPrompt = cleanPrompt.replace(/\b(the )?(last|previous) task (created|made|generated|produced|was)\b.*?\b(instead of|rather than|not)\b/gi, '');
  cleanPrompt = cleanPrompt.replace(/\bthat (was |is )?(wrong|incorrect|a mistake|an error|not right|bad)\b/gi, '');
  cleanPrompt = cleanPrompt.replace(/\b(no,|nope,|nah,)\s/gi, '');
  cleanPrompt = cleanPrompt.replace(/\b(should have been|supposed to be|meant to be)\b/gi, 'should be');

  // Remove "instead of X" phrases
  cleanPrompt = cleanPrompt.replace(/\binstead of\s+\w+/gi, '');
  cleanPrompt = cleanPrompt.replace(/\brather than\s+\w+/gi, '');
  cleanPrompt = cleanPrompt.replace(/\bnot\s+(java|javascript|python|typescript|ruby|rust|go)\b/gi, '');

  // Clean up extra whitespace and punctuation
  cleanPrompt = cleanPrompt.replace(/\s+/g, ' ').trim();
  cleanPrompt = cleanPrompt.replace(/^[,.\s]+/, '').trim();

  // If the cleaned prompt is too short or lost meaning, reconstruct intent
  if (cleanPrompt.length < 10 && correction.rebuiltTask) {
    cleanPrompt = "rebuild the previous task with the requested corrections";
  }

  // If prompt mentions "please" at the end with no content, add context
  if (cleanPrompt.match(/^(please|pls)\s*\.?$/i)) {
    cleanPrompt = "rebuild the previous task correctly";
    forcedOverrides.shouldReferenceLastTask = true;
  }

  console.log(`[CORRECTION] Clean prompt: "${cleanPrompt}"`);

  return {
    cleanPrompt,
    forcedOverrides
  };
}

/**
 * Builds correction instructions to inject into AI prompt
 */
export function buildCorrectionContext(correction, forcedOverrides) {
  if (!correction.isCorrection) {
    return '';
  }

  let contextText = '\n\n=== ⚠️  USER CORRECTION ===\n';
  contextText += 'IMPORTANT: The user is correcting a mistake from a previous attempt.\n';
  contextText += `Correction confidence: ${(correction.confidence * 100).toFixed(0)}%\n`;
  contextText += '\n';

  if (forcedOverrides.language) {
    contextText += `🔴 REQUIRED LANGUAGE: ${forcedOverrides.language}\n`;
    contextText += `You MUST use ${forcedOverrides.language} for ALL generated files.\n`;
    contextText += `DO NOT use any other language, even if mentioned elsewhere in the prompt.\n`;
    contextText += `This is a USER CORRECTION - they are fixing a mistake.\n`;
    contextText += '\n';
  }

  if (correction.wrongValue && correction.rightValue) {
    contextText += `❌ Previous attempt incorrectly used: ${correction.wrongValue}\n`;
    contextText += `✅ You MUST use: ${correction.rightValue}\n`;
    contextText += '\n';
  }

  if (correction.rebuiltTask) {
    contextText += '🔄 This is a REBUILD request - reference the previous task and correct it.\n';
    contextText += '\n';
  }

  contextText += 'USER CORRECTIONS HAVE HIGHEST PRIORITY - FOLLOW THEM EXACTLY.\n';
  contextText += '=== END USER CORRECTION ===\n\n';

  return contextText;
}

export default {
  detectCorrection,
  parseCorrection,
  buildCorrectionContext
};
