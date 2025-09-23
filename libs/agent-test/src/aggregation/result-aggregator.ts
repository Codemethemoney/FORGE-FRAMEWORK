/**
 * @fileoverview Test result aggregation
 * @module @forge/agent-test/aggregation/result-aggregator
 * @version 1.0.0
 */

import {
  TestSuite,
  TestExecutionResult,
  TestAggregationResult,
  TestDistribution,
  CoverageReport,
  TestStatus,
  TestType,
  TestPriority,
  TestCase
} from '../types';
import { TestAggregationError } from '../errors';

/**
 * Result aggregator for test execution
 */
export class ResultAggregator {
  /**
   * Aggregate test results
   */
  public aggregate(
    suites: TestSuite[],
    results: TestExecutionResult[],
    coverage?: CoverageReport
  ): TestAggregationResult {
    try {
      // Calculate basic metrics
      const totalSuites = suites.length;
      const totalTests = results.length;
      const passedTests = results.filter(r => r.status === TestStatus.PASSED).length;
      const failedTests = results.filter(r => r.status === TestStatus.FAILED).length;
      const skippedTests = results.filter(r => r.status === TestStatus.SKIPPED).length;
      const flakyTests = this.identifyFlakyTests(results);
      
      // Calculate timing metrics
      const totalDuration = results.reduce((sum, r) => sum + r.duration, 0);
      const averageDuration = totalTests > 0 ? totalDuration / totalTests : 0;
      
      // Find slowest tests
      const slowestTests = this.findSlowestTests(results, 10);
      
      // Find most failed tests
      const mostFailedTests = this.findMostFailedTests(results, 10);
      
      // Calculate distribution
      const distribution = this.calculateDistribution(suites, results);
      
      return {
        totalSuites,
        totalTests,
        passedTests,
        failedTests,
        skippedTests,
        flakyTests: flakyTests.length,
        totalDuration: Math.round(totalDuration),
        averageDuration: Math.round(averageDuration),
        slowestTests,
        mostFailedTests,
        coverage,
        distribution
      };
    } catch (error) {
      throw new TestAggregationError(
        `Failed to aggregate test results: ${error.message}`,
        { error }
      );
    }
  }

  /**
   * Identify flaky tests
   */
  private identifyFlakyTests(results: TestExecutionResult[]): TestExecutionResult[] {
    const testRuns = new Map<string, TestExecutionResult[]>();
    
    // Group results by test case ID
    for (const result of results) {
      const runs = testRuns.get(result.testCaseId) || [];
      runs.push(result);
      testRuns.set(result.testCaseId, runs);
    }
    
    // Find tests with inconsistent results
    const flakyTests: TestExecutionResult[] = [];
    for (const [testId, runs] of testRuns) {
      if (runs.length > 1) {
        const statuses = new Set(runs.map(r => r.status));
        if (statuses.size > 1 && statuses.has(TestStatus.PASSED) && statuses.has(TestStatus.FAILED)) {
          flakyTests.push(...runs);
        }
      }
    }
    
    return flakyTests;
  }

  /**
   * Find slowest tests
   */
  private findSlowestTests(results: TestExecutionResult[], limit: number): TestExecutionResult[] {
    return [...results]
      .sort((a, b) => b.duration - a.duration)
      .slice(0, limit);
  }

  /**
   * Find most failed tests
   */
  private findMostFailedTests(results: TestExecutionResult[], limit: number): TestExecutionResult[] {
    const failureCounts = new Map<string, number>();
    const failedResults = new Map<string, TestExecutionResult>();
    
    for (const result of results) {
      if (result.status === TestStatus.FAILED) {
        const count = failureCounts.get(result.testCaseId) || 0;
        failureCounts.set(result.testCaseId, count + 1);
        failedResults.set(result.testCaseId, result);
      }
    }
    
    // Sort by failure count
    const sorted = Array.from(failureCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit);
    
    return sorted.map(([testId]) => failedResults.get(testId)!).filter(Boolean);
  }

  /**
   * Calculate test distribution
   */
  private calculateDistribution(
    suites: TestSuite[],
    results: TestExecutionResult[]
  ): TestDistribution {
    // Distribution by type
    const byType: Record<string, number> = {};
    for (const suite of suites) {
      for (const testCase of suite.testCases) {
        const type = testCase.type;
        byType[type] = (byType[type] || 0) + 1;
      }
    }
    
    // Distribution by priority
    const byPriority: Record<string, number> = {};
    for (const suite of suites) {
      for (const testCase of suite.testCases) {
        const priority = testCase.priority;
        byPriority[priority] = (byPriority[priority] || 0) + 1;
      }
    }
    
    // Distribution by status
    const byStatus: Record<string, number> = {};
    for (const result of results) {
      const status = result.status;
      byStatus[status] = (byStatus[status] || 0) + 1;
    }
    
    // Distribution by file
    const byFile: Record<string, number> = {};
    for (const suite of suites) {
      const file = suite.filePath;
      byFile[file] = (byFile[file] || 0) + suite.testCases.length;
    }
    
    // Distribution by tag
    const byTag: Record<string, number> = {};
    for (const suite of suites) {
      for (const testCase of suite.testCases) {
        if (testCase.tags) {
          for (const tag of testCase.tags) {
            byTag[tag] = (byTag[tag] || 0) + 1;
          }
        }
      }
    }
    
    return {
      byType: byType as any,
      byPriority: byPriority as any,
      byStatus: byStatus as any,
      byFile,
      byTag
    };
  }

  /**
   * Generate summary report
   */
  public generateSummaryReport(aggregation: TestAggregationResult): string {
    const lines: string[] = [
      '╔════════════════════════════════════════════════════════════════╗',
      '║                    TEST EXECUTION SUMMARY                      ║',
      '╚════════════════════════════════════════════════════════════════╝',
      '',
      '📊 Overall Statistics:',
      `   Total Suites:    ${aggregation.totalSuites}`,
      `   Total Tests:     ${aggregation.totalTests}`,
      `   Passed:          ${aggregation.passedTests} (${this.calculatePercentage(aggregation.passedTests, aggregation.totalTests)}%)`,
      `   Failed:          ${aggregation.failedTests} (${this.calculatePercentage(aggregation.failedTests, aggregation.totalTests)}%)`,
      `   Skipped:         ${aggregation.skippedTests} (${this.calculatePercentage(aggregation.skippedTests, aggregation.totalTests)}%)`,
      `   Flaky:           ${aggregation.flakyTests}`,
      '',
      '⏱️  Performance Metrics:',
      `   Total Duration:  ${this.formatDuration(aggregation.totalDuration)}`,
      `   Average:         ${this.formatDuration(aggregation.averageDuration)}`,
      ''
    ];
    
    // Add coverage summary if available
    if (aggregation.coverage) {
      lines.push('📈 Coverage Summary:');
      lines.push(`   Statements:      ${aggregation.coverage.summary.statements}%`);
      lines.push(`   Branches:        ${aggregation.coverage.summary.branches}%`);
      lines.push(`   Functions:       ${aggregation.coverage.summary.functions}%`);
      lines.push(`   Lines:           ${aggregation.coverage.summary.lines}%`);
      lines.push('');
    }
    
    // Add slowest tests
    if (aggregation.slowestTests.length > 0) {
      lines.push('🐌 Slowest Tests:');
      aggregation.slowestTests.slice(0, 5).forEach((test, index) => {
        lines.push(`   ${index + 1}. ${test.testCaseId} - ${this.formatDuration(test.duration)}`);
      });
      lines.push('');
    }
    
    // Add most failed tests
    if (aggregation.mostFailedTests.length > 0) {
      lines.push('❌ Most Failed Tests:');
      aggregation.mostFailedTests.slice(0, 5).forEach((test, index) => {
        lines.push(`   ${index + 1}. ${test.testCaseId}`);
        if (test.error) {
          lines.push(`      Error: ${test.error.message}`);
        }
      });
      lines.push('');
    }
    
    // Add distribution summary
    lines.push('📊 Test Distribution:');
    lines.push('   By Type:');
    for (const [type, count] of Object.entries(aggregation.distribution.byType)) {
      lines.push(`      ${type}: ${count}`);
    }
    lines.push('   By Priority:');
    for (const [priority, count] of Object.entries(aggregation.distribution.byPriority)) {
      lines.push(`      ${priority}: ${count}`);
    }
    lines.push('');
    
    lines.push('╔════════════════════════════════════════════════════════════════╗');
    lines.push('║                        END OF REPORT                           ║');
    lines.push('╚════════════════════════════════════════════════════════════════╝');
    
    return lines.join('\n');
  }

  /**
   * Generate JSON report
   */
  public generateJsonReport(aggregation: TestAggregationResult): string {
    return JSON.stringify(aggregation, null, 2);
  }

  /**
   * Generate JUnit XML report
   */
  public generateJUnitReport(
    suites: TestSuite[],
    results: TestExecutionResult[]
  ): string {
    const xml: string[] = ['<?xml version="1.0" encoding="UTF-8"?>'];
    xml.push('<testsuites>');
    
    for (const suite of suites) {
      const suiteResults = results.filter(r => r.suiteId === suite.id);
      const failures = suiteResults.filter(r => r.status === TestStatus.FAILED).length;
      const errors = suiteResults.filter(r => r.status === TestStatus.ERROR).length;
      const skipped = suiteResults.filter(r => r.status === TestStatus.SKIPPED).length;
      const time = suiteResults.reduce((sum, r) => sum + r.duration, 0) / 1000; // Convert to seconds
      
      xml.push(`  <testsuite name="${this.escapeXml(suite.name)}" tests="${suite.testCases.length}" failures="${failures}" errors="${errors}" skipped="${skipped}" time="${time.toFixed(3)}">`);
      
      for (const testCase of suite.testCases) {
        const result = suiteResults.find(r => r.testCaseId === testCase.id);
        if (!result) continue;
        
        const testTime = result.duration / 1000;
        xml.push(`    <testcase classname="${this.escapeXml(suite.name)}" name="${this.escapeXml(testCase.name)}" time="${testTime.toFixed(3)}">`);
        
        if (result.status === TestStatus.FAILED && result.error) {
          xml.push(`      <failure message="${this.escapeXml(result.error.message)}">`);
          xml.push(`        ${this.escapeXml(result.error.stack || '')}`);
          xml.push(`      </failure>`);
        } else if (result.status === TestStatus.ERROR && result.error) {
          xml.push(`      <error message="${this.escapeXml(result.error.message)}">`);
          xml.push(`        ${this.escapeXml(result.error.stack || '')}`);
          xml.push(`      </error>`);
        } else if (result.status === TestStatus.SKIPPED) {
          xml.push(`      <skipped/>`);
        }
        
        // Add console output if available
        if (result.consoleOutput && result.consoleOutput.length > 0) {
          xml.push(`      <system-out>`);
          xml.push(`        ${this.escapeXml(result.consoleOutput.join('\n'))}`);
          xml.push(`      </system-out>`);
        }
        
        xml.push(`    </testcase>`);
      }
      
      xml.push(`  </testsuite>`);
    }
    
    xml.push('</testsuites>');
    return xml.join('\n');
  }

  /**
   * Generate HTML report
   */
  public generateHtmlReport(aggregation: TestAggregationResult): string {
    const passRate = this.calculatePercentage(aggregation.passedTests, aggregation.totalTests);
    const statusColor = passRate >= 80 ? 'green' : passRate >= 60 ? 'orange' : 'red';
    
    return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Test Report</title>
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, sans-serif; margin: 20px; background: #f5f5f5; }
        .container { max-width: 1200px; margin: 0 auto; background: white; padding: 30px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
        h1 { color: #333; border-bottom: 3px solid #007bff; padding-bottom: 10px; }
        .summary { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 20px; margin: 20px 0; }
        .metric { background: #f8f9fa; padding: 15px; border-radius: 5px; text-align: center; }
        .metric-value { font-size: 2em; font-weight: bold; color: #007bff; }
        .metric-label { color: #666; margin-top: 5px; }
        .status-${statusColor} { color: ${statusColor}; }
        .section { margin: 30px 0; }
        .section h2 { color: #555; border-bottom: 1px solid #dee2e6; padding-bottom: 10px; }
        table { width: 100%; border-collapse: collapse; }
        th, td { padding: 10px; text-align: left; border-bottom: 1px solid #dee2e6; }
        th { background: #f8f9fa; font-weight: 600; }
        .passed { color: green; }
        .failed { color: red; }
        .skipped { color: orange; }
        .progress-bar { width: 100%; height: 30px; background: #e9ecef; border-radius: 15px; overflow: hidden; }
        .progress-fill { height: 100%; background: linear-gradient(90deg, #28a745 ${passRate}%, #dc3545 ${passRate}%); }
    </style>
</head>
<body>
    <div class="container">
        <h1>🧪 Test Execution Report</h1>
        
        <div class="section">
            <div class="progress-bar">
                <div class="progress-fill"></div>
            </div>
            <p style="text-align: center; margin-top: 10px;">
                Pass Rate: <span class="status-${statusColor}">${passRate}%</span>
            </p>
        </div>

        <div class="summary">
            <div class="metric">
                <div class="metric-value">${aggregation.totalTests}</div>
                <div class="metric-label">Total Tests</div>
            </div>
            <div class="metric">
                <div class="metric-value passed">${aggregation.passedTests}</div>
                <div class="metric-label">Passed</div>
            </div>
            <div class="metric">
                <div class="metric-value failed">${aggregation.failedTests}</div>
                <div class="metric-label">Failed</div>
            </div>
            <div class="metric">
                <div class="metric-value skipped">${aggregation.skippedTests}</div>
                <div class="metric-label">Skipped</div>
            </div>
            <div class="metric">
                <div class="metric-value">${this.formatDuration(aggregation.totalDuration)}</div>
                <div class="metric-label">Total Duration</div>
            </div>
            <div class="metric">
                <div class="metric-value">${this.formatDuration(aggregation.averageDuration)}</div>
                <div class="metric-label">Avg Duration</div>
            </div>
        </div>

        ${aggregation.coverage ? `
        <div class="section">
            <h2>📊 Coverage</h2>
            <div class="summary">
                <div class="metric">
                    <div class="metric-value">${aggregation.coverage.summary.statements}%</div>
                    <div class="metric-label">Statements</div>
                </div>
                <div class="metric">
                    <div class="metric-value">${aggregation.coverage.summary.branches}%</div>
                    <div class="metric-label">Branches</div>
                </div>
                <div class="metric">
                    <div class="metric-value">${aggregation.coverage.summary.functions}%</div>
                    <div class="metric-label">Functions</div>
                </div>
                <div class="metric">
                    <div class="metric-value">${aggregation.coverage.summary.lines}%</div>
                    <div class="metric-label">Lines</div>
                </div>
            </div>
        </div>
        ` : ''}

        ${aggregation.slowestTests.length > 0 ? `
        <div class="section">
            <h2>🐌 Slowest Tests</h2>
            <table>
                <thead>
                    <tr>
                        <th>Test</th>
                        <th>Duration</th>
                        <th>Status</th>
                    </tr>
                </thead>
                <tbody>
                    ${aggregation.slowestTests.slice(0, 10).map(test => `
                    <tr>
                        <td>${test.testCaseId}</td>
                        <td>${this.formatDuration(test.duration)}</td>
                        <td class="${test.status.toLowerCase()}">${test.status}</td>
                    </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
        ` : ''}

        ${aggregation.mostFailedTests.length > 0 ? `
        <div class="section">
            <h2>❌ Failed Tests</h2>
            <table>
                <thead>
                    <tr>
                        <th>Test</th>
                        <th>Error</th>
                    </tr>
                </thead>
                <tbody>
                    ${aggregation.mostFailedTests.slice(0, 10).map(test => `
                    <tr>
                        <td>${test.testCaseId}</td>
                        <td>${test.error ? this.escapeHtml(test.error.message) : 'Unknown error'}</td>
                    </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
        ` : ''}

        <div class="section">
            <p style="text-align: center; color: #999; margin-top: 40px;">
                Generated at ${new Date().toLocaleString()}
            </p>
        </div>
    </div>
</body>
</html>
    `;
  }

  /**
   * Calculate percentage
   */
  private calculatePercentage(value: number, total: number): number {
    if (total === 0) return 0;
    return Math.round((value / total) * 100);
  }

  /**
   * Format duration
   */
  private formatDuration(ms: number): string {
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(2)}s`;
    const minutes = Math.floor(ms / 60000);
    const seconds = ((ms % 60000) / 1000).toFixed(2);
    return `${minutes}m ${seconds}s`;
  }

  /**
   * Escape XML special characters
   */
  private escapeXml(text: string): string {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  /**
   * Escape HTML special characters
   */
  private escapeHtml(text: string): string {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  /**
   * Analyze test trends over time
   */
  public analyzeTrends(
    historicalResults: TestAggregationResult[]
  ): any {
    if (historicalResults.length < 2) {
      return null;
    }
    
    const trends = {
      passRate: [],
      duration: [],
      testCount: [],
      coverage: []
    };
    
    for (const result of historicalResults) {
      const passRate = this.calculatePercentage(result.passedTests, result.totalTests);
      trends.passRate.push(passRate);
      trends.duration.push(result.totalDuration);
      trends.testCount.push(result.totalTests);
      
      if (result.coverage) {
        trends.coverage.push(result.coverage.summary.lines);
      }
    }
    
    return {
      passRate: {
        values: trends.passRate,
        trend: this.calculateTrend(trends.passRate),
        average: trends.passRate.reduce((a, b) => a + b, 0) / trends.passRate.length
      },
      duration: {
        values: trends.duration,
        trend: this.calculateTrend(trends.duration),
        average: trends.duration.reduce((a, b) => a + b, 0) / trends.duration.length
      },
      testCount: {
        values: trends.testCount,
        trend: this.calculateTrend(trends.testCount),
        average: trends.testCount.reduce((a, b) => a + b, 0) / trends.testCount.length
      },
      coverage: trends.coverage.length > 0 ? {
        values: trends.coverage,
        trend: this.calculateTrend(trends.coverage),
        average: trends.coverage.reduce((a, b) => a + b, 0) / trends.coverage.length
      } : null
    };
  }

  /**
   * Calculate trend direction
   */
  private calculateTrend(values: number[]): 'improving' | 'declining' | 'stable' {
    if (values.length < 2) return 'stable';
    
    const recent = values.slice(-5); // Last 5 values
    const firstHalf = recent.slice(0, Math.floor(recent.length / 2));
    const secondHalf = recent.slice(Math.floor(recent.length / 2));
    
    const firstAvg = firstHalf.reduce((a, b) => a + b, 0) / firstHalf.length;
    const secondAvg = secondHalf.reduce((a, b) => a + b, 0) / secondHalf.length;
    
    const change = ((secondAvg - firstAvg) / firstAvg) * 100;
    
    if (change > 5) return 'improving';
    if (change < -5) return 'declining';
    return 'stable';
  }
}
