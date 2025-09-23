import * as fs from 'fs-extra';
import * as path from 'path';

export class TemplateManager {
  private templates: Map<string, string>;

  constructor() {
    this.templates = new Map();
    this.loadTemplates();
  }

  private loadTemplates(): void {
    const templateDir = path.join(__dirname);
    const templateFiles = ['api.md', 'guide.md', 'tutorial.md', 'reference.md'];

    for (const file of templateFiles) {
      const templatePath = path.join(templateDir, file);
      if (fs.existsSync(templatePath)) {
        const content = fs.readFileSync(templatePath, 'utf-8');
        const name = path.basename(file, '.md');
        this.templates.set(name, content);
      }
    }
  }

  getTemplate(name: string): string | undefined {
    return this.templates.get(name);
  }

  renderTemplate(name: string, data: Record<string, string>): string {
    const template = this.getTemplate(name);
    if (!template) {
      throw new Error(`Template ${name} not found`);
    }

    let rendered = template;
    for (const [key, value] of Object.entries(data)) {
      const regex = new RegExp(`{{${key}}}`, 'g');
      rendered = rendered.replace(regex, value || '');
    }

    return rendered;
  }

  listTemplates(): string[] {
    return Array.from(this.templates.keys());
  }
}

export const templateManager = new TemplateManager();
