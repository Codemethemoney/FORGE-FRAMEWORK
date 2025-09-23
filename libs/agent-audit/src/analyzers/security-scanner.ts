/**
 * @fileoverview Security scanner for vulnerability detection
 * @module @forge/agent-audit/analyzers
 * @version 1.0.0
 */

import * as fs from 'fs/promises';
import * as path from 'path';
import * as crypto from 'crypto';
import {
  AuditFinding,
  AuditContext,
  AuditType,
  Severity,
  FindingCategory,
  VulnerabilityInfo,
  SecurityRule,
  CodeLocation,
} from '../types';
import { SecurityScanError } from '../errors';

/**
 * Security scanner configuration
 */
export interface SecurityScannerConfig {
  enableOWASP?: boolean;
  enableCWE?: boolean;
  enableSQLInjection?: boolean;
  enableXSS?: boolean;
  enableCSRF?: boolean;
  enablePathTraversal?: boolean;
  enableCommandInjection?: boolean;
  enableXXE?: boolean;
  enableSSRF?: boolean;
  enableInsecureDeserialization?: boolean;
  enableSensitiveDataExposure?: boolean;
  enableBrokenAuth?: boolean;
  enableBrokenAccessControl?: boolean;
  customRules?: SecurityRule[];
  excludePatterns?: string[];
  sensitivePatterns?: RegExp[];
}

/**
 * OWASP Top 10 mapping
 */
export const OWASP_TOP_10 = {
  A01: 'Broken Access Control',
  A02: 'Cryptographic Failures',
  A03: 'Injection',
  A04: 'Insecure Design',
  A05: 'Security Misconfiguration',
  A06: 'Vulnerable and Outdated Components',
  A07: 'Identification and Authentication Failures',
  A08: 'Software and Data Integrity Failures',
  A09: 'Security Logging and Monitoring Failures',
  A10: 'Server-Side Request Forgery',
};

/**
 * Common vulnerable patterns
 */
const VULNERABLE_PATTERNS = {
  SQL_INJECTION: [
    /\$\{.*\}/g, // Template literals in SQL
    /\+\s*['"].*['"]/, // String concatenation in queries
    /query\s*\(\s*['"].*\+/, // Dynamic query building
    /exec\s*\(\s*['"].*\+/, // Dynamic exec
  ],
  XSS: [
    /innerHTML\s*=/, // Direct HTML injection
    /document\.write\(/, // Document write
    /eval\(/, // Eval usage
    /setTimeout\([^,]*,/, // Dynamic setTimeout
    /setInterval\([^,]*,/, // Dynamic setInterval
    /Function\(/, // Function constructor
  ],
  PATH_TRAVERSAL: [
    /\.\.[\/\\]/, // Directory traversal
    /readFile.*\+/, // Dynamic file reading
    /require\([^'"]/, // Dynamic require
    /import\([^'"]/, // Dynamic import
  ],
  COMMAND_INJECTION: [
    /exec\(/, // exec usage
    /spawn\(/, // spawn usage
    /execFile\(/, // execFile usage
    /execSync\(/, // execSync usage
  ],
  HARDCODED_SECRETS: [
    /password\s*[:=]\s*['"][^'"]{8,}['"]/, // Hardcoded passwords
    /api[_\-]?key\s*[:=]\s*['"][^'"]+['"]/, // API keys
    /secret\s*[:=]\s*['"][^'"]+['"]/, // Secrets
    /token\s*[:=]\s*['"][^'"]+['"]/, // Tokens
    /private[_\-]?key\s*[:=]\s*['"]/, // Private keys
  ],
  INSECURE_RANDOM: [
    /Math\.random\(\)/, // Weak random for security
  ],
  WEAK_CRYPTO: [
    /createCipher\(/, // Deprecated crypto
    /md5/i, // MD5 usage
    /sha1/i, // SHA1 usage
  ],
};

/**
 * Security scanner
 */
export class SecurityScanner {
  private config: SecurityScannerConfig;
  private customRules: Map<string, SecurityRule>;
  private vulnerabilityDatabase: Map<string, VulnerabilityInfo[]>;

  constructor(config: SecurityScannerConfig = {}) {
    this.config = this.initializeConfig(config);
    this.customRules = new Map(config.customRules?.map(r => [r.id, r]) || []);
    this.vulnerabilityDatabase = new Map();
  }

  /**
   * Initialize configuration
   */
  private initializeConfig(config: SecurityScannerConfig): SecurityScannerConfig {
    return {
      enableOWASP: true,
      enableCWE: true,
      enableSQLInjection: true,
      enableXSS: true,
      enableCSRF: true,
      enablePathTraversal: true,
      enableCommandInjection: true,
      enableXXE: true,
      enableSSRF: true,
      enableInsecureDeserialization: true,
      enableSensitiveDataExposure: true,
      enableBrokenAuth: true,
      enableBrokenAccessControl: true,
      excludePatterns: [],
      sensitivePatterns: [
        /\b(?:password|pwd|passwd|secret|token|api[_\-]?key|private[_\-]?key)\b/gi,
      ],
      ...config,
    };
  }

  /**
   * Scan for security vulnerabilities
   */
  public async scan(context: AuditContext): Promise<AuditFinding[]> {
    const findings: AuditFinding[] = [];

    for (const file of context.files) {
      try {
        // Skip excluded files
        if (this.isExcluded(file)) continue;

        const content = await fs.readFile(file, 'utf-8');

        // SQL Injection detection
        if (this.config.enableSQLInjection) {
          findings.push(...await this.detectSQLInjection(file, content));
        }

        // XSS detection
        if (this.config.enableXSS) {
          findings.push(...await this.detectXSS(file, content));
        }

        // Path Traversal detection
        if (this.config.enablePathTraversal) {
          findings.push(...await this.detectPathTraversal(file, content));
        }

        // Command Injection detection
        if (this.config.enableCommandInjection) {
          findings.push(...await this.detectCommandInjection(file, content));
        }

        // Sensitive Data Exposure
        if (this.config.enableSensitiveDataExposure) {
          findings.push(...await this.detectSensitiveData(file, content));
        }

        // Weak Cryptography
        findings.push(...await this.detectWeakCrypto(file, content));

        // Insecure Random
        findings.push(...await this.detectInsecureRandom(file, content));

        // CSRF detection
        if (this.config.enableCSRF) {
          findings.push(...await this.detectCSRF(file, content));
        }

        // XXE detection
        if (this.config.enableXXE) {
          findings.push(...await this.detectXXE(file, content));
        }

        // SSRF detection
        if (this.config.enableSSRF) {
          findings.push(...await this.detectSSRF(file, content));
        }

        // Broken Authentication
        if (this.config.enableBrokenAuth) {
          findings.push(...await this.detectBrokenAuth(file, content));
        }

        // Broken Access Control
        if (this.config.enableBrokenAccessControl) {
          findings.push(...await this.detectBrokenAccessControl(file, content));
        }

        // Run custom security rules
        findings.push(...await this.runCustomRules(file, content, context));

      } catch (error) {
        throw new SecurityScanError(
          `Security scan failed for ${file}: ${error instanceof Error ? error.message : String(error)}`
        );
      }
    }

    // Check dependencies for vulnerabilities
    if (context.dependencies) {
      findings.push(...await this.scanDependencies(context.dependencies));
    }

    return findings;
  }

  /**
   * Check if file is excluded
   */
  private isExcluded(file: string): boolean {
    return this.config.excludePatterns?.some(pattern => 
      file.includes(pattern)
    ) || false;
  }

  /**
   * Detect SQL injection vulnerabilities
   */
  private async detectSQLInjection(
    file: string,
    content: string
  ): Promise<AuditFinding[]> {
    const findings: AuditFinding[] = [];
    const lines = content.split('\n');

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      
      for (const pattern of VULNERABLE_PATTERNS.SQL_INJECTION) {
        const matches = line.matchAll(pattern);
        for (const match of matches) {
          if (this.isSQLContext(lines, i)) {
            findings.push({
              id: `sql-injection-${file}-${i + 1}`,
              type: AuditType.SECURITY,
              category: FindingCategory.VULNERABILITY,
              severity: Severity.CRITICAL,
              rule: 'sql-injection',
              message: 'Potential SQL injection vulnerability detected',
              description: 'User input appears to be directly concatenated into SQL query',
              location: {
                file,
                line: i + 1,
                column: match.index || 1,
                snippet: line.trim(),
              },
              suggestion: 'Use parameterized queries or prepared statements',
              documentation: 'https://owasp.org/www-community/attacks/SQL_Injection',
              metadata: {
                owasp: ['A03'],
                cwe: [89],
              },
            });
          }
        }
      }
    }

    return findings;
  }

  /**
   * Detect XSS vulnerabilities
   */
  private async detectXSS(
    file: string,
    content: string
  ): Promise<AuditFinding[]> {
    const findings: AuditFinding[] = [];
    const lines = content.split('\n');

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      
      for (const pattern of VULNERABLE_PATTERNS.XSS) {
        if (pattern.test(line)) {
          findings.push({
            id: `xss-${file}-${i + 1}`,
            type: AuditType.SECURITY,
            category: FindingCategory.VULNERABILITY,
            severity: Severity.HIGH,
            rule: 'cross-site-scripting',
            message: 'Potential XSS vulnerability detected',
            description: 'Unsanitized user input may be rendered as HTML',
            location: {
              file,
              line: i + 1,
              column: 1,
              snippet: line.trim(),
            },
            suggestion: 'Sanitize user input before rendering',
            documentation: 'https://owasp.org/www-community/attacks/xss/',
            metadata: {
              owasp: ['A03'],
              cwe: [79],
            },
          });
        }
      }
    }

    return findings;
  }

  /**
   * Detect path traversal vulnerabilities
   */
  private async detectPathTraversal(
    file: string,
    content: string
  ): Promise<AuditFinding[]> {
    const findings: AuditFinding[] = [];
    const lines = content.split('\n');

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      
      for (const pattern of VULNERABLE_PATTERNS.PATH_TRAVERSAL) {
        if (pattern.test(line)) {
          findings.push({
            id: `path-traversal-${file}-${i + 1}`,
            type: AuditType.SECURITY,
            category: FindingCategory.VULNERABILITY,
            severity: Severity.HIGH,
            rule: 'path-traversal',
            message: 'Potential path traversal vulnerability',
            description: 'File path manipulation could allow access to unauthorized files',
            location: {
              file,
              line: i + 1,
              column: 1,
              snippet: line.trim(),
            },
            suggestion: 'Validate and sanitize file paths',
            documentation: 'https://owasp.org/www-community/attacks/Path_Traversal',
            metadata: {
              owasp: ['A01'],
              cwe: [22],
            },
          });
        }
      }
    }

    return findings;
  }

  /**
   * Detect command injection
   */
  private async detectCommandInjection(
    file: string,
    content: string
  ): Promise<AuditFinding[]> {
    const findings: AuditFinding[] = [];
    const lines = content.split('\n');

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      
      for (const pattern of VULNERABLE_PATTERNS.COMMAND_INJECTION) {
        if (pattern.test(line) && this.hasUserInput(lines, i)) {
          findings.push({
            id: `cmd-injection-${file}-${i + 1}`,
            type: AuditType.SECURITY,
            category: FindingCategory.VULNERABILITY,
            severity: Severity.CRITICAL,
            rule: 'command-injection',
            message: 'Potential command injection vulnerability',
            description: 'User input may be executed as system commands',
            location: {
              file,
              line: i + 1,
              column: 1,
              snippet: line.trim(),
            },
            suggestion: 'Use spawn with argument arrays instead of exec',
            documentation: 'https://owasp.org/www-community/attacks/Command_Injection',
            metadata: {
              owasp: ['A03'],
              cwe: [77, 78],
            },
          });
        }
      }
    }

    return findings;
  }

  /**
   * Detect sensitive data exposure
   */
  private async detectSensitiveData(
    file: string,
    content: string
  ): Promise<AuditFinding[]> {
    const findings: AuditFinding[] = [];
    const lines = content.split('\n');

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      
      // Check for hardcoded secrets
      for (const pattern of VULNERABLE_PATTERNS.HARDCODED_SECRETS) {
        if (pattern.test(line)) {
          findings.push({
            id: `hardcoded-secret-${file}-${i + 1}`,
            type: AuditType.SECURITY,
            category: FindingCategory.VULNERABILITY,
            severity: Severity.CRITICAL,
            rule: 'hardcoded-secrets',
            message: 'Hardcoded sensitive data detected',
            description: 'Sensitive information should not be hardcoded',
            location: {
              file,
              line: i + 1,
              column: 1,
              snippet: this.sanitizeSecret(line.trim()),
            },
            suggestion: 'Use environment variables or secure secret management',
            metadata: {
              owasp: ['A02'],
              cwe: [798],
            },
          });
        }
      }

      // Check for sensitive data in logs
      if (this.isSensitiveInLogs(line)) {
        findings.push({
          id: `sensitive-log-${file}-${i + 1}`,
          type: AuditType.SECURITY,
          category: FindingCategory.VULNERABILITY,
          severity: Severity.MEDIUM,
          rule: 'sensitive-data-logging',
          message: 'Sensitive data may be logged',
          location: {
            file,
            line: i + 1,
            column: 1,
          },
          suggestion: 'Avoid logging sensitive information',
        });
      }
    }

    return findings;
  }

  /**
   * Detect weak cryptography
   */
  private async detectWeakCrypto(
    file: string,
    content: string
  ): Promise<AuditFinding[]> {
    const findings: AuditFinding[] = [];
    const lines = content.split('\n');

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      
      for (const pattern of VULNERABLE_PATTERNS.WEAK_CRYPTO) {
        if (pattern.test(line)) {
          findings.push({
            id: `weak-crypto-${file}-${i + 1}`,
            type: AuditType.SECURITY,
            category: FindingCategory.VULNERABILITY,
            severity: Severity.HIGH,
            rule: 'weak-cryptography',
            message: 'Weak cryptographic algorithm detected',
            description: 'Using outdated or weak cryptographic algorithms',
            location: {
              file,
              line: i + 1,
              column: 1,
              snippet: line.trim(),
            },
            suggestion: 'Use strong algorithms like SHA-256 or AES-256',
            metadata: {
              owasp: ['A02'],
              cwe: [327],
            },
          });
        }
      }
    }

    return findings;
  }

  /**
   * Detect insecure random
   */
  private async detectInsecureRandom(
    file: string,
    content: string
  ): Promise<AuditFinding[]> {
    const findings: AuditFinding[] = [];
    const lines = content.split('\n');

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      
      if (VULNERABLE_PATTERNS.INSECURE_RANDOM[0].test(line) && 
          this.isSecurityContext(lines, i)) {
        findings.push({
          id: `insecure-random-${file}-${i + 1}`,
          type: AuditType.SECURITY,
          category: FindingCategory.VULNERABILITY,
          severity: Severity.MEDIUM,
          rule: 'insecure-random',
          message: 'Insecure random number generation',
          description: 'Math.random() is not cryptographically secure',
          location: {
            file,
            line: i + 1,
            column: 1,
            snippet: line.trim(),
          },
          suggestion: 'Use crypto.randomBytes() or crypto.getRandomValues()',
          metadata: {
            owasp: ['A02'],
            cwe: [330],
          },
        });
      }
    }

    return findings;
  }

  /**
   * Detect CSRF vulnerabilities
   */
  private async detectCSRF(
    file: string,
    content: string
  ): Promise<AuditFinding[]> {
    const findings: AuditFinding[] = [];
    
    // Check for missing CSRF tokens in forms
    if (content.includes('<form') && !content.includes('csrf')) {
      findings.push({
        id: `csrf-${file}`,
        type: AuditType.SECURITY,
        category: FindingCategory.VULNERABILITY,
        severity: Severity.MEDIUM,
        rule: 'csrf-protection',
        message: 'Missing CSRF protection',
        description: 'Forms should include CSRF tokens',
        location: {
          file,
          line: 1,
          column: 1,
        },
        suggestion: 'Implement CSRF token validation',
        metadata: {
          owasp: ['A01'],
          cwe: [352],
        },
      });
    }

    return findings;
  }

  /**
   * Detect XXE vulnerabilities
   */
  private async detectXXE(
    file: string,
    content: string
  ): Promise<AuditFinding[]> {
    const findings: AuditFinding[] = [];
    
    // Check for XML parsing with external entities enabled
    if (content.includes('parseXML') || content.includes('DOMParser')) {
      const lines = content.split('\n');
      for (let i = 0; i < lines.length; i++) {
        if (lines[i].includes('parseXML') || lines[i].includes('DOMParser')) {
          findings.push({
            id: `xxe-${file}-${i + 1}`,
            type: AuditType.SECURITY,
            category: FindingCategory.VULNERABILITY,
            severity: Severity.HIGH,
            rule: 'xxe-prevention',
            message: 'Potential XXE vulnerability',
            description: 'XML parsing may allow external entity injection',
            location: {
              file,
              line: i + 1,
              column: 1,
            },
            suggestion: 'Disable external entity processing',
            metadata: {
              owasp: ['A05'],
              cwe: [611],
            },
          });
        }
      }
    }

    return findings;
  }

  /**
   * Detect SSRF vulnerabilities
   */
  private async detectSSRF(
    file: string,
    content: string
  ): Promise<AuditFinding[]> {
    const findings: AuditFinding[] = [];
    const lines = content.split('\n');

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      
      // Check for user-controlled URLs in requests
      if ((line.includes('fetch') || line.includes('axios') || line.includes('request')) &&
          this.hasUserInput(lines, i)) {
        findings.push({
          id: `ssrf-${file}-${i + 1}`,
          type: AuditType.SECURITY,
          category: FindingCategory.VULNERABILITY,
          severity: Severity.HIGH,
          rule: 'ssrf-prevention',
          message: 'Potential SSRF vulnerability',
          description: 'User-controlled URLs in server-side requests',
          location: {
            file,
            line: i + 1,
            column: 1,
            snippet: line.trim(),
          },
          suggestion: 'Validate and whitelist allowed URLs',
          metadata: {
            owasp: ['A10'],
            cwe: [918],
          },
        });
      }
    }

    return findings;
  }

  /**
   * Detect broken authentication
   */
  private async detectBrokenAuth(
    file: string,
    content: string
  ): Promise<AuditFinding[]> {
    const findings: AuditFinding[] = [];
    
    // Check for weak session management
    if (content.includes('session') && !content.includes('secure')) {
      findings.push({
        id: `broken-auth-${file}`,
        type: AuditType.SECURITY,
        category: FindingCategory.VULNERABILITY,
        severity: Severity.HIGH,
        rule: 'secure-sessions',
        message: 'Insecure session configuration',
        description: 'Session cookies should have secure flags',
        location: {
          file,
          line: 1,
          column: 1,
        },
        suggestion: 'Set secure and httpOnly flags on session cookies',
        metadata: {
          owasp: ['A07'],
          cwe: [384],
        },
      });
    }

    return findings;
  }

  /**
   * Detect broken access control
   */
  private async detectBrokenAccessControl(
    file: string,
    content: string
  ): Promise<AuditFinding[]> {
    const findings: AuditFinding[] = [];
    
    // Check for missing authorization checks
    if (this.hasRouteWithoutAuth(content)) {
      findings.push({
        id: `broken-access-${file}`,
        type: AuditType.SECURITY,
        category: FindingCategory.VULNERABILITY,
        severity: Severity.HIGH,
        rule: 'access-control',
        message: 'Missing authorization check',
        description: 'Routes should verify user permissions',
        location: {
          file,
          line: 1,
          column: 1,
        },
        suggestion: 'Implement proper authorization middleware',
        metadata: {
          owasp: ['A01'],
          cwe: [285],
        },
      });
    }

    return findings;
  }

  /**
   * Run custom security rules
   */
  private async runCustomRules(
    file: string,
    content: string,
    context: AuditContext
  ): Promise<AuditFinding[]> {
    const findings: AuditFinding[] = [];

    for (const rule of this.customRules.values()) {
      const ruleFindings = await rule.detector(context);
      findings.push(...ruleFindings);
    }

    return findings;
  }

  /**
   * Scan dependencies for vulnerabilities
   */
  private async scanDependencies(
    dependencies: any[]
  ): Promise<AuditFinding[]> {
    const findings: AuditFinding[] = [];

    for (const dep of dependencies) {
      if (dep.vulnerabilities && dep.vulnerabilities.length > 0) {
        for (const vuln of dep.vulnerabilities) {
          findings.push({
            id: `dep-vuln-${dep.name}-${vuln.id}`,
            type: AuditType.DEPENDENCY,
            category: FindingCategory.VULNERABILITY,
            severity: vuln.severity,
            rule: 'vulnerable-dependency',
            message: `Vulnerable dependency: ${dep.name}@${dep.version}`,
            description: vuln.description,
            location: {
              file: 'package.json',
              line: 1,
              column: 1,
            },
            suggestion: `Update to ${vuln.fixedVersion || 'latest version'}`,
            metadata: {
              cve: vuln.cve,
              cvss: vuln.cvss,
            },
          });
        }
      }
    }

    return findings;
  }

  // Helper methods
  private isSQLContext(lines: string[], lineIndex: number): boolean {
    const context = lines.slice(Math.max(0, lineIndex - 2), lineIndex + 3).join('\n');
    return /\b(SELECT|INSERT|UPDATE|DELETE|FROM|WHERE|JOIN)\b/i.test(context);
  }

  private hasUserInput(lines: string[], lineIndex: number): boolean {
    const context = lines.slice(Math.max(0, lineIndex - 5), lineIndex + 1).join('\n');
    return /\b(req\.|request\.|params|query|body|user|input)\b/.test(context);
  }

  private isSecurityContext(lines: string[], lineIndex: number): boolean {
    const context = lines.slice(Math.max(0, lineIndex - 3), lineIndex + 3).join('\n');
    return /\b(token|session|password|secret|key|auth|crypt)\b/i.test(context);
  }

  private isSensitiveInLogs(line: string): boolean {
    if (!line.includes('console.') && !line.includes('log')) return false;
    return this.config.sensitivePatterns?.some(pattern => pattern.test(line)) || false;
  }

  private hasRouteWithoutAuth(content: string): boolean {
    const hasRoute = /\.(get|post|put|delete|patch)\s*\(/.test(content);
    const hasAuth = /\b(auth|authorize|authenticate|middleware)\b/.test(content);
    return hasRoute && !hasAuth;
  }

  private sanitizeSecret(text: string): string {
    return text.replace(/(['"])([^'"]{3})[^'"]*(['"])/g, '$1$2***$3');
  }
}
