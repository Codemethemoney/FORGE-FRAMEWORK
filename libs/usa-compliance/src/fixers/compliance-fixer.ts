/**
 * Compliance Fixer
 * Automatically fixes compliance issues where possible
 */

import { exec } from 'child_process';
import { promisify } from 'util';
import * as path from 'path';
import * as fs from 'fs/promises';
import {
  ComplianceResult,
  FixResult,
  ComplianceViolation
} from '../types';

const execAsync = promisify(exec);

export class ComplianceFixer {
  /**
   * Fix compliance issues
   */
  async fix(
    result: ComplianceResult,
    projectPath: string
  ): Promise<FixResult> {
    const fixResult: FixResult = {
      fixed: false,
      filesFixed: 0,
      issuesFixed: 0,
      remaining: 0,
      errors: []
    };

    try {
      // Group violations by category for efficient fixing
      const violationsByCategory = this.groupViolationsByCategory(result.violations);

      // Fix linting issues
      if (violationsByCategory.has('linting')) {
        const lintingFix = await this.fixLinting(projectPath);
        fixResult.issuesFixed += lintingFix.issuesFixed;
        fixResult.filesFixed += lintingFix.filesFixed;
        if (lintingFix.errors) {
          fixResult.errors?.push(...lintingFix.errors);
        }
      }

      // Fix TypeScript configuration issues
      if (violationsByCategory.has('typing')) {
        const typingFix = await this.fixTypingConfig(projectPath, result);
        fixResult.issuesFixed += typingFix.issuesFixed;
        fixResult.filesFixed += typingFix.filesFixed;
        if (typingFix.errors) {
          fixResult.errors?.push(...typingFix.errors);
        }
      }

      // Fix missing documentation files
      if (violationsByCategory.has('documentation')) {
        const docFix = await this.fixDocumentation(projectPath, result);
        fixResult.issuesFixed += docFix.issuesFixed;
        fixResult.filesFixed += docFix.filesFixed;
        if (docFix.errors) {
          fixResult.errors?.push(...docFix.errors);
        }
      }

      // Fix security vulnerabilities
      if (violationsByCategory.has('security')) {
        const securityFix = await this.fixSecurity(projectPath);
        fixResult.issuesFixed += securityFix.issuesFixed;
        if (securityFix.errors) {
          fixResult.errors?.push(...securityFix.errors);
        }
      }

      // Fix missing license file
      if (violationsByCategory.has('licensing')) {
        const licenseFix = await this.fixLicense(projectPath, result);
        fixResult.issuesFixed += licenseFix.issuesFixed;
        fixResult.filesFixed += licenseFix.filesFixed;
        if (licenseFix.errors) {
          fixResult.errors?.push(...licenseFix.errors);
        }
      }

      // Calculate remaining issues
      const totalFixable = result.violations.filter(v => v.fixable).length;
      fixResult.remaining = totalFixable - fixResult.issuesFixed;
      fixResult.fixed = fixResult.issuesFixed > 0;

    } catch (error) {
      fixResult.errors?.push(`General fix error: ${error.message}`);
    }

    return fixResult;
  }

  /**
   * Group violations by category
   */
  private groupViolationsByCategory(
    violations: ComplianceViolation[]
  ): Map<string, ComplianceViolation[]> {
    const grouped = new Map<string, ComplianceViolation[]>();
    
    for (const violation of violations) {
      if (!grouped.has(violation.category)) {
        grouped.set(violation.category, []);
      }
      grouped.get(violation.category)!.push(violation);
    }

    return grouped;
  }

  /**
   * Fix linting issues
   */
  private async fixLinting(projectPath: string): Promise<FixResult> {
    try {
      // Run ESLint with fix flag
      const { stdout, stderr } = await execAsync(
        'npx eslint . --ext .js,.jsx,.ts,.tsx --fix',
        { cwd: projectPath }
      );

      // Parse output to count fixed issues
      const fixedMatch = stdout.match(/(\d+) problems? \((\d+) errors?, (\d+) warnings?\)/);
      const issuesFixed = fixedMatch ? parseInt(fixedMatch[1], 10) : 0;

      return {
        fixed: issuesFixed > 0,
        filesFixed: 0, // ESLint doesn't report this easily
        issuesFixed,
        remaining: 0
      };
    } catch (error) {
      // ESLint returns non-zero exit code even after fixing
      // Try to parse the output anyway
      return {
        fixed: false,
        filesFixed: 0,
        issuesFixed: 0,
        remaining: 0,
        errors: [`Linting fix failed: ${error.message}`]
      };
    }
  }

  /**
   * Fix TypeScript configuration issues
   */
  private async fixTypingConfig(
    projectPath: string,
    result: ComplianceResult
  ): Promise<FixResult> {
    let issuesFixed = 0;
    let filesFixed = 0;
    const errors: string[] = [];

    try {
      const tsconfigPath = path.join(projectPath, 'tsconfig.json');
      const exists = await this.fileExists(tsconfigPath);

      if (!exists) {
        // Create default tsconfig
        const defaultConfig = {
          compilerOptions: {
            target: 'ES2020',
            module: 'commonjs',
            lib: ['ES2020'],
            outDir: './dist',
            rootDir: './src',
            strict: true,
            esModuleInterop: true,
            skipLibCheck: true,
            forceConsistentCasingInFileNames: true,
            declaration: true,
            declarationMap: true,
            sourceMap: true,
            noUnusedLocals: true,
            noUnusedParameters: true,
            noImplicitReturns: true,
            noFallthroughCasesInSwitch: true
          },
          include: ['src/**/*'],
          exclude: ['node_modules', 'dist', 'coverage']
        };

        await fs.writeFile(
          tsconfigPath,
          JSON.stringify(defaultConfig, null, 2)
        );
        filesFixed++;
        issuesFixed++;
      } else {
        // Update existing tsconfig
        const content = await fs.readFile(tsconfigPath, 'utf-8');
        const config = JSON.parse(content);

        // Find typing violations to fix
        const typingViolations = result.violations.filter(
          v => v.category === 'typing' && v.fixable
        );

        let modified = false;

        for (const violation of typingViolations) {
          if (violation.rule === 'strict-mode') {
            config.compilerOptions = config.compilerOptions || {};
            config.compilerOptions.strict = true;
            modified = true;
            issuesFixed++;
          } else if (violation.rule === 'no-implicit-any') {
            config.compilerOptions = config.compilerOptions || {};
            config.compilerOptions.noImplicitAny = true;
            modified = true;
            issuesFixed++;
          } else if (violation.rule === 'strict-null-checks') {
            config.compilerOptions = config.compilerOptions || {};
            config.compilerOptions.strictNullChecks = true;
            modified = true;
            issuesFixed++;
          }
        }

        if (modified) {
          await fs.writeFile(
            tsconfigPath,
            JSON.stringify(config, null, 2)
          );
          filesFixed++;
        }
      }
    } catch (error) {
      errors.push(`TypeScript config fix failed: ${error.message}`);
    }

    return {
      fixed: issuesFixed > 0,
      filesFixed,
      issuesFixed,
      remaining: 0,
      errors: errors.length > 0 ? errors : undefined
    };
  }

  /**
   * Fix documentation issues
   */
  private async fixDocumentation(
    projectPath: string,
    result: ComplianceResult
  ): Promise<FixResult> {
    let issuesFixed = 0;
    let filesFixed = 0;
    const errors: string[] = [];

    const docViolations = result.violations.filter(
      v => v.category === 'documentation' && v.fixable
    );

    for (const violation of docViolations) {
      try {
        if (violation.rule === 'missing-readme') {
          await this.createReadme(projectPath);
          filesFixed++;
          issuesFixed++;
        } else if (violation.rule === 'missing-changelog') {
          await this.createChangelog(projectPath);
          filesFixed++;
          issuesFixed++;
        } else if (violation.rule === 'missing-contributing') {
          await this.createContributing(projectPath);
          filesFixed++;
          issuesFixed++;
        }
      } catch (error) {
        errors.push(`Documentation fix failed: ${error.message}`);
      }
    }

    return {
      fixed: issuesFixed > 0,
      filesFixed,
      issuesFixed,
      remaining: 0,
      errors: errors.length > 0 ? errors : undefined
    };
  }

  /**
   * Fix security vulnerabilities
   */
  private async fixSecurity(projectPath: string): Promise<FixResult> {
    try {
      // Detect package manager
      const hasYarnLock = await this.fileExists(path.join(projectPath, 'yarn.lock'));
      const hasPnpmLock = await this.fileExists(path.join(projectPath, 'pnpm-lock.yaml'));

      let command: string;
      if (hasPnpmLock) {
        command = 'pnpm audit --fix';
      } else if (hasYarnLock) {
        // Yarn doesn't have audit fix, need to update packages
        command = 'yarn upgrade --latest';
      } else {
        command = 'npm audit fix';
      }

      await execAsync(command, { cwd: projectPath });

      return {
        fixed: true,
        filesFixed: 0,
        issuesFixed: 1, // Can't easily count individual fixes
        remaining: 0
      };
    } catch (error) {
      return {
        fixed: false,
        filesFixed: 0,
        issuesFixed: 0,
        remaining: 0,
        errors: [`Security fix failed: ${error.message}`]
      };
    }
  }

  /**
   * Fix license issues
   */
  private async fixLicense(
    projectPath: string,
    result: ComplianceResult
  ): Promise<FixResult> {
    let issuesFixed = 0;
    let filesFixed = 0;

    try {
      const licenseViolations = result.violations.filter(
        v => v.category === 'licensing' && v.rule === 'license-file'
      );

      if (licenseViolations.length > 0) {
        await this.createLicense(projectPath);
        filesFixed++;
        issuesFixed++;
      }

      return {
        fixed: issuesFixed > 0,
        filesFixed,
        issuesFixed,
        remaining: 0
      };
    } catch (error) {
      return {
        fixed: false,
        filesFixed: 0,
        issuesFixed: 0,
        remaining: 0,
        errors: [`License fix failed: ${error.message}`]
      };
    }
  }

  /**
   * Create README file
   */
  private async createReadme(projectPath: string): Promise<void> {
    const packageJsonPath = path.join(projectPath, 'package.json');
    let projectName = 'Project';
    let description = 'A new project';

    try {
      const packageJson = JSON.parse(await fs.readFile(packageJsonPath, 'utf-8'));
      projectName = packageJson.name || projectName;
      description = packageJson.description || description;
    } catch {
      // Use defaults if package.json doesn't exist
    }

    const content = `# ${projectName}

${description}

## Installation

\`\`\`bash
npm install
\`\`\`

## Usage

\`\`\`bash
npm start
\`\`\`

## Development

\`\`\`bash
npm run dev
\`\`\`

## Testing

\`\`\`bash
npm test
\`\`\`

## Contributing

Please read [CONTRIBUTING.md](CONTRIBUTING.md) for details on our code of conduct and the process for submitting pull requests.

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
`;

    await fs.writeFile(path.join(projectPath, 'README.md'), content);
  }

  /**
   * Create CHANGELOG file
   */
  private async createChangelog(projectPath: string): Promise<void> {
    const content = `# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- Initial project setup

### Changed
- None

### Deprecated
- None

### Removed
- None

### Fixed
- None

### Security
- None
`;

    await fs.writeFile(path.join(projectPath, 'CHANGELOG.md'), content);
  }

  /**
   * Create CONTRIBUTING file
   */
  private async createContributing(projectPath: string): Promise<void> {
    const content = `# Contributing

We love your input! We want to make contributing to this project as easy and transparent as possible, whether it's:

- Reporting a bug
- Discussing the current state of the code
- Submitting a fix
- Proposing new features
- Becoming a maintainer

## Development Process

We use GitHub to host code, to track issues and feature requests, as well as accept pull requests.

1. Fork the repo and create your branch from \`main\`.
2. If you've added code that should be tested, add tests.
3. If you've changed APIs, update the documentation.
4. Ensure the test suite passes.
5. Make sure your code lints.
6. Issue that pull request!

## Any contributions you make will be under the MIT Software License

In short, when you submit code changes, your submissions are understood to be under the same [MIT License](LICENSE) that covers the project. Feel free to contact the maintainers if that's a concern.

## Report bugs using GitHub's [issue tracker]

We use GitHub issues to track public bugs. Report a bug by [opening a new issue](); it's that easy!

## Write bug reports with detail, background, and sample code

**Great Bug Reports** tend to have:

- A quick summary and/or background
- Steps to reproduce
  - Be specific!
  - Give sample code if you can.
- What you expected would happen
- What actually happens
- Notes (possibly including why you think this might be happening, or stuff you tried that didn't work)

## Use a Consistent Coding Style

* 2 spaces for indentation rather than tabs
* You can try running \`npm run lint\` for style unification

## License

By contributing, you agree that your contributions will be licensed under its MIT License.
`;

    await fs.writeFile(path.join(projectPath, 'CONTRIBUTING.md'), content);
  }

  /**
   * Create LICENSE file
   */
  private async createLicense(projectPath: string): Promise<void> {
    const year = new Date().getFullYear();
    let author = 'Your Name';

    try {
      const packageJson = JSON.parse(
        await fs.readFile(path.join(projectPath, 'package.json'), 'utf-8')
      );
      author = packageJson.author || author;
    } catch {
      // Use default if package.json doesn't exist
    }

    const content = `MIT License

Copyright (c) ${year} ${author}

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
`;

    await fs.writeFile(path.join(projectPath, 'LICENSE'), content);
  }

  /**
   * Check if file exists
   */
  private async fileExists(filepath: string): Promise<boolean> {
    try {
      await fs.access(filepath);
      return true;
    } catch {
      return false;
    }
  }
}
