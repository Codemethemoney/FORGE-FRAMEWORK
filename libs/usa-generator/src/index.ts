/**
 * @forge/usa-generator
 * Natural Language to US-A Contract Generator
 */

// Export parser components
export {
  NLParser,
  NLParserOptions,
  NLParseResult,
  ParsedIntent,
  ExtractedEntity,
  ExtractedMetric,
  ExtractedRequirement,
} from './parser/nl-parser';

// Export generator components
export {
  ContractGenerator,
  GeneratorOptions,
  GenerationResult,
} from './generator/contract-generator';

// Export template matching
export {
  TemplateMatcher,
  ContractTemplate,
  TemplateMatch,
} from './generator/template-matcher';

// Re-export contract types for convenience
export type {
  USAContract,
  USAContractMetadata,
  USAContractIntent,
  USAContractScope,
  USAContractAcceptanceCriteria,
  USAContractCompliance,
  USAContractExecution,
  USAContractGenerationRequest,
} from '@forge/usa-contracts';

/**
 * Quick generation helper function
 */
export async function generateContract(
  text: string,
  author: { name: string; email?: string },
  options?: Partial<GeneratorOptions>
): Promise<GenerationResult> {
  const generator = new ContractGenerator({
    author,
    ...options,
  });
  
  return generator.generate(text);
}

/**
 * Parse natural language helper
 */
export function parseNaturalLanguage(
  text: string,
  options?: NLParserOptions
): NLParseResult {
  const parser = new NLParser(options);
  return parser.parse(text);
}

/**
 * Find matching template helper
 */
export function findTemplate(text: string): TemplateMatch | null {
  const matcher = new TemplateMatcher();
  return matcher.getBestMatch(text);
}
