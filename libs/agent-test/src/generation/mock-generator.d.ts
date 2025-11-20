import { FunctionDeclaration, MethodDeclaration, ClassDeclaration } from 'ts-morph';
import { MockDefinition, MockConfig } from '../types';
export declare class MockGenerator {
    generateForFunction(func: FunctionDeclaration, config?: MockConfig): Promise<MockDefinition[]>;
    generateForMethod(method: MethodDeclaration, className: string, config?: MockConfig): Promise<MockDefinition[]>;
    generateForClass(cls: ClassDeclaration, config?: MockConfig): Promise<MockDefinition[]>;
    private createExternalMock;
    private createModuleMock;
    private generateDatabaseMocks;
    private generateAPIMocks;
    private generateFileSystemMocks;
    private analyzeDependencies;
    private analyzeMethodDependencies;
    private generatePropertyMocks;
    private generateMethodMocks;
    private generateConstructorMocks;
    private generateStaticMocks;
    private createClassInstanceMock;
    private generateAutoMock;
    private generateModuleMockImplementation;
    private generateMockForType;
    validateMock(mock: MockDefinition): boolean;
    mergeMockConfigs(base: MockConfig, override: MockConfig): MockConfig;
}
//# sourceMappingURL=mock-generator.d.ts.map