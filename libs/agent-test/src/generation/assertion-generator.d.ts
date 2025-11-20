import { TestInput, TestOutput, TestAssertion, AssertionLibrary } from '../types';
export declare class AssertionGenerator {
    generate(functionName: string, inputs: TestInput[], outputs: TestOutput[], assertionLibrary: AssertionLibrary): Promise<TestAssertion[]>;
    private generateOutputAssertions;
    private generateExpectAssertion;
    private generateChaiAssertion;
    private generateAssertAssertion;
    private generateShouldAssertion;
    private generateTypeAssertions;
    private createTypeAssertion;
    private generatePropertyAssertions;
    private createPropertyAssertion;
    private generateArrayAssertions;
    private createArrayAssertions;
    private generatePromiseAssertions;
    private createPromiseAssertion;
    private generateErrorAssertions;
    private createErrorAssertion;
    generateSnapshotAssertions(outputs: TestOutput[], assertionLibrary: AssertionLibrary): TestAssertion[];
    generatePerformanceAssertions(maxDuration: number, assertionLibrary: AssertionLibrary): TestAssertion[];
    generateCustomAssertion(actual: string, expected: string, comparison: string, assertionLibrary: AssertionLibrary): TestAssertion;
    validateAssertion(assertion: TestAssertion): boolean;
    formatAssertion(assertion: TestAssertion, assertionLibrary: AssertionLibrary): string;
    private formatExpectAssertion;
    private formatChaiAssertion;
    private formatAssertAssertion;
    private formatShouldAssertion;
}
//# sourceMappingURL=assertion-generator.d.ts.map