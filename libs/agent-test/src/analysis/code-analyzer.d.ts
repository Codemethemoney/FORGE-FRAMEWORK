import { TestAnalysisResult } from '../types';
export declare class CodeAnalyzer {
    private readonly project;
    constructor();
    analyze(sourceCode: string, language: string): Promise<TestAnalysisResult>;
    private analyzeComplexity;
    private analyzeJavaScriptComplexity;
    private analyzePythonComplexity;
    private analyzeJavaComplexity;
    private calculateHalstead;
    private getDefaultHalstead;
    private calculateTestabilityScore;
    private recommendTestTypes;
    private recommendStrategies;
    private identifyRiskAreas;
    private calculateNodeComplexity;
    private getNodeDepth;
    private isPotentialNullAccess;
    private estimateTestingEffort;
    extractFunctions(sourceCode: string, language: string): any[];
    extractClasses(sourceCode: string, language: string): any[];
    extractDependencies(sourceCode: string, language: string): string[];
    extractTestPoints(sourceCode: string, language: string): any[];
}
//# sourceMappingURL=code-analyzer.d.ts.map