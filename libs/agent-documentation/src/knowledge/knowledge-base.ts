import { KnowledgeEntry } from '../types';
import * as fs from 'fs-extra';
import * as path from 'path';
import Fuse from 'fuse.js';
import { v4 as uuidv4 } from 'uuid';

export class KnowledgeBase {
  private entries: Map<string, KnowledgeEntry>;
  private searchIndex: Fuse<KnowledgeEntry> | null;
  private knowledgePath: string;

  constructor() {
    this.entries = new Map();
    this.searchIndex = null;
    this.knowledgePath = './docs/knowledge';
  }

  async initialize(): Promise<void> {
    await fs.ensureDir(this.knowledgePath);
    await this.loadEntries();
    this.buildSearchIndex();
  }

  async update(options: { entries: any[], rebuildIndex: boolean }): Promise<void> {
    for (const entry of options.entries) {
      await this.addEntry(entry);
    }

    if (options.rebuildIndex) {
      this.buildSearchIndex();
    }
  }

  async addEntry(entryData: any): Promise<KnowledgeEntry> {
    const entry: KnowledgeEntry = {
      id: entryData.id || uuidv4(),
      title: entryData.title,
      content: entryData.content,
      category: entryData.category,
      tags: entryData.tags || [],
      relatedEntries: entryData.relatedEntries || [],
      lastUpdated: new Date(),
      version: entryData.version || '1.0.0'
    };

    this.entries.set(entry.id, entry);
    await this.saveEntry(entry);

    // Update search index
    if (this.searchIndex) {
      this.searchIndex.add(entry);
    }

    return entry;
  }

  async search(query: string): Promise<KnowledgeEntry[]> {
    if (!this.searchIndex) {
      this.buildSearchIndex();
    }

    const results = this.searchIndex!.search(query, {
      limit: 10,
      includeScore: true,
      keys: ['title', 'content', 'tags', 'category']
    });

    return results.map(r => r.item);
  }

  async getEntry(id: string): Promise<KnowledgeEntry | undefined> {
    return this.entries.get(id);
  }

  async getByCategory(category: string): Promise<KnowledgeEntry[]> {
    return Array.from(this.entries.values())
      .filter(entry => entry.category === category);
  }

  async getByTag(tag: string): Promise<KnowledgeEntry[]> {
    return Array.from(this.entries.values())
      .filter(entry => entry.tags.includes(tag));
  }

  async getRelated(entryId: string): Promise<KnowledgeEntry[]> {
    const entry = this.entries.get(entryId);
    if (!entry) return [];

    const related: KnowledgeEntry[] = [];
    
    // Get directly related entries
    for (const relatedId of entry.relatedEntries) {
      const relatedEntry = this.entries.get(relatedId);
      if (relatedEntry) {
        related.push(relatedEntry);
      }
    }

    // Find entries with similar tags
    for (const tag of entry.tags) {
      const taggedEntries = await this.getByTag(tag);
      for (const taggedEntry of taggedEntries) {
        if (taggedEntry.id !== entryId && !related.some(r => r.id === taggedEntry.id)) {
          related.push(taggedEntry);
        }
      }
    }

    return related.slice(0, 5); // Limit to 5 related entries
  }

  async generateGraph(): Promise<any> {
    const nodes: any[] = [];
    const edges: any[] = [];

    // Create nodes
    for (const entry of this.entries.values()) {
      nodes.push({
        id: entry.id,
        label: entry.title,
        category: entry.category,
        tags: entry.tags
      });
    }

    // Create edges for relationships
    for (const entry of this.entries.values()) {
      for (const relatedId of entry.relatedEntries) {
        edges.push({
          source: entry.id,
          target: relatedId,
          type: 'related'
        });
      }
    }

    return { nodes, edges };
  }

  async exportToMarkdown(): Promise<string> {
    let markdown = '# Knowledge Base\n\n';
    
    // Group by category
    const categories = new Map<string, KnowledgeEntry[]>();
    
    for (const entry of this.entries.values()) {
      if (!categories.has(entry.category)) {
        categories.set(entry.category, []);
      }
      categories.get(entry.category)!.push(entry);
    }

    // Generate markdown for each category
    for (const [category, entries] of categories) {
      markdown += `## ${category}\n\n`;
      
      for (const entry of entries) {
        markdown += `### ${entry.title}\n\n`;
        markdown += `${entry.content}\n\n`;
        
        if (entry.tags.length > 0) {
          markdown += `**Tags:** ${entry.tags.join(', ')}\n\n`;
        }
        
        if (entry.relatedEntries.length > 0) {
          markdown += '**Related:**\n';
          for (const relatedId of entry.relatedEntries) {
            const related = this.entries.get(relatedId);
            if (related) {
              markdown += `- [${related.title}](#${this.slugify(related.title)})\n`;
            }
          }
          markdown += '\n';
        }
        
        markdown += '---\n\n';
      }
    }

    return markdown;
  }

  async validate(): Promise<boolean> {
    // Check for broken relationships
    for (const entry of this.entries.values()) {
      for (const relatedId of entry.relatedEntries) {
        if (!this.entries.has(relatedId)) {
          console.error(`Broken relationship: ${entry.id} -> ${relatedId}`);
          return false;
        }
      }
    }

    // Check for required fields
    for (const entry of this.entries.values()) {
      if (!entry.id || !entry.title || !entry.content || !entry.category) {
        console.error(`Invalid entry: ${entry.id}`);
        return false;
      }
    }

    // Check for circular dependencies
    for (const entry of this.entries.values()) {
      if (this.hasCircularDependency(entry.id, new Set())) {
        console.error(`Circular dependency detected for: ${entry.id}`);
        return false;
      }
    }

    return true;
  }

  private hasCircularDependency(entryId: string, visited: Set<string>): boolean {
    if (visited.has(entryId)) {
      return true;
    }

    visited.add(entryId);
    const entry = this.entries.get(entryId);
    
    if (!entry) return false;

    for (const relatedId of entry.relatedEntries) {
      if (this.hasCircularDependency(relatedId, new Set(visited))) {
        return true;
      }
    }

    return false;
  }

  private async loadEntries(): Promise<void> {
    const entriesFile = path.join(this.knowledgePath, 'entries.json');
    
    if (await fs.pathExists(entriesFile)) {
      const data = await fs.readFile(entriesFile, 'utf-8');
      const entries = JSON.parse(data) as KnowledgeEntry[];
      
      for (const entry of entries) {
        // Convert date string back to Date object
        entry.lastUpdated = new Date(entry.lastUpdated);
        this.entries.set(entry.id, entry);
      }
    }

    // Also load individual entry files
    const entryFiles = await fs.readdir(this.knowledgePath);
    for (const file of entryFiles) {
      if (file.endsWith('.md') && file !== 'index.md') {
        const entryPath = path.join(this.knowledgePath, file);
        const content = await fs.readFile(entryPath, 'utf-8');
        const parsed = this.parseMarkdownEntry(content);
        
        if (parsed && !this.entries.has(parsed.id)) {
          this.entries.set(parsed.id, parsed);
        }
      }
    }
  }

  private parseMarkdownEntry(content: string): KnowledgeEntry | null {
    // Parse frontmatter
    const frontmatterMatch = content.match(/^---\n([\s\S]*?)\n---/);
    if (!frontmatterMatch) return null;

    const frontmatter = frontmatterMatch[1];
    const body = content.slice(frontmatterMatch[0].length).trim();

    // Parse YAML-like frontmatter (simplified)
    const metadata: any = {};
    frontmatter.split('\n').forEach(line => {
      const [key, value] = line.split(':').map(s => s.trim());
      if (key && value) {
        metadata[key] = value.replace(/['"]/g, '');
      }
    });

    return {
      id: metadata.id || uuidv4(),
      title: metadata.title || 'Untitled',
      content: body,
      category: metadata.category || 'general',
      tags: metadata.tags ? metadata.tags.split(',').map((t: string) => t.trim()) : [],
      relatedEntries: metadata.related ? metadata.related.split(',').map((r: string) => r.trim()) : [],
      lastUpdated: metadata.lastUpdated ? new Date(metadata.lastUpdated) : new Date(),
      version: metadata.version || '1.0.0'
    };
  }

  private async saveEntry(entry: KnowledgeEntry): Promise<void> {
    // Save to individual file
    const entryFile = path.join(this.knowledgePath, `${entry.id}.md`);
    const content = this.formatMarkdownEntry(entry);
    await fs.writeFile(entryFile, content);

    // Update entries.json
    await this.saveAllEntries();
  }

  private formatMarkdownEntry(entry: KnowledgeEntry): string {
    const frontmatter = [
      '---',
      `id: ${entry.id}`,
      `title: ${entry.title}`,
      `category: ${entry.category}`,
      `tags: ${entry.tags.join(', ')}`,
      `related: ${entry.relatedEntries.join(', ')}`,
      `lastUpdated: ${entry.lastUpdated.toISOString()}`,
      `version: ${entry.version}`,
      '---',
      ''
    ].join('\n');

    return frontmatter + entry.content;
  }

  private async saveAllEntries(): Promise<void> {
    const entriesFile = path.join(this.knowledgePath, 'entries.json');
    const entries = Array.from(this.entries.values());
    await fs.writeFile(entriesFile, JSON.stringify(entries, null, 2));
  }

  private buildSearchIndex(): void {
    const entries = Array.from(this.entries.values());
    
    this.searchIndex = new Fuse(entries, {
      keys: [
        { name: 'title', weight: 0.4 },
        { name: 'content', weight: 0.3 },
        { name: 'tags', weight: 0.2 },
        { name: 'category', weight: 0.1 }
      ],
      threshold: 0.3,
      includeScore: true,
      minMatchCharLength: 3
    });
  }

  private slugify(text: string): string {
    return text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
  }

  async generateIndex(): Promise<void> {
    const indexPath = path.join(this.knowledgePath, 'index.md');
    const content = await this.exportToMarkdown();
    await fs.writeFile(indexPath, content);
  }

  async getStatistics(): Promise<any> {
    const stats = {
      totalEntries: this.entries.size,
      categories: new Map<string, number>(),
      tags: new Map<string, number>(),
      averageRelations: 0,
      lastUpdate: new Date(0)
    };

    let totalRelations = 0;

    for (const entry of this.entries.values()) {
      // Count categories
      const count = stats.categories.get(entry.category) || 0;
      stats.categories.set(entry.category, count + 1);

      // Count tags
      for (const tag of entry.tags) {
        const tagCount = stats.tags.get(tag) || 0;
        stats.tags.set(tag, tagCount + 1);
      }

      // Track relations
      totalRelations += entry.relatedEntries.length;

      // Track last update
      if (entry.lastUpdated > stats.lastUpdate) {
        stats.lastUpdate = entry.lastUpdated;
      }
    }

    stats.averageRelations = stats.totalEntries > 0 
      ? totalRelations / stats.totalEntries 
      : 0;

    return {
      ...stats,
      categories: Object.fromEntries(stats.categories),
      tags: Object.fromEntries(stats.tags)
    };
  }
}
