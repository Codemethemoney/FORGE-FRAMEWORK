import { describe, it, expect, beforeEach, vi } from 'vitest';
import { DocumentationGenerator } from '../src/generator/documentation-generator';
import * as fs from 'fs-extra';
import * as path from 'path';

vi.mock('fs-extra');
vi.mock('typedoc', () => ({
  Application: vi.fn(() => ({
    options: {
      addReader: vi.fn(),
    },
    bootstrapWithPlugins: vi.fn(),
    convert: vi.fn(() => ({
      name: 'TestProject',
      children: [
        {
          id: 1,
          name: 'TestClass',
          kindString: 'Class',
          comment: { summary: 'Test class description' },
          children: [
            { name: 'property1', kindString: 'Property', type: 'string' },
            { name: 'method1', kindString: 'Method' }
          ]
        }
      ],
      toObject: vi.fn(() => ({}))
    })),
    generateDocs: vi.fn()
  })),
  TSConfigReader: vi.fn(),
  TypeDocReader: vi.fn(),
  Renderer: vi.fn(() => ({
    render: vi.fn()
  })),
  ProjectReflection: vi.fn(),
  Reflection: vi.fn()
}));

describe('DocumentationGenerator', () => {
  let generator: DocumentationGenerator;

  beforeEach(() => {
    generator = new DocumentationGenerator();
    vi.clearAllMocks();
  });

  describe('generateAPIDocs', () => {
    it('should generate markdown documentation', async () => {
      const config = {
        sourceDir: './src',
        outputDir: './docs/api',
        format: 'markdown' as const,
        includeExamples: true,
        includeTests: true,
        includeDiagrams: true,
        generateSearch: true
      };

      vi.mocked(fs.ensureDir).mockResolvedValue(undefined as any);
      vi.mocked(fs.writeFile).mockResolvedValue(undefined);
      vi.mocked(fs.readdir).mockResolvedValue([]);

      const result = await generator.generateAPIDocs(config);

      expect(result.success).toBe(true);
      expect(result.outputPath).toBe('./docs/api');
      expect(result.metadata.category).toBe('api');
    });

    it('should generate HTML documentation', async () => {
      const config = {
        sourceDir: './src',
        outputDir: './docs/api',
        format: 'html' as const,
        includeExamples: false,
        includeTests: false,
        includeDiagrams: false,
        generateSearch: false
      };

      vi.mocked(fs.ensureDir).mockResolvedValue(undefined as any);

      const result = await generator.generateAPIDocs(config);

      expect(result.success).toBe(true);
      expect(result.outputPath).toBe('./docs/api');
    });

    it('should generate JSON documentation', async () => {
      const config = {
        sourceDir: './src',
        outputDir: './docs/api',
        format: 'json' as const,
        includeExamples: false,
        includeTests: false,
        includeDiagrams: false,
        generateSearch: false
      };

      vi.mocked(fs.ensureDir).mockResolvedValue(undefined as any);
      vi.mocked(fs.writeFile).mockResolvedValue(undefined);

      const result = await generator.generateAPIDocs(config);

      expect(result.success).toBe(true);
      expect(result.outputPath).toBe('./docs/api');
      expect(result.filesGenerated).toContain(path.join('./docs/api', 'api.json'));
    });

    it('should generate MDX documentation', async () => {
      const config = {
        sourceDir: './src',
        outputDir: './docs/api',
        format: 'mdx' as const,
        includeExamples: true,
        includeTests: false,
        includeDiagrams: false,
        generateSearch: false
      };

      vi.mocked(fs.ensureDir).mockResolvedValue(undefined as any);
      vi.mocked(fs.writeFile).mockResolvedValue(undefined);

      const result = await generator.generateAPIDocs(config);

      expect(result.success).toBe(true);
      expect(result.outputPath).toBe('./docs/api');
    });

    it('should generate search index when requested', async () => {
      const config = {
        sourceDir: './src',
        outputDir: './docs/api',
        format: 'markdown' as const,
        includeExamples: false,
        includeTests: false,
        includeDiagrams: false,
        generateSearch: true
      };

      vi.mocked(fs.ensureDir).mockResolvedValue(undefined as any);
      vi.mocked(fs.writeFile).mockResolvedValue(undefined);
      vi.mocked(fs.readdir).mockResolvedValue([]);

      const result = await generator.generateAPIDocs(config);

      expect(result.filesGenerated).toContain(
        path.join('./docs/api', 'search-index.json')
      );
    });

    it('should generate diagrams when requested', async () => {
      const config = {
        sourceDir: './src',
        outputDir: './docs/api',
        format: 'markdown' as const,
        includeExamples: false,
        includeTests: false,
        includeDiagrams: true,
        generateSearch: false
      };

      vi.mocked(fs.ensureDir).mockResolvedValue(undefined as any);
      vi.mocked(fs.writeFile).mockResolvedValue(undefined);
      vi.mocked(fs.readdir).mockResolvedValue([]);

      const result = await generator.generateAPIDocs(config);

      expect(result.filesGenerated).toContain(
        path.join('./docs/api', 'diagrams', 'classes.mermaid')
      );
      expect(result.filesGenerated).toContain(
        path.join('./docs/api', 'diagrams', 'dependencies.mermaid')
      );
    });

    it('should handle generation errors', async () => {
      const config = {
        sourceDir: './src',
        outputDir: './docs/api',
        format: 'markdown' as const,
        includeExamples: false,
        includeTests: false,
        includeDiagrams: false,
        generateSearch: false
      };

      vi.mocked(fs.ensureDir).mockRejectedValue(new Error('File system error'));

      const result = await generator.generateAPIDocs(config);

      expect(result.success).toBe(false);
      expect(result.errors).toContain('File system error');
    });
  });

  describe('generateGuides', () => {
    it('should generate guide documentation', async () => {
      const options = {
        topics: [
          { slug: 'getting-started', title: 'Getting Started', description: 'Intro' },
          { slug: 'advanced', title: 'Advanced Topics', description: 'Advanced' }
        ],
        outputDir: './docs/guides',
        format: 'markdown'
      };

      vi.mocked(fs.ensureDir).mockResolvedValue(undefined as any);
      vi.mocked(fs.writeFile).mockResolvedValue(undefined);
      vi.mocked(fs.existsSync).mockReturnValue(true);
      vi.mocked(fs.readFileSync).mockReturnValue('# {{title}}\n\n{{content}}');

      const result = await generator.generateGuides(options);

      expect(result.success).toBe(true);
      expect(result.filesGenerated).toHaveLength(3); // 2 guides + 1 index
    });

    it('should generate MDX guides', async () => {
      const options = {
        topics: [
          { slug: 'topic1', title: 'Topic 1', description: 'Desc 1', content: 'Content 1' }
        ],
        outputDir: './docs/guides',
        format: 'mdx'
      };

      vi.mocked(fs.ensureDir).mockResolvedValue(undefined as any);
      vi.mocked(fs.writeFile).mockResolvedValue(undefined);
      vi.mocked(fs.existsSync).mockReturnValue(true);
      vi.mocked(fs.readFileSync).mockReturnValue('# {{title}}\n\n{{content}}');

      const result = await generator.generateGuides(options);

      expect(result.success).toBe(true);
      expect(result.filesGenerated[0]).toContain('.mdx');
    });
  });

  describe('calculateCoverage', () => {
    it('should calculate documentation coverage', async () => {
      vi.mocked(fs.pathExists).mockResolvedValue(true);
      vi.mocked(fs.readdir).mockResolvedValue([
        { name: 'file1.ts', isDirectory: () => false } as any,
        { name: 'file2.ts', isDirectory: () => false } as any
      ]);
      vi.mocked(fs.readFile)
        .mockResolvedValueOnce('/** JSDoc */ function test1() {}')
        .mockResolvedValueOnce('function test2() {}'); // No JSDoc

      const coverage = await generator.calculateCoverage();
      
      expect(coverage).toBe(0.5); // 1 out of 2 files documented
    });

    it('should return 0 for non-existent directories', async () => {
      vi.mocked(fs.pathExists).mockResolvedValue(false);

      const coverage = await generator.calculateCoverage();
      
      expect(coverage).toBe(0);
    });

    it('should ignore test files', async () => {
      vi.mocked(fs.pathExists).mockResolvedValue(true);
      vi.mocked(fs.readdir).mockResolvedValue([
        { name: 'file1.ts', isDirectory: () => false } as any,
        { name: 'file1.test.ts', isDirectory: () => false } as any,
        { name: 'file2.spec.ts', isDirectory: () => false } as any
      ]);
      vi.mocked(fs.readFile).mockResolvedValue('/** JSDoc */ function test() {}');

      const coverage = await generator.calculateCoverage();
      
      expect(coverage).toBe(1); // Only 1 non-test file
    });
  });
});
