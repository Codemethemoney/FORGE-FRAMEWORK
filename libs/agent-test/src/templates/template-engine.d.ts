import { TestTemplate, TestFramework, TestCase, TestSuite, AssertionLibrary } from '../types';
export declare class TestTemplateEngine {
    private readonly handlebars;
    private readonly templates;
    private readonly compiledTemplates;
    constructor();
    private initializeHelpers;
    private loadDefaultTemplates;
    registerTemplate(template: TestTemplate): void;
    private validateTemplate;
    generateFromTemplate(templateId: string, context: Record<string, any>): string;
    generateSuite(suite: TestSuite, framework: TestFramework, assertionLib: AssertionLibrary): string;
    private getTemplateIdForFramework;
    private generateImports;
    private formatTestCase;
    private formatAssertion;
    private formatMock;
    private getDefaultContext;
    private postProcessCode;
    private fixIndentation;
    private addFileHeader;
    getTemplates(): TestTemplate[];
    getTemplate(id: string): TestTemplate | undefined;
    removeTemplate(id: string): boolean;
    clearTemplates(): void;
    createTemplateFromTestCase(testCase: TestCase): TestTemplate;
    private extractVariables;
    private generateTemplateFromTestCase;
    validateTemplateVariables(template: TestTemplate, context: Record<string, any>): string[];
    mergeWithDefaults(template: TestTemplate, context: Record<string, any>): Record<string, any>;
}
//# sourceMappingURL=template-engine.d.ts.map