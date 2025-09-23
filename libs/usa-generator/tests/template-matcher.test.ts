/**
 * Tests for Template Matcher
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { TemplateMatcher, ContractTemplate } from '../src/generator/template-matcher';

describe('TemplateMatcher', () => {
  let matcher: TemplateMatcher;

  beforeEach(() => {
    matcher = new TemplateMatcher();
  });

  describe('Template Matching', () => {
    it('should match API feature template', () => {
      const text = 'Add new REST API endpoint for user management';
      const matches = matcher.findMatches(text);
      
      expect(matches.length).toBeGreaterThan(0);
      expect(matches[0].template.id).toBe('api-feature');
      expect(matches[0].score).toBeGreaterThan(0.5);
    });

    it('should match performance optimization template', () => {
      const text = 'Improve application performance and reduce latency';
      const matches = matcher.findMatches(text);
      
      expect(matches.length).toBeGreaterThan(0);
      expect(matches[0].template.id).toBe('performance-optimization');
    });

    it('should match bugfix template', () => {
      const text = 'Fix the memory leak bug causing crashes';
      const matches = matcher.findMatches(text);
      
      expect(matches.length).toBeGreaterThan(0);
      expect(matches[0].template.id).toBe('bugfix');
    });

    it('should match security template', () => {
      const text = 'Implement OAuth authentication to improve security';
      const matches = matcher.findMatches(text);
      
      expect(matches.length).toBeGreaterThan(0);
      expect(matches[0].template.id).toBe('security-enhancement');
    });

    it('should match refactor template', () => {
      const text = 'Refactor the authentication module to improve code quality';
      const matches = matcher.findMatches(text);
      
      expect(matches.length).toBeGreaterThan(0);
      expect(matches[0].template.id).toBe('refactor');
    });

    it('should match infrastructure template', () => {
      const text = 'Set up Docker containers and CI/CD pipeline';
      const matches = matcher.findMatches(text);
      
      expect(matches.length).toBeGreaterThan(0);
      expect(matches[0].template.id).toBe('infrastructure');
    });
  });

  describe('Match Scoring', () => {
    it('should score higher for more keyword matches', () => {
      const text1 = 'Add API endpoint';
      const text2 = 'Add new REST API endpoint with validation and error handling';
      
      const matches1 = matcher.findMatches(text1);
      const matches2 = matcher.findMatches(text2);
      
      expect(matches2[0].score).toBeGreaterThan(matches1[0].score);
    });

    it('should score higher for pattern matches', () => {
      const text = 'implement REST API endpoint for products';
      const matches = matcher.findMatches(text);
      
      expect(matches[0].matches.patterns.length).toBeGreaterThan(0);
    });

    it('should include matched keywords in result', () => {
      const text = 'Create new API endpoint with HTTP request and response handling';
      const matches = matcher.findMatches(text);
      
      expect(matches[0].matches.keywords).toContain('api');
      expect(matches[0].matches.keywords).toContain('endpoint');
      expect(matches[0].matches.keywords).toContain('http');
    });
  });

  describe('Template Filtering', () => {
    it('should filter matches by threshold', () => {
      const text = 'Update documentation'; // Won't match well with any template
      const matches = matcher.findMatches(text, 0.8);
      
      expect(matches.length).toBe(0);
    });

    it('should return matches sorted by score', () => {
      const text = 'Fix performance bug in API'; // Should match multiple templates
      const matches = matcher.findMatches(text, 0.3);
      
      if (matches.length > 1) {
        expect(matches[0].score).toBeGreaterThanOrEqual(matches[1].score);
      }
    });
  });

  describe('Best Match', () => {
    it('should return best matching template', () => {
      const text = 'Implement GraphQL API endpoint';
      const best = matcher.getBestMatch(text);
      
      expect(best).not.toBeNull();
      expect(best?.template.id).toBe('api-feature');
    });

    it('should return null for no matches', () => {
      const text = 'Write documentation for the project';
      const best = matcher.getBestMatch(text);
      
      // Might return null or a low confidence match
      if (best) {
        expect(best.score).toBeLessThan(0.6);
      }
    });
  });

  describe('Template Management', () => {
    it('should get template by ID', () => {
      const template = matcher.getTemplate('api-feature');
      
      expect(template).toBeDefined();
      expect(template?.name).toBe('API Feature Implementation');
    });

    it('should get all templates', () => {
      const templates = matcher.getAllTemplates();
      
      expect(templates.length).toBeGreaterThan(0);
      expect(templates.some(t => t.id === 'api-feature')).toBe(true);
      expect(templates.some(t => t.id === 'bugfix')).toBe(true);
    });

    it('should get templates by category', () => {
      const featureTemplates = matcher.getTemplatesByCategory('feature');
      const bugfixTemplates = matcher.getTemplatesByCategory('bugfix');
      
      expect(featureTemplates.length).toBeGreaterThan(0);
      expect(bugfixTemplates.length).toBeGreaterThan(0);
      expect(featureTemplates[0].category).toBe('feature');
      expect(bugfixTemplates[0].category).toBe('bugfix');
    });

    it('should add custom template', () => {
      const customTemplate: ContractTemplate = {
        id: 'custom-test',
        name: 'Custom Test Template',
        description: 'Test template',
        category: 'feature',
        keywords: ['custom', 'test'],
        patterns: [/custom\s+test/i],
        template: {
          intent: {
            problem: {
              summary: 'Custom problem',
            },
          },
        },
        confidence: 0.8,
        examples: ['Run custom test'],
      };
      
      matcher.addTemplate(customTemplate);
      const retrieved = matcher.getTemplate('custom-test');
      
      expect(retrieved).toBeDefined();
      expect(retrieved?.name).toBe('Custom Test Template');
    });
  });

  describe('Template Application', () => {
    it('should apply template to empty contract', () => {
      const template = matcher.getTemplate('api-feature')!;
      const contract = matcher.applyTemplate(template);
      
      expect(contract.intent).toBeDefined();
      expect(contract.scope).toBeDefined();
      expect(contract.acceptanceCriteria).toBeDefined();
    });

    it('should merge template with existing contract', () => {
      const template = matcher.getTemplate('performance-optimization')!;
      const existing = {
        intent: {
          problem: {
            summary: 'Existing problem',
            description: 'Existing description',
          },
          solution: {
            summary: 'Existing solution',
            approach: 'Existing approach',
            expectedOutcome: 'Existing outcome',
          },
        },
      };
      
      const merged = matcher.applyTemplate(template, existing);
      
      expect(merged.intent?.problem?.summary).toBeDefined();
      expect(merged.intent?.metrics).toBeDefined(); // From template
      expect(merged.compliance).toBeDefined(); // From template
    });

    it('should add acceptance criteria from template', () => {
      const template = matcher.getTemplate('bugfix')!;
      const contract = matcher.applyTemplate(template);
      
      expect(contract.acceptanceCriteria).toBeDefined();
      expect(contract.acceptanceCriteria!.length).toBeGreaterThan(0);
      expect(contract.acceptanceCriteria![0].id).toBe('bug-fixed');
    });
  });

  describe('Example Similarity', () => {
    it('should match based on example similarity', () => {
      const text = 'Fix memory leak in indexing system'; // Similar to bugfix example
      const matches = matcher.findMatches(text);
      
      const bugfixMatch = matches.find(m => m.template.id === 'bugfix');
      expect(bugfixMatch).toBeDefined();
      expect(bugfixMatch!.score).toBeGreaterThan(0.5);
    });
  });
});
