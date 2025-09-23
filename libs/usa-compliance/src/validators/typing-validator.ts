/**
 * Typing Validator
 * Validates TypeScript type checking and strict mode compliance
 */

import { exec } from 'child_process';
import { promisify } from 'util';
import * as path from 'path';
import * as fs from 'fs/promises';
import { glob } from 'glob';
import {
  TypingConfig,
  CategoryDetails,
  FileCompliance,
  ComplianceIssue
} from '../types';

const execAsync = promisify(exec);

interface TypeScriptError {
  file: string;
  line: number;
  column: number;
  code: number;
  message: string;
  category: 'error' | 'warning' | 'message';
}

export class TypingValidator {
  /**
   * Validate typing compliance
   */
  async validate(
    projectPath: string,
    config: TypingConfig
  ): Promise<{
    passed: boolean;
    score: number;
    details: CategoryDetails;
  }> {
    if (!config.enabled) {
      return {
        passed: true,
        score: 100,
        details: {
          totalChecks: 0,
          passedChecks: 0,
          failedChecks: 0,
          skippedChecks: 0
        }
      };
    }

    try {
      // Check for TypeScript configuration
      const tsconfigPath = await this.findTsConfig(projectPath);
      if (!tsconfigPath) {
        return {
          passed: false,
          score: 0,
          details: {
            totalChecks: 1,
            passedChecks: 0,
            failedChecks: 1,
            skippedChecks: 0,
            metrics: { error: 'No tsconfig.json found' }
          }
        };
      }

      // Validate TypeScript configuration
      const configIssues = await this.validateTsConfig(tsconfigPath, config);
      
      // Run TypeScript compiler
      const compilerErrors = await this.runTypeChecker(projectPath, tsconfigPath);
      
      // Process results
      const fileCompliance: FileCompliance[] = [];
      const errorsByFile = new Map<string, TypeScriptError[]>();
      
      // Group errors by file
      for (const error of compilerErrors) {
        if (!errorsByFile.has(error.file)) {
          errorsByFile.set(error.file, []);
        }
        errorsByFile.get(error.file)!.push(error);
      }

      // Create file compliance entries
      for (const [filepath, errors] of errorsByFile) {
        const issues: ComplianceIssue[] = errors.map(error => ({
          type: error.category === 'error' ? 'error' : 'warning',
          rule: `TS${error.code}`,
          message: error.message,
          line: error.line,
          column: error.column,
          fixable: false
        }));

        fileCompliance.push({
          path: path.relative(projectPath, filepath),
          passed: errors.filter(e => e.category === 'error').length === 0,
          issues
        });
      }

      // Add config issues
      if (configIssues.length > 0) {
        fileCompliance.push({
          path: 'tsconfig.json',
          passed: false,
          issues: configIssues
        });
      }

      // Calculate metrics
      const totalErrors = compilerErrors.filter(e => e.category === 'error').length;
      const totalWarnings = compilerErrors.filter(e => e.category === 'warning').length;
      const passed = totalErrors === 0 && configIssues.filter(i => i.type === 'error').length === 0;

      // Calculate score
      const errorWeight = 5;
      const warningWeight = 1;
      const configWeight = 10;
      const maxDeductions = 100;
      
      const deductions = Math.min(
        (totalErrors * errorWeight) + 
        (totalWarnings * warningWeight) +
        (configIssues.filter(i => i.type === 'error').length * configWeight),
        maxDeductions
      );
      
      const score = Math.max(0, 100 - deductions);

      return {
        passed,
        score,
        details: {
          totalChecks: fileCompliance.length || 1,
          passedChecks: fileCompliance.filter(f => f.passed).length,
          failedChecks: fileCompliance.filter(f => !f.passed).length,
          skippedChecks: 0,
          metrics: {
            totalErrors,
            totalWarnings,
            configIssues: configIssues.length
          },
          files: fileCompliance
        }
      };
    } catch (error) {
      console.error('Typing validation failed:', error);
      return {
        passed: false,
        score: 0,
        details: {
          totalChecks: 0,
          passedChecks: 0,
          failedChecks: 0,
          skippedChecks: 0,
          metrics: { error: error.message }
        }
      };
    }
  }

  /**
   * Find TypeScript configuration file
   */
  private async findTsConfig(projectPath: string): Promise<string | null> {
    const configFiles = [
      'tsconfig.json',
      'tsconfig.base.json',
      'tsconfig.app.json'
    ];

    for (const file of configFiles) {
      const filepath = path.join(projectPath, file);
      try {
        await fs.access(filepath);
        return filepath;
      } catch {
        // File doesn't exist
      }
    }

    return null;
  }

  /**
   * Validate TypeScript configuration
   */
  private async validateTsConfig(
    tsconfigPath: string,
    config: TypingConfig
  ): Promise<ComplianceIssue[]> {
    const issues: ComplianceIssue[] = [];

    try {
      const content = await fs.readFile(tsconfigPath, 'utf-8');
      const tsconfig = JSON.parse(content);
      const compilerOptions = tsconfig.compilerOptions || {};

      // Check strict mode
      if (config.strict && !compilerOptions.strict) {
        issues.push({
          type: 'error',
          rule: 'strict-mode',
          message: 'TypeScript strict mode is not enabled',
          fixable: true,
          suggestion: 'Set "strict": true in compilerOptions'
        });
      }

      // Check specific strict flags
      if (config.noImplicitAny && !compilerOptions.noImplicitAny && !compilerOptions.strict) {
        issues.push({
          type: 'error',
          rule: 'no-implicit-any',
          message: 'noImplicitAny is not enabled',
          fixable: true,
          suggestion: 'Set "noImplicitAny": true in compilerOptions'
        });
      }

      if (config.strictNullChecks && !compilerOptions.strictNullChecks && !compilerOptions.strict) {
        issues.push({
          type: 'error',
          rule: 'strict-null-checks',
          message: 'strictNullChecks is not enabled',
          fixable: true,
          suggestion: 'Set "strictNullChecks": true in compilerOptions'
        });
      }

      if (config.noUnusedLocals && !compilerOptions.noUnusedLocals) {
        issues.push({
          type: 'warning',
          rule: 'no-unused-locals',
          message: 'noUnusedLocals is not enabled',
          fixable: true,
          suggestion: 'Set "noUnusedLocals": true to catch unused variables'
        });
      }

      if (config.noUnusedParameters && !compilerOptions.noUnusedParameters) {
        issues.push({
          type: 'warning',
          rule: 'no-unused-parameters',
          message: 'noUnusedParameters is not enabled',
          fixable: true,
          suggestion: 'Set "noUnusedParameters": true to catch unused parameters'
        });
      }

      // Check for JavaScript checking
      if (config.checkJs && !compilerOptions.checkJs) {
        issues.push({
          type: 'warning',
          rule: 'check-js',
          message: 'JavaScript files are not being type-checked',
          fixable: true,
          suggestion: 'Set "checkJs": true to type-check JavaScript files'
        });
      }

      // Check for declaration files
      if (!compilerOptions.declaration) {
        issues.push({
          type: 'warning',
          rule: 'declarations',
          message: 'TypeScript declaration files are not being generated',
          fixable: true,
          suggestion: 'Set "declaration": true to generate .d.ts files'
        });
      }

    } catch (error) {
      issues.push({
        type: 'error',
        rule: 'tsconfig-parse',
        message: `Failed to parse tsconfig.json: ${error.message}`,
        fixable: false
      });
    }

    return issues;
  }

  /**
   * Run TypeScript compiler
   */
  private async runTypeChecker(
    projectPath: string,
    tsconfigPath: string
  ): Promise<TypeScriptError[]> {
    try {
      // Run tsc with JSON reporter
      const { stdout, stderr } = await execAsync(
        `npx tsc --noEmit --pretty false --project ${tsconfigPath}`,
        { cwd: projectPath }
      );

      // Parse TypeScript errors from output
      return this.parseTypeScriptOutput(stderr || stdout, projectPath);
    } catch (error: any) {
      // TypeScript returns non-zero exit code when there are errors
      // Parse the errors from the output
      if (error.stderr || error.stdout) {
        return this.parseTypeScriptOutput(error.stderr || error.stdout, projectPath);
      }
      return [];
    }
  }

  /**
   * Parse TypeScript compiler output
   */
  private parseTypeScriptOutput(output: string, projectPath: string): TypeScriptError[] {
    const errors: TypeScriptError[] = [];
    const lines = output.split('\n');
    
    // TypeScript error format: file(line,col): error TS####: message
    const errorRegex = /^(.+)\((\d+),(\d+)\): (\w+) TS(\d+): (.+)$/;
    
    for (const line of lines) {
      const match = line.match(errorRegex);
      if (match) {
        const [, file, lineNum, colNum, category, code, message] = match;
        errors.push({
          file: path.resolve(projectPath, file),
          line: parseInt(lineNum, 10),
          column: parseInt(colNum, 10),
          code: parseInt(code, 10),
          message: message.trim(),
          category: category.toLowerCase() as 'error' | 'warning' | 'message'
        });
      }
    }

    return errors;
  }
}
