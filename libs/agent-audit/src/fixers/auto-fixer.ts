/**
 * @fileoverview Auto-fixer for common audit findings
 * @module @forge/agent-audit/fixers
 * @version 1.0.0
 */

import * as fs from 'fs/promises';
import * as path from 'path';
import {
  AuditFinding,
  AutoFixResult,
  CodeChange,
  CodeLocation,
} from '../types';
import { AutoFixError } from '../errors';

/**
 * Auto-fix configuration
 */
export interface AutoFixerConfig {
  dryRun?: boolean;
  backup?: boolean;
  maxChangesPerFile?: number;
  excludeRules?: string[];
  customFixers?: Map<string, FixerFunction>;
}

/**
 * Fixer function type
 */
export type FixerFunction = (
  finding: AuditFinding,
  sourceCode: string
) => Promise<CodeChange | null>;

/**
 * Auto-fixer for common issues
 */
export class AutoFixer {
  private config: AutoFixerConfig;
  private fixers: Map<string, FixerFunction>;
  private backupDir: string;

  constructor(config: AutoFixerConfig = {}) {
    this.config = {
      dryRun: false,
      backup: true,
      maxChangesPerFile: 100,
      excludeRules: [],
      ...config,
    };

    this.backupDir = path.join(process.cwd(), '.forge', 'audit-backups');
    this.fixers = this.initializeFixers();
    
    // Add custom fixers
    if (config.customFixers) {
      for (const [rule, fixer] of config.customFixers) {
        this.fixers.set(rule, fixer);
      }
    }
  }

  /**
   * Initialize built-in fixers
   */
  private initializeFixers(): Map<string, FixerFunction> {
    const fixers = new Map<string, FixerFunction>();

    // ESLint fixers
    fixers.set('semi', this.fixMissingSemicolon.bind(this));
    fixers.set('quotes', this.fixQuotes.bind(this));
    fixers.set('indent', this.fixIndentation.bind(this));
    fixers.set('no-trailing-spaces', this.fixTrailingSpaces.bind(this));
    fixers.set('comma-dangle', this.fixCommaDangle.bind(this));
    fixers.set('arrow-parens', this.fixArrowParens.bind(this));
    fixers.set('object-curly-spacing', this.fixObjectSpacing.bind(this));
    fixers.set('array-bracket-spacing', this.fixArraySpacing.bind(this));
    fixers.set('no-multiple-empty-lines', this.fixMultipleEmptyLines.bind(this));
    fixers.set('eol-last', this.fixEOL.bind(this));

    // TypeScript fixers
    fixers.set('no-any', this.fixAnyType.bind(this));
    fixers.set('no-unused-vars', this.fixUnusedVars.bind(this));
    fixers.set('explicit-return-type', this.fixMissingReturnType.bind(this));
    fixers.set('no-var', this.fixVar.bind(this));
    fixers.set('prefer-const', this.fixPreferConst.bind(this));

    // Security fixers
    fixers.set('no-eval', this.removeEval.bind(this));
    fixers.set('no-console', this.removeConsole.bind(this));
    
    // Documentation fixers
    fixers.set('require-jsdoc', this.addJSDoc.bind(this));

    return fixers;
  }

  /**
   * Apply auto-fix for a finding
   */
  public async fix(finding: AuditFinding): Promise<AutoFixResult> {
    // Check if rule is excluded
    if (this.config.excludeRules?.includes(finding.rule)) {
      return {
        finding,
        fixed: false,
        error: new Error('Rule is excluded from auto-fix'),
      };
    }

    // Check if fixer exists
    const fixer = this.fixers.get(finding.rule);
    if (!fixer) {
      return {
        finding,
        fixed: false,
        error: new Error(`No fixer available for rule: ${finding.rule}`),
      };
    }

    try {
      // Read file content
      const sourceCode = await fs.readFile(finding.location.file, 'utf-8');

      // Apply fix
      const change = await fixer(finding, sourceCode);
      
      if (!change) {
        return {
          finding,
          fixed: false,
          error: new Error('Fixer could not generate a fix'),
        };
      }

      // Create backup if enabled
      if (this.config.backup && !this.config.dryRun) {
        await this.createBackup(finding.location.file, sourceCode);
      }

      // Apply change if not dry run
      if (!this.config.dryRun) {
        await fs.writeFile(finding.location.file, change.after, 'utf-8');
      }

      return {
        finding,
        fixed: true,
        changes: [change],
      };

    } catch (error) {
      return {
        finding,
        fixed: false,
        error: error instanceof Error ? error : new Error(String(error)),
      };
    }
  }

  /**
   * Apply multiple fixes
   */
  public async fixMultiple(findings: AuditFinding[]): Promise<AutoFixResult[]> {
    const results: AutoFixResult[] = [];
    
    // Group findings by file
    const byFile = this.groupByFile(findings);
    
    for (const [file, fileFindings] of byFile) {
      // Limit changes per file
      const toFix = fileFindings.slice(0, this.config.maxChangesPerFile);
      
      for (const finding of toFix) {
        const result = await this.fix(finding);
        results.push(result);
      }
    }
    
    return results;
  }

  /**
   * Group findings by file
   */
  private groupByFile(findings: AuditFinding[]): Map<string, AuditFinding[]> {
    const grouped = new Map<string, AuditFinding[]>();
    
    for (const finding of findings) {
      const file = finding.location.file;
      if (!grouped.has(file)) {
        grouped.set(file, []);
      }
      grouped.get(file)!.push(finding);
    }
    
    return grouped;
  }

  /**
   * Create backup of file
   */
  private async createBackup(file: string, content: string): Promise<void> {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupFile = path.join(
      this.backupDir,
      `${path.basename(file)}.${timestamp}.backup`
    );
    
    await fs.mkdir(this.backupDir, { recursive: true });
    await fs.writeFile(backupFile, content, 'utf-8');
  }

  // Built-in fixer implementations

  private async fixMissingSemicolon(
    finding: AuditFinding,
    sourceCode: string
  ): Promise<CodeChange | null> {
    const lines = sourceCode.split('\n');
    const lineIndex = finding.location.line - 1;
    
    if (lineIndex >= lines.length) return null;
    
    const line = lines[lineIndex];
    const fixed = line.trimRight() + ';';
    lines[lineIndex] = fixed;
    
    return {
      file: finding.location.file,
      before: sourceCode,
      after: lines.join('\n'),
      location: finding.location,
    };
  }

  private async fixQuotes(
    finding: AuditFinding,
    sourceCode: string
  ): Promise<CodeChange | null> {
    // Convert double quotes to single quotes
    const fixed = sourceCode.replace(/"([^"]*)"/g, "'$1'");
    
    return {
      file: finding.location.file,
      before: sourceCode,
      after: fixed,
      location: finding.location,
    };
  }

  private async fixIndentation(
    finding: AuditFinding,
    sourceCode: string
  ): Promise<CodeChange | null> {
    const lines = sourceCode.split('\n');
    const fixed = lines.map(line => {
      // Replace tabs with 2 spaces
      return line.replace(/\t/g, '  ');
    });
    
    return {
      file: finding.location.file,
      before: sourceCode,
      after: fixed.join('\n'),
      location: finding.location,
    };
  }

  private async fixTrailingSpaces(
    finding: AuditFinding,
    sourceCode: string
  ): Promise<CodeChange | null> {
    const lines = sourceCode.split('\n');
    const fixed = lines.map(line => line.trimRight());
    
    return {
      file: finding.location.file,
      before: sourceCode,
      after: fixed.join('\n'),
      location: finding.location,
    };
  }

  private async fixCommaDangle(
    finding: AuditFinding,
    sourceCode: string
  ): Promise<CodeChange | null> {
    // Add trailing commas to multiline objects/arrays
    const fixed = sourceCode
      .replace(/([^,])\n\s*\}/g, '$1,\n}')
      .replace(/([^,])\n\s*\]/g, '$1,\n]');
    
    return {
      file: finding.location.file,
      before: sourceCode,
      after: fixed,
      location: finding.location,
    };
  }

  private async fixArrowParens(
    finding: AuditFinding,
    sourceCode: string
  ): Promise<CodeChange | null> {
    // Add parentheses to arrow function parameters
    const fixed = sourceCode.replace(/(\w+)\s*=>/g, '($1) =>');
    
    return {
      file: finding.location.file,
      before: sourceCode,
      after: fixed,
      location: finding.location,
    };
  }

  private async fixObjectSpacing(
    finding: AuditFinding,
    sourceCode: string
  ): Promise<CodeChange | null> {
    // Add spaces inside object braces
    const fixed = sourceCode
      .replace(/\{([^}])/g, '{ $1')
      .replace(/([^{])\}/g, '$1 }');
    
    return {
      file: finding.location.file,
      before: sourceCode,
      after: fixed,
      location: finding.location,
    };
  }

  private async fixArraySpacing(
    finding: AuditFinding,
    sourceCode: string
  ): Promise<CodeChange | null> {
    // Remove spaces inside array brackets
    const fixed = sourceCode
      .replace(/\[\s+/g, '[')
      .replace(/\s+\]/g, ']');
    
    return {
      file: finding.location.file,
      before: sourceCode,
      after: fixed,
      location: finding.location,
    };
  }

  private async fixMultipleEmptyLines(
    finding: AuditFinding,
    sourceCode: string
  ): Promise<CodeChange | null> {
    // Replace multiple empty lines with single empty line
    const fixed = sourceCode.replace(/\n\n\n+/g, '\n\n');
    
    return {
      file: finding.location.file,
      before: sourceCode,
      after: fixed,
      location: finding.location,
    };
  }

  private async fixEOL(
    finding: AuditFinding,
    sourceCode: string
  ): Promise<CodeChange | null> {
    // Ensure file ends with newline
    const fixed = sourceCode.endsWith('\n') ? sourceCode : sourceCode + '\n';
    
    return {
      file: finding.location.file,
      before: sourceCode,
      after: fixed,
      location: finding.location,
    };
  }

  private async fixAnyType(
    finding: AuditFinding,
    sourceCode: string
  ): Promise<CodeChange | null> {
    // Replace any with unknown
    const lines = sourceCode.split('\n');
    const lineIndex = finding.location.line - 1;
    
    if (lineIndex >= lines.length) return null;
    
    lines[lineIndex] = lines[lineIndex].replace(/:\s*any\b/g, ': unknown');
    
    return {
      file: finding.location.file,
      before: sourceCode,
      after: lines.join('\n'),
      location: finding.location,
    };
  }

  private async fixUnusedVars(
    finding: AuditFinding,
    sourceCode: string
  ): Promise<CodeChange | null> {
    // Prefix unused vars with underscore
    const lines = sourceCode.split('\n');
    const lineIndex = finding.location.line - 1;
    
    if (lineIndex >= lines.length) return null;
    
    // Simple replacement - would need more complex AST analysis in practice
    lines[lineIndex] = lines[lineIndex].replace(
      /\b(const|let|var)\s+(\w+)/,
      '$1 _$2'
    );
    
    return {
      file: finding.location.file,
      before: sourceCode,
      after: lines.join('\n'),
      location: finding.location,
    };
  }

  private async fixMissingReturnType(
    finding: AuditFinding,
    sourceCode: string
  ): Promise<CodeChange | null> {
    // Add void return type to functions without return type
    const lines = sourceCode.split('\n');
    const lineIndex = finding.location.line - 1;
    
    if (lineIndex >= lines.length) return null;
    
    lines[lineIndex] = lines[lineIndex].replace(
      /function\s+(\w+)\s*\([^)]*\)\s*\{/,
      'function $1(...args: any[]): void {'
    );
    
    return {
      file: finding.location.file,
      before: sourceCode,
      after: lines.join('\n'),
      location: finding.location,
    };
  }

  private async fixVar(
    finding: AuditFinding,
    sourceCode: string
  ): Promise<CodeChange | null> {
    // Replace var with let
    const lines = sourceCode.split('\n');
    const lineIndex = finding.location.line - 1;
    
    if (lineIndex >= lines.length) return null;
    
    lines[lineIndex] = lines[lineIndex].replace(/\bvar\b/g, 'let');
    
    return {
      file: finding.location.file,
      before: sourceCode,
      after: lines.join('\n'),
      location: finding.location,
    };
  }

  private async fixPreferConst(
    finding: AuditFinding,
    sourceCode: string
  ): Promise<CodeChange | null> {
    // Replace let with const for never reassigned variables
    const lines = sourceCode.split('\n');
    const lineIndex = finding.location.line - 1;
    
    if (lineIndex >= lines.length) return null;
    
    // Simple replacement - would need flow analysis in practice
    lines[lineIndex] = lines[lineIndex].replace(/\blet\b/, 'const');
    
    return {
      file: finding.location.file,
      before: sourceCode,
      after: lines.join('\n'),
      location: finding.location,
    };
  }

  private async removeEval(
    finding: AuditFinding,
    sourceCode: string
  ): Promise<CodeChange | null> {
    const lines = sourceCode.split('\n');
    const lineIndex = finding.location.line - 1;
    
    if (lineIndex >= lines.length) return null;
    
    // Comment out eval statements
    lines[lineIndex] = '// SECURITY: ' + lines[lineIndex];
    
    return {
      file: finding.location.file,
      before: sourceCode,
      after: lines.join('\n'),
      location: finding.location,
    };
  }

  private async removeConsole(
    finding: AuditFinding,
    sourceCode: string
  ): Promise<CodeChange | null> {
    const lines = sourceCode.split('\n');
    const lineIndex = finding.location.line - 1;
    
    if (lineIndex >= lines.length) return null;
    
    // Comment out console statements
    lines[lineIndex] = '// ' + lines[lineIndex];
    
    return {
      file: finding.location.file,
      before: sourceCode,
      after: lines.join('\n'),
      location: finding.location,
    };
  }

  private async addJSDoc(
    finding: AuditFinding,
    sourceCode: string
  ): Promise<CodeChange | null> {
    const lines = sourceCode.split('\n');
    const lineIndex = finding.location.line - 1;
    
    if (lineIndex >= lines.length) return null;
    
    // Add basic JSDoc comment
    const indent = lines[lineIndex].match(/^\s*/)?.[0] || '';
    const jsDoc = [
      `${indent}/**`,
      `${indent} * TODO: Add description`,
      `${indent} */`,
    ];
    
    lines.splice(lineIndex, 0, ...jsDoc);
    
    return {
      file: finding.location.file,
      before: sourceCode,
      after: lines.join('\n'),
      location: finding.location,
    };
  }

  /**
   * Register custom fixer
   */
  public registerFixer(rule: string, fixer: FixerFunction): void {
    this.fixers.set(rule, fixer);
  }

  /**
   * Check if fixer is available
   */
  public hasFixerForRule(rule: string): boolean {
    return this.fixers.has(rule);
  }

  /**
   * Get available fixer rules
   */
  public getAvailableFixers(): string[] {
    return Array.from(this.fixers.keys());
  }
}
