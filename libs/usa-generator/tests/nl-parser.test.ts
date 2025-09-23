/**
 * Tests for Natural Language Parser
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { NLParser, NLParseResult } from '../src/parser/nl-parser';

describe('NLParser', () => {
  let parser: NLParser;

  beforeEach(() => {
    parser = new NLParser();
  });

  describe('Intent Extraction', () => {
    it('should extract problem intents', () => {
      const text = 'The system crashes when processing large files. Memory leak causing out of memory errors.';
      const result = parser.parse(text);
      
      const problemIntents = result.intents.filter(i => i.type === 'problem');
      expect(problemIntents.length).toBeGreaterThan(0);
      expect(problemIntents[0].text).toContain('crashes');
    });

    it('should extract solution intents', () => {
      const text = 'We need to implement caching to improve performance and add authentication using OAuth.';
      const result = parser.parse(text);
      
      const solutionIntents = result.intents.filter(i => i.type === 'solution');
      expect(solutionIntents.length).toBeGreaterThan(0);
      expect(solutionIntents[0].keywords).toContain('implement');
    });

    it('should extract requirement intents', () => {
      const text = 'The system must handle 1000 concurrent users. Response time should be under 200ms.';
      const result = parser.parse(text);
      
      const requirementIntents = result.intents.filter(i => i.type === 'requirement');
      expect(requirementIntents.length).toBeGreaterThan(0);
    });

    it('should extract metrics intents', () => {
      const text = 'Improve response time from 500ms to 100ms. Reduce memory usage by 50%.';
      const result = parser.parse(text);
      
      const metricIntents = result.intents.filter(i => i.type === 'metric');
      expect(metricIntents).toBeDefined();
    });
  });

  describe('Entity Extraction', () => {
    it('should extract file entities', () => {
      const text = 'Update the index.ts file and modify UserController.ts in the controllers directory.';
      const result = parser.parse(text);
      
      const fileEntities = result.entities.filter(e => e.type === 'file');
      expect(fileEntities.length).toBeGreaterThanOrEqual(1);
      expect(fileEntities.some(e => e.value.includes('index.ts'))).toBe(true);
    });

    it('should extract directory entities', () => {
      const text = 'Include all files in the src directory and the tests folder.';
      const result = parser.parse(text);
      
      const dirEntities = result.entities.filter(e => e.type === 'directory');
      expect(dirEntities.length).toBeGreaterThanOrEqual(1);
    });

    it('should extract technology entities', () => {
      const text = 'Build the API using Node.js with TypeScript and React for the frontend.';
      const result = parser.parse(text);
      
      const techEntities = result.entities.filter(e => e.type === 'technology');
      expect(techEntities.length).toBeGreaterThan(0);
      expect(techEntities.some(e => e.value === 'Node.js')).toBe(true);
      expect(techEntities.some(e => e.value === 'TypeScript')).toBe(true);
      expect(techEntities.some(e => e.value === 'React')).toBe(true);
    });

    it('should extract component entities', () => {
      const text = 'The UserService component needs to be refactored along with the AuthController.';
      const result = parser.parse(text);
      
      const componentEntities = result.entities.filter(e => e.type === 'component');
      expect(componentEntities.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('Metrics Extraction', () => {
    it('should extract percentage metrics', () => {
      const text = 'Improve performance by 50% and increase code coverage to 95%.';
      const result = parser.parse(text);
      
      expect(result.metrics.length).toBeGreaterThan(0);
      const perfMetric = result.metrics.find(m => m.name.includes('Performance'));
      expect(perfMetric).toBeDefined();
      expect(perfMetric?.target).toBe(50);
      expect(perfMetric?.unit).toBe('%');
    });

    it('should extract time-based metrics', () => {
      const text = 'Response time must be under 100ms and processing should complete within 5 seconds.';
      const result = parser.parse(text);
      
      const timeMetrics = result.metrics.filter(m => m.unit?.includes('ms') || m.unit?.includes('second'));
      expect(timeMetrics.length).toBeGreaterThan(0);
      expect(timeMetrics[0].target).toBe(100);
    });

    it('should extract throughput metrics', () => {
      const text = 'The system should handle 10,000 requests per second.';
      const result = parser.parse(text);
      
      const throughputMetric = result.metrics.find(m => m.name === 'Throughput');
      expect(throughputMetric).toBeDefined();
      expect(throughputMetric?.target).toBe(10000);
      expect(throughputMetric?.unit).toContain('requests/second');
    });

    it('should extract coverage metrics', () => {
      const text = 'Achieve 90% code coverage for all modules.';
      const result = parser.parse(text);
      
      const coverageMetric = result.metrics.find(m => m.name === 'Code Coverage');
      expect(coverageMetric).toBeDefined();
      expect(coverageMetric?.target).toBe(90);
      expect(coverageMetric?.unit).toBe('%');
    });
  });

  describe('Requirements Extraction', () => {
    it('should extract functional requirements', () => {
      const text = 'The system must authenticate users using OAuth. Users should be able to upload files.';
      const result = parser.parse(text);
      
      const funcRequirements = result.requirements.filter(r => r.type === 'functional');
      expect(funcRequirements.length).toBeGreaterThan(0);
    });

    it('should extract non-functional requirements', () => {
      const text = 'The system must maintain 99.9% uptime. Security audits must pass with no critical vulnerabilities.';
      const result = parser.parse(text);
      
      const nonFuncRequirements = result.requirements.filter(r => r.type === 'non-functional');
      expect(nonFuncRequirements.length).toBeGreaterThan(0);
    });

    it('should identify requirement priorities', () => {
      const text = 'The API must validate all inputs. The UI should be responsive. It could support dark mode.';
      const result = parser.parse(text);
      
      const mustReq = result.requirements.find(r => r.priority === 'must');
      const shouldReq = result.requirements.find(r => r.priority === 'should');
      const couldReq = result.requirements.find(r => r.priority === 'could');
      
      expect(mustReq).toBeDefined();
      expect(shouldReq).toBeDefined();
      expect(couldReq).toBeDefined();
    });

    it('should determine testability', () => {
      const text = 'Response time must be under 200ms. The UI should be intuitive.';
      const result = parser.parse(text);
      
      const testableReq = result.requirements.find(r => r.text.includes('200ms'));
      const nonTestableReq = result.requirements.find(r => r.text.includes('intuitive'));
      
      expect(testableReq?.testable).toBe(true);
      expect(nonTestableReq?.testable).toBe(false);
    });
  });

  describe('Sentiment Analysis', () => {
    it('should detect negative sentiment', () => {
      const text = 'The system is broken and crashes frequently. Performance is terrible and users are frustrated.';
      const result = parser.parse(text);
      
      expect(result.sentiment.label).toBe('negative');
      expect(result.sentiment.score).toBeLessThan(0);
    });

    it('should detect positive sentiment', () => {
      const text = 'The new implementation works great! Performance has improved significantly and users love it.';
      const result = parser.parse(text);
      
      expect(result.sentiment.label).toBe('positive');
      expect(result.sentiment.score).toBeGreaterThan(0);
    });

    it('should detect neutral sentiment', () => {
      const text = 'The system processes data and stores results in the database.';
      const result = parser.parse(text);
      
      expect(result.sentiment.label).toBe('neutral');
    });
  });

  describe('Date Extraction', () => {
    it('should extract absolute dates', () => {
      const text = 'The project deadline is January 15, 2025. We started on December 1, 2024.';
      const result = parser.parse(text);
      
      expect(result.dates.length).toBeGreaterThan(0);
      const jan15 = result.dates.find(d => d.getMonth() === 0 && d.getDate() === 15);
      expect(jan15).toBeDefined();
    });

    it('should extract relative dates', () => {
      const text = 'Complete the task by next week. We discussed this yesterday.';
      const result = parser.parse(text);
      
      expect(result.dates.length).toBeGreaterThan(0);
    });
  });

  describe('Technical Terms Extraction', () => {
    it('should extract technical terms', () => {
      const text = 'Implement REST API with JWT authentication. Use Docker for containerization and deploy to AWS.';
      const result = parser.parse(text);
      
      expect(result.technicalTerms).toContain('REST');
      expect(result.technicalTerms).toContain('API');
      expect(result.technicalTerms).toContain('JWT');
      expect(result.technicalTerms).toContain('Docker');
      expect(result.technicalTerms).toContain('AWS');
    });

    it('should extract file extensions', () => {
      const text = 'Process all .ts and .tsx files, excluding .test.ts files.';
      const result = parser.parse(text);
      
      expect(result.technicalTerms).toContain('.ts');
      expect(result.technicalTerms).toContain('.tsx');
    });
  });

  describe('Summary Generation', () => {
    it('should generate summary for long text', () => {
      const text = `
        The current authentication system is outdated and insecure. 
        Users are experiencing frequent login failures and session timeouts.
        We need to implement a modern OAuth 2.0 authentication system.
        This will improve security and provide better user experience.
        The implementation should include JWT tokens and refresh token rotation.
      `;
      const result = parser.parse(text);
      
      expect(result.summary).toBeDefined();
      expect(result.summary.length).toBeLessThan(text.length);
      expect(result.summary).toContain('authentication');
    });
  });

  describe('Acceptance Criteria Extraction', () => {
    it('should extract acceptance criteria', () => {
      const criteria = parser.extractAcceptanceCriteria(
        'The API should validate all inputs. Tests must pass with 90% coverage. The system will handle errors gracefully.'
      );
      
      expect(criteria.length).toBeGreaterThan(0);
      expect(criteria.some(c => c.includes('validate'))).toBe(true);
      expect(criteria.some(c => c.includes('90%'))).toBe(true);
    });
  });

  describe('File Pattern Extraction', () => {
    it('should extract glob patterns', () => {
      const patterns = parser.extractFilePatterns(
        'Include all *.ts files and everything in src/**. Exclude *.test.ts files.'
      );
      
      expect(patterns).toContain('*.ts');
      expect(patterns.some(p => p.includes('src/**'))).toBe(true);
    });
  });
});
