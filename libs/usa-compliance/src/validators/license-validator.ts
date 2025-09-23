/**
 * License Validator
 * Validates license compliance for dependencies and project files
 */

import * as path from 'path';
import * as fs from 'fs/promises';
import { exec } from 'child_process';
import { promisify } from 'util';
import * as licenseChecker from 'license-checker';
import * as spdxParse from 'spdx-expression-parse';
import spdxLicenseIds from 'spdx-license-ids';
import {
  LicenseConfig,
  CategoryDetails,
  FileCompliance,
  ComplianceIssue,
  LicenseValidation,
  PackageLicense,
  LicenseViolation
} from '../types';

const execAsync = promisify(exec);

export class LicenseValidator {
  private approvedLicenses = new Set([
    'MIT',
    'Apache-2.0',
    'BSD-2-Clause',
    'BSD-3-Clause',
    'ISC',
    'CC0-1.0',
    'CC-BY-3.0',
    'CC-BY-4.0',
    'Unlicense',
    'WTFPL',
    'BSL-1.0'
  ]);

  private restrictedLicenses = new Set([
    'GPL-2.0',
    'GPL-3.0',
    'AGPL-3.0',
    'LGPL-2.1',
    'LGPL-3.0',
    'MPL-2.0',
    'EPL-1.0',
    'EPL-2.0',
    'CDDL-1.0',
    'CDDL-1.1'
  ]);

  /**
   * Validate license compliance
   */
  async validate(
    projectPath: string,
    config: LicenseConfig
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
      const fileCompliance: FileCompliance[] = [];
      const issues: ComplianceIssue[] = [];

      // Check for license file
      if (config.requireLicense) {
        const hasLicense = await this.checkLicenseFile(projectPath, config.licenseFile);
        if (!hasLicense) {
          issues.push({
            type: 'error',
            rule: 'license-file',
            message: 'Project license file is missing',
            fixable: true,
            suggestion: 'Add a LICENSE or LICENSE.md file'
          });
        }
      }

      // Check dependency licenses
      let licenseValidation: LicenseValidation | null = null;
      if (config.checkDependencies) {
        licenseValidation = await this.checkDependencyLicenses(
          projectPath,
          config
        );

        // Process violations
        for (const violation of licenseValidation.violations) {
          issues.push({
            type: violation.severity === 'critical' ? 'error' : 'warning',
            rule: `license-${violation.reason}`,
            message: `${violation.package}: ${violation.license} license ${violation.reason}`,
            fixable: false,
            suggestion: violation.suggestion
          });
        }

        // Add unknown licenses as warnings
        for (const unknown of licenseValidation.unknown) {
          issues.push({
            type: 'warning',
            rule: 'license-unknown',
            message: `${unknown}: License could not be determined`,
            fixable: false,
            suggestion: 'Check package documentation for license information'
          });
        }
      }

      // Create file compliance entry
      if (issues.length > 0) {
        fileCompliance.push({
          path: 'package.json',
          passed: issues.filter(i => i.type === 'error').length === 0,
          issues
        });
      }

      // Calculate metrics
      const totalPackages = licenseValidation?.packages.length || 0;
      const violationCount = licenseValidation?.violations.length || 0;
      const unknownCount = licenseValidation?.unknown.length || 0;
      const passed = issues.filter(i => i.type === 'error').length === 0;

      // Calculate score
      let score = 100;
      if (totalPackages > 0) {
        const problematicPackages = violationCount + unknownCount;
        score = Math.round(((totalPackages - problematicPackages) / totalPackages) * 100);
      }

      return {
        passed,
        score,
        details: {
          totalChecks: totalPackages,
          passedChecks: totalPackages - violationCount - unknownCount,
          failedChecks: violationCount,
          skippedChecks: unknownCount,
          metrics: {
            totalPackages,
            violations: violationCount,
            unknown: unknownCount,
            approved: licenseValidation?.packages.filter(p => p.allowed).length || 0
          },
          files: fileCompliance
        }
      };
    } catch (error) {
      console.error('License validation failed:', error);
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
   * Check for license file existence
   */
  private async checkLicenseFile(
    projectPath: string,
    customFile?: string
  ): Promise<boolean> {
    const licenseFiles = customFile ? [customFile] : [
      'LICENSE',
      'LICENSE.md',
      'LICENSE.txt',
      'LICENCE',
      'LICENCE.md',
      'LICENCE.txt',
      'license',
      'license.md',
      'license.txt'
    ];

    for (const file of licenseFiles) {
      const filepath = path.join(projectPath, file);
      try {
        await fs.access(filepath);
        return true;
      } catch {
        // File doesn't exist
      }
    }

    return false;
  }

  /**
   * Check dependency licenses
   */
  private async checkDependencyLicenses(
    projectPath: string,
    config: LicenseConfig
  ): Promise<LicenseValidation> {
    return new Promise((resolve) => {
      const options: any = {
        start: projectPath,
        production: !config.checkDevDependencies,
        excludePackages: config.excludePackages?.join(';')
      };

      licenseChecker.init(options, (err: Error | null, packages: any) => {
        if (err) {
          console.error('License checker error:', err);
          resolve({
            valid: false,
            packages: [],
            violations: [],
            unknown: []
          });
          return;
        }

        const allowedLicenses = new Set(
          config.allowedLicenses || Array.from(this.approvedLicenses)
        );
        const prohibitedLicenses = new Set(
          config.prohibitedLicenses || Array.from(this.restrictedLicenses)
        );

        const packageLicenses: PackageLicense[] = [];
        const violations: LicenseViolation[] = [];
        const unknown: string[] = [];

        for (const [packageName, info] of Object.entries(packages)) {
          const license = this.normalizeLicense(info.licenses || info.license);
          
          if (!license || license === 'UNKNOWN') {
            unknown.push(packageName);
            continue;
          }

          const isAllowed = this.isLicenseAllowed(license, allowedLicenses);
          const isProhibited = this.isLicenseProhibited(license, prohibitedLicenses);

          packageLicenses.push({
            name: packageName,
            version: info.version || 'unknown',
            license,
            licenseFile: info.licenseFile,
            repository: info.repository,
            publisher: info.publisher,
            allowed: isAllowed && !isProhibited
          });

          if (isProhibited) {
            violations.push({
              package: packageName,
              license,
              reason: 'prohibited',
              severity: 'critical',
              suggestion: `Remove or replace ${packageName} - ${license} license is prohibited`
            });
          } else if (!isAllowed) {
            violations.push({
              package: packageName,
              license,
              reason: 'unknown',
              severity: 'high',
              suggestion: `Review ${packageName} license (${license}) for compatibility`
            });
          }
        }

        resolve({
          valid: violations.length === 0,
          packages: packageLicenses,
          violations,
          unknown
        });
      });
    });
  }

  /**
   * Normalize license string
   */
  private normalizeLicense(license: any): string {
    if (!license) return 'UNKNOWN';
    
    // Handle array of licenses
    if (Array.isArray(license)) {
      return license.map(l => this.normalizeLicense(l)).join(' OR ');
    }

    // Handle object format
    if (typeof license === 'object') {
      if (license.type) {
        return this.normalizeLicense(license.type);
      }
      return 'UNKNOWN';
    }

    // Clean up license string
    let normalized = String(license).trim();
    
    // Remove common prefixes/suffixes
    normalized = normalized
      .replace(/^[(\[]/, '')
      .replace(/[)\]]$/, '')
      .replace(/\s+/g, ' ');

    // Try to match SPDX identifier
    const spdxMatch = spdxLicenseIds.find(
      id => id.toLowerCase() === normalized.toLowerCase()
    );
    
    if (spdxMatch) {
      return spdxMatch;
    }

    // Common mappings
    const mappings: Record<string, string> = {
      'Apache 2.0': 'Apache-2.0',
      'Apache License 2.0': 'Apache-2.0',
      'Apache-2': 'Apache-2.0',
      'BSD': 'BSD-3-Clause',
      'BSD-3': 'BSD-3-Clause',
      'BSD-2': 'BSD-2-Clause',
      'GNU GPL v3': 'GPL-3.0',
      'GNU GPLv3': 'GPL-3.0',
      'GNU GPL v2': 'GPL-2.0',
      'GNU GPLv2': 'GPL-2.0'
    };

    for (const [pattern, spdx] of Object.entries(mappings)) {
      if (normalized.toLowerCase().includes(pattern.toLowerCase())) {
        return spdx;
      }
    }

    return normalized;
  }

  /**
   * Check if license is allowed
   */
  private isLicenseAllowed(license: string, allowedLicenses: Set<string>): boolean {
    // Check exact match
    if (allowedLicenses.has(license)) {
      return true;
    }

    // Check if it's a compound license (e.g., "MIT OR Apache-2.0")
    if (license.includes(' OR ')) {
      const parts = license.split(' OR ');
      return parts.some(part => allowedLicenses.has(part.trim()));
    }

    if (license.includes(' AND ')) {
      const parts = license.split(' AND ');
      return parts.every(part => allowedLicenses.has(part.trim()));
    }

    // Check if it's a variant (e.g., MIT-0 matches MIT)
    for (const allowed of allowedLicenses) {
      if (license.startsWith(allowed + '-')) {
        return true;
      }
    }

    return false;
  }

  /**
   * Check if license is prohibited
   */
  private isLicenseProhibited(license: string, prohibitedLicenses: Set<string>): boolean {
    // Check exact match
    if (prohibitedLicenses.has(license)) {
      return true;
    }

    // Check compound licenses
    if (license.includes(' AND ')) {
      const parts = license.split(' AND ');
      return parts.some(part => prohibitedLicenses.has(part.trim()));
    }

    // Check variants
    for (const prohibited of prohibitedLicenses) {
      if (license.startsWith(prohibited + '-')) {
        return true;
      }
    }

    return false;
  }
}
