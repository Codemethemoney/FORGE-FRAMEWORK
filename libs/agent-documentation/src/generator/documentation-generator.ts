import { DocumentationConfig, DocumentationResult, DocumentationMetadata } from '../types';
import * as TypeDoc from 'typedoc';
import * as fs from 'fs-extra';
import * as path from 'path';
import { marked } from 'marked';
import matter from 'gray-matter';

export class DocumentationGenerator {
  private typeDoc: TypeDoc.Application;
  private templates: Map<string, string>;

  constructor() {
    this.typeDoc = new TypeDoc.Application();
    this.templates = new Map();
    this.loadTemplates();
  }

  private loadTemplates(): void {
    // Load documentation templates
    const templateTypes = ['api', 'guide', 'tutorial', 'reference'];
    for (const type of templateTypes) {
      const templatePath = path.join(__dirname, '../templates', `${type}.md`);
      if (fs.existsSync(templatePath)) {
        this.templates.set(type, fs.readFileSync(templatePath, 'utf-8'));
      }
    }
  }

  async generateAPIDocs(config: DocumentationConfig): Promise<DocumentationResult> {
    const filesGenerated: string[] = [];
    const errors: string[] = [];
    const warnings: string[] = [];

    try {
      // Configure TypeDoc
      this.typeDoc.options.addReader(new TypeDoc.TSConfigReader());
      this.typeDoc.options.addReader(new TypeDoc.TypeDocReader());

      await this.typeDoc.bootstrapWithPlugins({
        entryPoints: [config.sourceDir],
        out: config.outputDir,
        plugin: ['typedoc-plugin-markdown'],
        theme: config.format === 'markdown' ? 'markdown' : 'default',
        exclude: ['**/node_modules/**', '**/*.spec.ts', '**/*.test.ts'],
        includeVersion: true,
        readme: 'README.md'
      });

      const project = await this.typeDoc.convert();

      if (!project) {
        throw new Error('Failed to convert TypeScript project');
      }

      // Generate documentation
      if (config.format === 'markdown') {
        await this.generateMarkdownDocs(project, config, filesGenerated);
      } else if (config.format === 'html') {
        await this.typeDoc.generateDocs(project, config.outputDir);
        filesGenerated.push(config.outputDir);
      } else if (config.format === 'json') {
        await this.generateJSONDocs(project, config, filesGenerated);
      } else if (config.format === 'mdx') {
        await this.generateMDXDocs(project, config, filesGenerated);
      }

      // Generate search index if requested
      if (config.generateSearch) {
        await this.generateSearchIndex(project, config);
        filesGenerated.push(path.join(config.outputDir, 'search-index.json'));
      }

      // Generate diagrams if requested
      if (config.includeDiagrams) {
        await this.generateDiagrams(project, config, filesGenerated);
      }

      return {
        success: true,
        outputPath: config.outputDir,
        filesGenerated,
        metadata: this.createMetadata(project),
        errors,
        warnings
      };
    } catch (error) {
      errors.push((error as Error).message);
      return {
        success: false,
        outputPath: config.outputDir,
        filesGenerated,
        metadata: this.createDefaultMetadata(),
        errors,
        warnings
      };
    }
  }

  async generateGuides(options: any): Promise<DocumentationResult> {
    const filesGenerated: string[] = [];
    const outputDir = options.outputDir;

    await fs.ensureDir(outputDir);

    // Generate guides for each topic
    for (const topic of options.topics) {
      const guidePath = path.join(outputDir, `${topic.slug}.${options.format}`);
      const content = await this.generateGuideContent(topic, options.format);
      await fs.writeFile(guidePath, content);
      filesGenerated.push(guidePath);
    }

    // Generate index
    const indexPath = path.join(outputDir, `index.${options.format}`);
    const indexContent = this.generateGuideIndex(options.topics, options.format);
    await fs.writeFile(indexPath, indexContent);
    filesGenerated.push(indexPath);

    return {
      success: true,
      outputPath: outputDir,
      filesGenerated,
      metadata: {
        title: 'Developer Guides',
        description: `Generated ${options.topics.length} guides`,
        category: 'guides',
        tags: options.topics.map((t: any) => t.slug),
        difficulty: 'intermediate',
        estimatedTime: `${options.topics.length * 15} minutes`,
        prerequisites: [],
        learningObjectives: options.topics.map((t: any) => t.title)
      }
    };
  }

  private async generateMarkdownDocs(
    project: TypeDoc.ProjectReflection,
    config: DocumentationConfig,
    filesGenerated: string[]
  ): Promise<void> {
    await fs.ensureDir(config.outputDir);

    // Generate main documentation
    const renderer = new TypeDoc.Renderer(this.typeDoc);
    await renderer.render(project, config.outputDir);

    // Track generated files
    const files = await this.findGeneratedFiles(config.outputDir);
    filesGenerated.push(...files);
  }

  private async generateJSONDocs(
    project: TypeDoc.ProjectReflection,
    config: DocumentationConfig,
    filesGenerated: string[]
  ): Promise<void> {
    const outputPath = path.join(config.outputDir, 'api.json');
    await fs.ensureDir(config.outputDir);

    const json = JSON.stringify(project.toObject(), null, 2);
    await fs.writeFile(outputPath, json);
    filesGenerated.push(outputPath);
  }

  private async generateMDXDocs(
    project: TypeDoc.ProjectReflection,
    config: DocumentationConfig,
    filesGenerated: string[]
  ): Promise<void> {
    await fs.ensureDir(config.outputDir);

    // Convert TypeDoc output to MDX format
    for (const child of project.children || []) {
      const mdxContent = this.convertToMDX(child);
      const outputPath = path.join(config.outputDir, `${child.name}.mdx`);
      await fs.writeFile(outputPath, mdxContent);
      filesGenerated.push(outputPath);
    }
  }

  private convertToMDX(reflection: TypeDoc.Reflection): string {
    const frontmatter = {
      title: reflection.name,
      id: reflection.id,
      kind: reflection.kindString
    };

    let content = matter.stringify('', frontmatter);
    content += `\n# ${reflection.name}\n\n`;

    if (reflection.comment) {
      content += `${reflection.comment.summary}\n\n`;
    }

    // Add interactive code examples for MDX
    content += '## Example\n\n';
    content += '```tsx live\n';
    content += '// Interactive example\n';
    content += 'function Example() {\n';
    content += `  // Usage of ${reflection.name}\n`;
    content += '  return <div>Interactive Demo</div>;\n';
    content += '}\n';
    content += '```\n\n';

    return content;
  }

  private async generateSearchIndex(
    project: TypeDoc.ProjectReflection,
    config: DocumentationConfig
  ): Promise<void> {
    const searchIndex: any[] = [];

    // Extract searchable content
    const extractContent = (reflection: TypeDoc.Reflection, path: string = '') => {
      const entry = {
        id: reflection.id,
        name: reflection.name,
        path: path ? `${path}/${reflection.name}` : reflection.name,
        kind: reflection.kindString,
        description: reflection.comment?.summary || '',
        tags: reflection.comment?.blockTags?.map(t => t.tag) || []
      };

      searchIndex.push(entry);

      if (reflection.children) {
        for (const child of reflection.children) {
          extractContent(child, entry.path);
        }
      }
    };

    extractContent(project);

    // Write search index
    const indexPath = path.join(config.outputDir, 'search-index.json');
    await fs.writeFile(indexPath, JSON.stringify(searchIndex, null, 2));
  }

  private async generateDiagrams(
    project: TypeDoc.ProjectReflection,
    config: DocumentationConfig,
    filesGenerated: string[]
  ): Promise<void> {
    const diagramsDir = path.join(config.outputDir, 'diagrams');
    await fs.ensureDir(diagramsDir);

    // Generate class diagram
    const classDiagram = this.generateClassDiagram(project);
    const classDiagramPath = path.join(diagramsDir, 'classes.mermaid');
    await fs.writeFile(classDiagramPath, classDiagram);
    filesGenerated.push(classDiagramPath);

    // Generate dependency graph
    const depGraph = this.generateDependencyGraph(project);
    const depGraphPath = path.join(diagramsDir, 'dependencies.mermaid');
    await fs.writeFile(depGraphPath, depGraph);
    filesGenerated.push(depGraphPath);
  }

  private generateClassDiagram(project: TypeDoc.ProjectReflection): string {
    let diagram = 'classDiagram\n';

    for (const child of project.children || []) {
      if (child.kindString === 'Class' || child.kindString === 'Interface') {
        diagram += `  class ${child.name} {\n`;
        
        // Add properties and methods
        if (child.children) {
          for (const member of child.children) {
            if (member.kindString === 'Property') {
              diagram += `    +${member.name}: ${member.type}\n`;
            } else if (member.kindString === 'Method') {
              diagram += `    +${member.name}()\n`;
            }
          }
        }
        
        diagram += '  }\n';
      }
    }

    return diagram;
  }

  private generateDependencyGraph(project: TypeDoc.ProjectReflection): string {
    let graph = 'graph TD\n';
    const processed = new Set<string>();

    for (const child of project.children || []) {
      if (!processed.has(child.name)) {
        graph += `  ${child.name}[${child.name}]\n`;
        processed.add(child.name);
      }

      // Add dependencies (simplified)
      if (child.children) {
        for (const member of child.children) {
          const typeName = this.extractTypeName(member.type);
          if (typeName && !processed.has(typeName)) {
            graph += `  ${child.name} --> ${typeName}\n`;
          }
        }
      }
    }

    return graph;
  }

  private extractTypeName(type: any): string | null {
    if (!type) return null;
    if (typeof type === 'string') return type;
    if (type.name) return type.name;
    if (type.type === 'reference' && type.name) return type.name;
    return null;
  }

  private async generateGuideContent(topic: any, format: string): string {
    const template = this.templates.get('guide') || '';
    
    let content = template
      .replace('{{title}}', topic.title)
      .replace('{{description}}', topic.description)
      .replace('{{content}}', topic.content);

    if (format === 'mdx') {
      // Add MDX-specific features
      const frontmatter = {
        title: topic.title,
        description: topic.description,
        slug: topic.slug,
        order: topic.order
      };
      content = matter.stringify(content, frontmatter);
    }

    return content;
  }

  private generateGuideIndex(topics: any[], format: string): string {
    let content = '# Developer Guides\n\n';
    content += 'Welcome to the FORGE Framework developer guides.\n\n';
    content += '## Available Guides\n\n';

    for (const topic of topics) {
      content += `- [${topic.title}](./${topic.slug}.${format}) - ${topic.description}\n`;
    }

    return content;
  }

  private async findGeneratedFiles(dir: string): Promise<string[]> {
    const files: string[] = [];
    const items = await fs.readdir(dir, { withFileTypes: true });

    for (const item of items) {
      const fullPath = path.join(dir, item.name);
      if (item.isDirectory()) {
        files.push(...await this.findGeneratedFiles(fullPath));
      } else {
        files.push(fullPath);
      }
    }

    return files;
  }

  private createMetadata(project: TypeDoc.ProjectReflection): DocumentationMetadata {
    return {
      title: project.name,
      description: project.comment?.summary || 'API Documentation',
      category: 'api',
      tags: ['api', 'reference', 'typescript'],
      difficulty: 'intermediate',
      estimatedTime: '30 minutes',
      prerequisites: ['TypeScript', 'Node.js'],
      learningObjectives: [
        'Understand the API structure',
        'Learn how to use the components',
        'Implement custom solutions'
      ]
    };
  }

  private createDefaultMetadata(): DocumentationMetadata {
    return {
      title: 'Documentation',
      description: 'Generated documentation',
      category: 'general',
      tags: [],
      difficulty: 'beginner',
      estimatedTime: '15 minutes',
      prerequisites: [],
      learningObjectives: []
    };
  }

  async calculateCoverage(): Promise<number> {
    // Calculate documentation coverage
    // This is a simplified version - in production, you'd analyze AST
    const sourceFiles = await this.findSourceFiles('./src');
    const documentedFiles = await this.findDocumentedFiles('./src');
    
    if (sourceFiles.length === 0) return 0;
    return documentedFiles.length / sourceFiles.length;
  }

  private async findSourceFiles(dir: string): Promise<string[]> {
    const files: string[] = [];
    
    if (!await fs.pathExists(dir)) {
      return files;
    }

    const items = await fs.readdir(dir, { withFileTypes: true });
    
    for (const item of items) {
      const fullPath = path.join(dir, item.name);
      if (item.isDirectory() && !item.name.includes('node_modules')) {
        files.push(...await this.findSourceFiles(fullPath));
      } else if (item.name.endsWith('.ts') && !item.name.includes('.test.') && !item.name.includes('.spec.')) {
        files.push(fullPath);
      }
    }

    return files;
  }

  private async findDocumentedFiles(dir: string): Promise<string[]> {
    const files: string[] = [];
    
    if (!await fs.pathExists(dir)) {
      return files;
    }

    const sourceFiles = await this.findSourceFiles(dir);
    
    for (const file of sourceFiles) {
      const content = await fs.readFile(file, 'utf-8');
      // Check if file has JSDoc comments
      if (content.includes('/**') && content.includes('*/')) {
        files.push(file);
      }
    }

    return files;
  }
}
