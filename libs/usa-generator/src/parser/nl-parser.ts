/**
 * Natural Language Parser
 * Extracts intents, entities, and requirements from natural language text
 */

import * as natural from 'natural';
import nlp from 'compromise';
import * as chrono from 'chrono-node';

/**
 * Parsed intent from natural language
 */
export interface ParsedIntent {
  type: 'problem' | 'solution' | 'requirement' | 'metric' | 'scope';
  confidence: number;
  text: string;
  keywords: string[];
  sentiment?: 'positive' | 'negative' | 'neutral';
}

/**
 * Extracted entity from text
 */
export interface ExtractedEntity {
  type: 'file' | 'directory' | 'component' | 'system' | 'person' | 'technology' | 'metric';
  value: string;
  context: string;
  position: {
    start: number;
    end: number;
  };
  confidence: number;
}

/**
 * Extracted metric from text
 */
export interface ExtractedMetric {
  name: string;
  current?: string | number;
  target?: string | number;
  unit?: string;
  comparison?: 'increase' | 'decrease' | 'maintain' | 'achieve';
  confidence: number;
}

/**
 * Extracted requirement
 */
export interface ExtractedRequirement {
  text: string;
  type: 'functional' | 'non-functional' | 'constraint' | 'assumption';
  priority?: 'must' | 'should' | 'could' | 'wont';
  testable: boolean;
  entities: ExtractedEntity[];
}

/**
 * NLP parsing result
 */
export interface NLParseResult {
  intents: ParsedIntent[];
  entities: ExtractedEntity[];
  metrics: ExtractedMetric[];
  requirements: ExtractedRequirement[];
  dates: Date[];
  sentiment: {
    score: number;
    label: 'positive' | 'negative' | 'neutral';
  };
  summary: string;
  keywords: string[];
  technicalTerms: string[];
}

/**
 * NL Parser options
 */
export interface NLParserOptions {
  /** Extract dates from text (default: true) */
  extractDates?: boolean;
  /** Perform sentiment analysis (default: true) */
  analyzeSentiment?: boolean;
  /** Extract technical terms (default: true) */
  extractTechnicalTerms?: boolean;
  /** Minimum confidence threshold (default: 0.5) */
  minConfidence?: number;
  /** Custom entity patterns */
  customPatterns?: Record<string, RegExp>;
  /** Domain-specific vocabulary */
  domainVocabulary?: string[];
}

/**
 * Natural Language Parser Class
 */
export class NLParser {
  private tokenizer: natural.WordTokenizer;
  private sentenceTokenizer: natural.SentenceTokenizer;
  private tfidf: natural.TfIdf;
  private classifier: natural.BayesClassifier;
  private sentimentAnalyzer: natural.SentimentAnalyzer;
  private options: Required<NLParserOptions>;
  
  // Pattern definitions for entity extraction
  private patterns = {
    file: /(?:file|script|module|component)s?\s+(?:called|named|like)?\s*["`']?([a-zA-Z0-9_.-]+\.[a-z]{2,4})["`']?/gi,
    filePath: /(?:(?:src|lib|test|spec|app|public|private|assets)\/)?(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_.-]+\.[a-z]{2,4}/g,
    directory: /(?:folder|directory|package|module)s?\s+(?:called|named|like)?\s*["`']?([a-zA-Z0-9_/-]+)["`']?/gi,
    component: /(?:component|service|controller|model|view|middleware|handler)s?\s+(?:called|named|like)?\s*["`']?([A-Z][a-zA-Z0-9]+)["`']?/gi,
    system: /(?:system|platform|application|service|API|database|server)s?\s+(?:called|named|like)?\s*["`']?([a-zA-Z0-9_-]+)["`']?/gi,
    percentage: /(\d+(?:\.\d+)?)\s*%/g,
    number: /\b(\d+(?:\.\d+)?)\s*(ms|seconds?|minutes?|hours?|days?|MB|GB|KB|bytes?)?\b/gi,
    technology: /\b(React|Vue|Angular|Node\.?js|TypeScript|JavaScript|Python|Go|Rust|Java|C\+\+|C#|Docker|Kubernetes|AWS|Azure|GCP|MongoDB|PostgreSQL|MySQL|Redis|GraphQL|REST|gRPC)\b/gi,
  };
  
  // Intent keywords
  private intentKeywords = {
    problem: ['issue', 'problem', 'bug', 'error', 'failure', 'broken', 'wrong', 'incorrect', 'slow', 'crash', 'leak', 'missing', 'unable', 'cannot', 'fails', 'doesn\'t work'],
    solution: ['fix', 'solve', 'implement', 'add', 'create', 'build', 'develop', 'improve', 'optimize', 'enhance', 'refactor', 'update', 'upgrade', 'migrate'],
    requirement: ['must', 'should', 'shall', 'need', 'require', 'want', 'expect', 'have to', 'necessary', 'essential', 'critical', 'important'],
    metric: ['performance', 'latency', 'throughput', 'speed', 'memory', 'cpu', 'usage', 'rate', 'percentage', 'coverage', 'uptime', 'availability', 'response time'],
    scope: ['include', 'exclude', 'within', 'outside', 'only', 'except', 'specific', 'all', 'none', 'files', 'directories', 'modules', 'packages'],
  };

  constructor(options: NLParserOptions = {}) {
    this.options = {
      extractDates: options.extractDates ?? true,
      analyzeSentiment: options.analyzeSentiment ?? true,
      extractTechnicalTerms: options.extractTechnicalTerms ?? true,
      minConfidence: options.minConfidence ?? 0.5,
      customPatterns: options.customPatterns ?? {},
      domainVocabulary: options.domainVocabulary ?? [],
    };
    
    // Merge custom patterns
    if (this.options.customPatterns) {
      this.patterns = { ...this.patterns, ...this.options.customPatterns };
    }
    
    // Initialize NLP tools
    this.tokenizer = new natural.WordTokenizer();
    this.sentenceTokenizer = new natural.SentenceTokenizer();
    this.tfidf = new natural.TfIdf();
    this.classifier = new natural.BayesClassifier();
    this.sentimentAnalyzer = new natural.SentimentAnalyzer('English', natural.PorterStemmer, 'afinn');
    
    // Train classifier for intent recognition
    this.trainIntentClassifier();
  }
  
  /**
   * Train the intent classifier
   */
  private trainIntentClassifier(): void {
    // Problem statements
    this.classifier.addDocument('the system crashes when processing large files', 'problem');
    this.classifier.addDocument('memory leak causing out of memory errors', 'problem');
    this.classifier.addDocument('performance degradation under load', 'problem');
    this.classifier.addDocument('users cannot login to the application', 'problem');
    this.classifier.addDocument('the API returns incorrect data', 'problem');
    
    // Solution statements
    this.classifier.addDocument('implement caching to improve performance', 'solution');
    this.classifier.addDocument('add authentication using OAuth', 'solution');
    this.classifier.addDocument('refactor the database queries for better efficiency', 'solution');
    this.classifier.addDocument('create a new dashboard for analytics', 'solution');
    this.classifier.addDocument('optimize the algorithm to reduce complexity', 'solution');
    
    // Requirement statements
    this.classifier.addDocument('the system must handle 1000 concurrent users', 'requirement');
    this.classifier.addDocument('response time should be under 200ms', 'requirement');
    this.classifier.addDocument('all data must be encrypted at rest', 'requirement');
    this.classifier.addDocument('the application shall support multiple languages', 'requirement');
    this.classifier.addDocument('need to maintain 99.9% uptime', 'requirement');
    
    // Metric statements
    this.classifier.addDocument('improve response time from 500ms to 100ms', 'metric');
    this.classifier.addDocument('reduce memory usage by 50%', 'metric');
    this.classifier.addDocument('achieve 95% code coverage', 'metric');
    this.classifier.addDocument('increase throughput to 10000 requests per second', 'metric');
    
    // Scope statements
    this.classifier.addDocument('include all files in the src directory', 'scope');
    this.classifier.addDocument('exclude test files from the analysis', 'scope');
    this.classifier.addDocument('only typescript files should be processed', 'scope');
    this.classifier.addDocument('focus on the authentication module', 'scope');
    
    this.classifier.train();
  }
  
  /**
   * Parse natural language text
   */
  public parse(text: string): NLParseResult {
    const doc = nlp(text);
    
    // Extract intents
    const intents = this.extractIntents(text);
    
    // Extract entities
    const entities = this.extractEntities(text);
    
    // Extract metrics
    const metrics = this.extractMetrics(text);
    
    // Extract requirements
    const requirements = this.extractRequirements(text);
    
    // Extract dates if enabled
    const dates = this.options.extractDates ? this.extractDates(text) : [];
    
    // Analyze sentiment if enabled
    const sentiment = this.options.analyzeSentiment 
      ? this.analyzeSentiment(text)
      : { score: 0, label: 'neutral' as const };
    
    // Generate summary
    const summary = this.generateSummary(text);
    
    // Extract keywords
    const keywords = this.extractKeywords(text);
    
    // Extract technical terms if enabled
    const technicalTerms = this.options.extractTechnicalTerms
      ? this.extractTechnicalTerms(text)
      : [];
    
    return {
      intents,
      entities,
      metrics,
      requirements,
      dates,
      sentiment,
      summary,
      keywords,
      technicalTerms,
    };
  }
  
  /**
   * Extract intents from text
   */
  private extractIntents(text: string): ParsedIntent[] {
    const intents: ParsedIntent[] = [];
    const sentences = this.sentenceTokenizer.tokenize(text);
    
    sentences.forEach(sentence => {
      // Classify the sentence
      const classifications = this.classifier.getClassifications(sentence);
      const topClass = classifications[0];
      
      if (topClass.value > this.options.minConfidence) {
        const intent: ParsedIntent = {
          type: topClass.label as ParsedIntent['type'],
          confidence: topClass.value,
          text: sentence,
          keywords: this.findIntentKeywords(sentence, topClass.label),
        };
        
        // Analyze sentiment for this sentence
        if (this.options.analyzeSentiment) {
          const sentimentScore = this.sentimentAnalyzer.getSentiment(this.tokenizer.tokenize(sentence));
          intent.sentiment = sentimentScore > 0.1 ? 'positive' : sentimentScore < -0.1 ? 'negative' : 'neutral';
        }
        
        intents.push(intent);
      }
    });
    
    return intents;
  }
  
  /**
   * Find intent keywords in text
   */
  private findIntentKeywords(text: string, intentType: string): string[] {
    const keywords: string[] = [];
    const textLower = text.toLowerCase();
    
    const intentWords = this.intentKeywords[intentType as keyof typeof this.intentKeywords] || [];
    intentWords.forEach(keyword => {
      if (textLower.includes(keyword)) {
        keywords.push(keyword);
      }
    });
    
    return keywords;
  }
  
  /**
   * Extract entities from text
   */
  private extractEntities(text: string): ExtractedEntity[] {
    const entities: ExtractedEntity[] = [];
    
    // Extract files
    const fileMatches = Array.from(text.matchAll(this.patterns.file));
    fileMatches.forEach(match => {
      entities.push({
        type: 'file',
        value: match[1] || match[0],
        context: match[0],
        position: {
          start: match.index!,
          end: match.index! + match[0].length,
        },
        confidence: 0.9,
      });
    });
    
    // Extract file paths
    const pathMatches = Array.from(text.matchAll(this.patterns.filePath));
    pathMatches.forEach(match => {
      entities.push({
        type: 'file',
        value: match[0],
        context: match[0],
        position: {
          start: match.index!,
          end: match.index! + match[0].length,
        },
        confidence: 0.85,
      });
    });
    
    // Extract directories
    const dirMatches = Array.from(text.matchAll(this.patterns.directory));
    dirMatches.forEach(match => {
      entities.push({
        type: 'directory',
        value: match[1] || match[0],
        context: match[0],
        position: {
          start: match.index!,
          end: match.index! + match[0].length,
        },
        confidence: 0.85,
      });
    });
    
    // Extract components
    const componentMatches = Array.from(text.matchAll(this.patterns.component));
    componentMatches.forEach(match => {
      entities.push({
        type: 'component',
        value: match[1] || match[0],
        context: match[0],
        position: {
          start: match.index!,
          end: match.index! + match[0].length,
        },
        confidence: 0.8,
      });
    });
    
    // Extract systems
    const systemMatches = Array.from(text.matchAll(this.patterns.system));
    systemMatches.forEach(match => {
      entities.push({
        type: 'system',
        value: match[1] || match[0],
        context: match[0],
        position: {
          start: match.index!,
          end: match.index! + match[0].length,
        },
        confidence: 0.8,
      });
    });
    
    // Extract technologies
    const techMatches = Array.from(text.matchAll(this.patterns.technology));
    techMatches.forEach(match => {
      entities.push({
        type: 'technology',
        value: match[0],
        context: match[0],
        position: {
          start: match.index!,
          end: match.index! + match[0].length,
        },
        confidence: 0.95,
      });
    });
    
    // Remove duplicates
    return this.deduplicateEntities(entities);
  }
  
  /**
   * Deduplicate entities
   */
  private deduplicateEntities(entities: ExtractedEntity[]): ExtractedEntity[] {
    const seen = new Set<string>();
    return entities.filter(entity => {
      const key = `${entity.type}:${entity.value}`;
      if (seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    });
  }
  
  /**
   * Extract metrics from text
   */
  private extractMetrics(text: string): ExtractedMetric[] {
    const metrics: ExtractedMetric[] = [];
    
    // Look for percentage improvements
    const percentagePattern = /(?:improve|increase|decrease|reduce|optimize)\s+(?:[\w\s]+?)\s+(?:by|to|from)?\s*(\d+(?:\.\d+)?)\s*%/gi;
    const percentMatches = Array.from(text.matchAll(percentagePattern));
    percentMatches.forEach(match => {
      const context = match[0];
      const value = parseFloat(match[1]);
      
      const metric: ExtractedMetric = {
        name: this.extractMetricName(context),
        target: value,
        unit: '%',
        comparison: context.includes('increase') || context.includes('improve') ? 'increase' : 'decrease',
        confidence: 0.8,
      };
      metrics.push(metric);
    });
    
    // Look for time-based metrics
    const timePattern = /(?:response time|latency|processing time|execution time)\s+(?:should be|must be|under|below|less than|within)?\s*(\d+(?:\.\d+)?)\s*(ms|seconds?|minutes?)/gi;
    const timeMatches = Array.from(text.matchAll(timePattern));
    timeMatches.forEach(match => {
      metrics.push({
        name: 'Response Time',
        target: parseFloat(match[1]),
        unit: match[2],
        comparison: 'achieve',
        confidence: 0.85,
      });
    });
    
    // Look for throughput metrics
    const throughputPattern = /(\d+(?:,\d{3})*)\s*(?:requests?|operations?|transactions?)\s*(?:per|\/)\s*(second|minute|hour)/gi;
    const throughputMatches = Array.from(text.matchAll(throughputPattern));
    throughputMatches.forEach(match => {
      const value = parseFloat(match[1].replace(/,/g, ''));
      metrics.push({
        name: 'Throughput',
        target: value,
        unit: `requests/${match[2]}`,
        comparison: 'achieve',
        confidence: 0.8,
      });
    });
    
    // Look for coverage metrics
    const coveragePattern = /(\d+(?:\.\d+)?)\s*%\s*(?:code\s+)?coverage/gi;
    const coverageMatches = Array.from(text.matchAll(coveragePattern));
    coverageMatches.forEach(match => {
      metrics.push({
        name: 'Code Coverage',
        target: parseFloat(match[1]),
        unit: '%',
        comparison: 'achieve',
        confidence: 0.9,
      });
    });
    
    return metrics;
  }
  
  /**
   * Extract metric name from context
   */
  private extractMetricName(context: string): string {
    const keywords = ['performance', 'latency', 'throughput', 'memory', 'cpu', 'response time', 'load time'];
    const contextLower = context.toLowerCase();
    
    for (const keyword of keywords) {
      if (contextLower.includes(keyword)) {
        return keyword.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
      }
    }
    
    return 'Performance Metric';
  }
  
  /**
   * Extract requirements from text
   */
  private extractRequirements(text: string): ExtractedRequirement[] {
    const requirements: ExtractedRequirement[] = [];
    const sentences = this.sentenceTokenizer.tokenize(text);
    
    sentences.forEach(sentence => {
      const sentenceLower = sentence.toLowerCase();
      
      // Check if sentence contains requirement keywords
      const hasRequirementKeyword = this.intentKeywords.requirement.some(keyword => 
        sentenceLower.includes(keyword)
      );
      
      if (hasRequirementKeyword) {
        // Extract entities from this sentence
        const sentenceEntities = this.extractEntities(sentence);
        
        // Determine requirement type
        let type: ExtractedRequirement['type'] = 'functional';
        if (sentenceLower.includes('performance') || sentenceLower.includes('latency') || 
            sentenceLower.includes('security') || sentenceLower.includes('availability')) {
          type = 'non-functional';
        } else if (sentenceLower.includes('constraint') || sentenceLower.includes('limit')) {
          type = 'constraint';
        } else if (sentenceLower.includes('assume') || sentenceLower.includes('assumption')) {
          type = 'assumption';
        }
        
        // Determine priority (MoSCoW)
        let priority: ExtractedRequirement['priority'] = 'should';
        if (sentenceLower.includes('must') || sentenceLower.includes('shall') || 
            sentenceLower.includes('critical') || sentenceLower.includes('essential')) {
          priority = 'must';
        } else if (sentenceLower.includes('should') || sentenceLower.includes('important')) {
          priority = 'should';
        } else if (sentenceLower.includes('could') || sentenceLower.includes('nice to have')) {
          priority = 'could';
        } else if (sentenceLower.includes('won\'t') || sentenceLower.includes('will not')) {
          priority = 'wont';
        }
        
        // Check if testable
        const testable = sentenceEntities.length > 0 || 
                        /\d+/.test(sentence) || // Contains numbers
                        sentenceLower.includes('verify') ||
                        sentenceLower.includes('test') ||
                        sentenceLower.includes('validate');
        
        requirements.push({
          text: sentence,
          type,
          priority,
          testable,
          entities: sentenceEntities,
        });
      }
    });
    
    return requirements;
  }
  
  /**
   * Extract dates from text
   */
  private extractDates(text: string): Date[] {
    const parsedDates = chrono.parse(text);
    return parsedDates.map(result => result.date());
  }
  
  /**
   * Analyze sentiment of text
   */
  private analyzeSentiment(text: string): { score: number; label: 'positive' | 'negative' | 'neutral' } {
    const tokens = this.tokenizer.tokenize(text);
    const score = this.sentimentAnalyzer.getSentiment(tokens);
    
    let label: 'positive' | 'negative' | 'neutral';
    if (score > 0.1) {
      label = 'positive';
    } else if (score < -0.1) {
      label = 'negative';
    } else {
      label = 'neutral';
    }
    
    return { score, label };
  }
  
  /**
   * Generate summary of text
   */
  private generateSummary(text: string): string {
    // Use TF-IDF to find important sentences
    this.tfidf.addDocument(text);
    
    const sentences = this.sentenceTokenizer.tokenize(text);
    if (sentences.length <= 2) {
      return text;
    }
    
    // Score each sentence
    const scores = sentences.map(sentence => {
      let score = 0;
      const tokens = this.tokenizer.tokenize(sentence.toLowerCase());
      
      tokens.forEach(token => {
        this.tfidf.tfidfs(token, (i, measure) => {
          score += measure;
        });
      });
      
      return { sentence, score };
    });
    
    // Sort by score and take top sentences
    scores.sort((a, b) => b.score - a.score);
    const topSentences = scores.slice(0, Math.ceil(sentences.length * 0.3));
    
    // Sort back to original order
    topSentences.sort((a, b) => sentences.indexOf(a.sentence) - sentences.indexOf(b.sentence));
    
    return topSentences.map(s => s.sentence).join(' ');
  }
  
  /**
   * Extract keywords from text
   */
  private extractKeywords(text: string): string[] {
    const doc = nlp(text);
    
    // Extract nouns and verbs
    const nouns = doc.nouns().out('array');
    const verbs = doc.verbs().out('array');
    
    // Combine and deduplicate
    const keywords = [...new Set([...nouns, ...verbs])];
    
    // Filter out common words
    const commonWords = ['is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had', 'do', 'does', 'did'];
    return keywords.filter(word => !commonWords.includes(word.toLowerCase()) && word.length > 2);
  }
  
  /**
   * Extract technical terms from text
   */
  private extractTechnicalTerms(text: string): string[] {
    const terms: string[] = [];
    
    // Extract technology names
    const techMatches = Array.from(text.matchAll(this.patterns.technology));
    techMatches.forEach(match => {
      terms.push(match[0]);
    });
    
    // Extract file extensions
    const extensionPattern = /\b\.(ts|tsx|js|jsx|json|yaml|yml|md|html|css|scss|py|go|rs|java|cs|cpp|c|h)\b/gi;
    const extMatches = Array.from(text.matchAll(extensionPattern));
    extMatches.forEach(match => {
      terms.push(match[0]);
    });
    
    // Extract technical acronyms
    const acronymPattern = /\b[A-Z]{2,5}\b/g;
    const acronymMatches = Array.from(text.matchAll(acronymPattern));
    acronymMatches.forEach(match => {
      // Filter common acronyms
      const techAcronyms = ['API', 'REST', 'HTTP', 'HTTPS', 'SQL', 'NoSQL', 'JWT', 'OAuth', 'CORS', 'CDN', 'DNS', 'TCP', 'UDP', 'CLI', 'GUI', 'SDK', 'IDE', 'CI', 'CD'];
      if (techAcronyms.includes(match[0])) {
        terms.push(match[0]);
      }
    });
    
    // Add domain vocabulary if provided
    if (this.options.domainVocabulary) {
      const textLower = text.toLowerCase();
      this.options.domainVocabulary.forEach(term => {
        if (textLower.includes(term.toLowerCase())) {
          terms.push(term);
        }
      });
    }
    
    return [...new Set(terms)];
  }
  
  /**
   * Extract file patterns from requirements
   */
  public extractFilePatterns(text: string): string[] {
    const patterns: string[] = [];
    
    // Look for glob patterns
    const globPattern = /\*\*?\/\*?\.[a-z]+|\*\.[a-z]+|[a-z]+\/\*\*/gi;
    const globMatches = Array.from(text.matchAll(globPattern));
    globMatches.forEach(match => {
      patterns.push(match[0]);
    });
    
    // Look for extension mentions
    const extPattern = /all\s+(\.[a-z]+)\s+files/gi;
    const extMatches = Array.from(text.matchAll(extPattern));
    extMatches.forEach(match => {
      patterns.push(`*${match[1]}`);
    });
    
    return patterns;
  }
  
  /**
   * Extract acceptance criteria from text
   */
  public extractAcceptanceCriteria(text: string): string[] {
    const criteria: string[] = [];
    const sentences = this.sentenceTokenizer.tokenize(text);
    
    sentences.forEach(sentence => {
      const sentenceLower = sentence.toLowerCase();
      
      // Look for criteria patterns
      if (sentenceLower.includes('should') || 
          sentenceLower.includes('must') ||
          sentenceLower.includes('will') ||
          sentenceLower.includes('can') ||
          sentenceLower.includes('verify that') ||
          sentenceLower.includes('ensure that') ||
          sentenceLower.includes('check that')) {
        
        // Check if it's testable
        if (sentenceLower.includes('test') ||
            sentenceLower.includes('pass') ||
            sentenceLower.includes('fail') ||
            sentenceLower.includes('success') ||
            sentenceLower.includes('complete') ||
            /\d+/.test(sentence)) { // Contains numbers
          criteria.push(sentence);
        }
      }
    });
    
    return criteria;
  }
}
