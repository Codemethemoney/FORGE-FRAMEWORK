import { TestSuite, TestExecutionResult, TestAggregationResult, CoverageReport } from '../types';
export declare class ResultAggregator {
    aggregate(suites: TestSuite[], results: TestExecutionResult[], coverage?: CoverageReport): TestAggregationResult;
    private identifyFlakyTests;
    private findSlowestTests;
    private findMostFailedTests;
    private calculateDistribution;
    generateSummaryReport(aggregation: TestAggregationResult): string;
    generateJsonReport(aggregation: TestAggregationResult): string;
    generateJUnitReport(suites: TestSuite[], results: TestExecutionResult[]): string;
    generateHtmlReport(aggregation: TestAggregationResult): string;
    private calculatePercentage;
    private formatDuration;
    private escapeXml;
    private escapeHtml;
    analyzeTrends(historicalResults: TestAggregationResult[]): any;
    private calculateTrend;
}
//# sourceMappingURL=result-aggregator.d.ts.map