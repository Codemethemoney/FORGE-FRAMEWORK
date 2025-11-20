import { FunctionDeclaration, MethodDeclaration } from 'ts-morph';
import { TestCase } from '../types';
export declare class EdgeCaseGenerator {
    private readonly edgeCaseValues;
    constructor();
    private initializeEdgeCaseValues;
    private createCircularObject;
    private createLargeObject;
    generateForFunction(func: FunctionDeclaration): Promise<TestCase[]>;
    generateForMethod(method: MethodDeclaration): Promise<TestCase[]>;
    private generateParameterEdgeCases;
    private extractBaseType;
    private getEdgeValuesForType;
    private createEdgeCaseTest;
    private createNullTest;
    private createUndefinedTest;
    private generateCombinationEdgeCases;
    private createCombinationTest;
    private generateEdgeCaseCode;
    private generateCombinationCode;
    private formatValue;
    private formatValueForCode;
    private getDefaultValue;
    generateBoundaryTests(functionName: string, paramName: string, min?: number, max?: number): TestCase[];
    generateEquivalencePartitionTests(functionName: string, paramName: string, partitions: {
        name: string;
        values: any[];
    }[]): TestCase[];
}
//# sourceMappingURL=edge-case-generator.d.ts.map