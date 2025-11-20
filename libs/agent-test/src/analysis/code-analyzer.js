import * as parser from '@babel/parser';
import traverse from '@babel/traverse';
import * as t from '@babel/types';
import { Project } from 'ts-morph';
import { TestParsingError } from '../errors';
export class CodeAnalyzer {
    project;
    constructor() {
        this.project = new Project({
            compilerOptions: {
                target: 99,
                module: 99,
                strict: true,
                esModuleInterop: true,
                skipLibCheck: true,
                forceConsistentCasingInFileNames: true
            }
        });
    }
    async analyze(sourceCode, language) {
        try {
            const complexity = await this.analyzeComplexity(sourceCode, language);
            const testabilityScore = this.calculateTestabilityScore(complexity);
            const recommendedTestTypes = this.recommendTestTypes(complexity);
            const recommendedStrategies = this.recommendStrategies(complexity);
            const riskAreas = await this.identifyRiskAreas(sourceCode, language);
            const effortEstimate = this.estimateTestingEffort(complexity, riskAreas);
            return {
                complexity,
                testabilityScore,
                recommendedTestTypes,
                recommendedStrategies,
                riskAreas,
                effortEstimate
            };
        }
        catch (error) {
            throw new TestParsingError(`Failed to analyze source code: ${error.message}`, { language, error });
        }
    }
    async analyzeComplexity(sourceCode, language) {
        if (language === 'typescript' || language === 'javascript') {
            return this.analyzeJavaScriptComplexity(sourceCode);
        }
        else if (language === 'python') {
            return this.analyzePythonComplexity(sourceCode);
        }
        else if (language === 'java') {
            return this.analyzeJavaComplexity(sourceCode);
        }
        else {
            return {
                cyclomatic: 1,
                cognitive: 1,
                halstead: this.getDefaultHalstead(),
                loc: sourceCode.split('\n').length,
                functions: 0,
                classes: 0
            };
        }
    }
    analyzeJavaScriptComplexity(sourceCode) {
        const ast = parser.parse(sourceCode, {
            sourceType: 'module',
            plugins: ['typescript', 'jsx', 'decorators-legacy']
        });
        let cyclomatic = 1;
        let cognitive = 0;
        let functions = 0;
        let classes = 0;
        const operators = new Set();
        const operands = new Set();
        let totalOperators = 0;
        let totalOperands = 0;
        traverse(ast, {
            IfStatement: () => cyclomatic++,
            ConditionalExpression: () => cyclomatic++,
            LogicalExpression: (path) => {
                if (path.node.operator === '&&' || path.node.operator === '||') {
                    cyclomatic++;
                }
            },
            ForStatement: () => { cyclomatic++; cognitive += 3; },
            ForInStatement: () => { cyclomatic++; cognitive += 3; },
            ForOfStatement: () => { cyclomatic++; cognitive += 3; },
            WhileStatement: () => { cyclomatic++; cognitive += 3; },
            DoWhileStatement: () => { cyclomatic++; cognitive += 3; },
            SwitchCase: () => cyclomatic++,
            CatchClause: () => cyclomatic++,
            FunctionDeclaration: () => { functions++; cognitive++; },
            FunctionExpression: () => { functions++; cognitive++; },
            ArrowFunctionExpression: () => { functions++; cognitive++; },
            ClassDeclaration: () => { classes++; cognitive += 2; },
            ClassExpression: () => { classes++; cognitive += 2; },
            BinaryExpression: (path) => {
                operators.add(path.node.operator);
                totalOperators++;
            },
            UnaryExpression: (path) => {
                operators.add(path.node.operator);
                totalOperators++;
            },
            UpdateExpression: (path) => {
                operators.add(path.node.operator);
                totalOperators++;
            },
            AssignmentExpression: (path) => {
                operators.add(path.node.operator);
                totalOperators++;
            },
            Identifier: (path) => {
                operands.add(path.node.name);
                totalOperands++;
            },
            Literal: (path) => {
                if (path.node.value !== null) {
                    operands.add(String(path.node.value));
                    totalOperands++;
                }
            },
            CallExpression: (path) => {
                if (t.isIdentifier(path.node.callee)) {
                    cognitive += 0.5;
                }
            },
            MemberExpression: () => {
                cognitive += 0.1;
            }
        });
        const halstead = this.calculateHalstead(operators.size, operands.size, totalOperators, totalOperands);
        return {
            cyclomatic,
            cognitive: Math.round(cognitive),
            halstead,
            loc: sourceCode.split('\n').length,
            functions,
            classes
        };
    }
    analyzePythonComplexity(sourceCode) {
        const lines = sourceCode.split('\n');
        let cyclomatic = 1;
        let cognitive = 0;
        let functions = 0;
        let classes = 0;
        for (const line of lines) {
            const trimmed = line.trim();
            if (trimmed.startsWith('if ') || trimmed.includes(' if '))
                cyclomatic++;
            if (trimmed.startsWith('elif '))
                cyclomatic++;
            if (trimmed.startsWith('for ')) {
                cyclomatic++;
                cognitive += 3;
            }
            if (trimmed.startsWith('while ')) {
                cyclomatic++;
                cognitive += 3;
            }
            if (trimmed.includes(' and '))
                cyclomatic++;
            if (trimmed.includes(' or '))
                cyclomatic++;
            if (trimmed.startsWith('except'))
                cyclomatic++;
            if (trimmed.startsWith('def ')) {
                functions++;
                cognitive++;
            }
            if (trimmed.startsWith('class ')) {
                classes++;
                cognitive += 2;
            }
            if (trimmed.startsWith('lambda ')) {
                functions++;
                cognitive++;
            }
        }
        return {
            cyclomatic,
            cognitive,
            halstead: this.getDefaultHalstead(),
            loc: lines.length,
            functions,
            classes
        };
    }
    analyzeJavaComplexity(sourceCode) {
        const lines = sourceCode.split('\n');
        let cyclomatic = 1;
        let cognitive = 0;
        let functions = 0;
        let classes = 0;
        for (const line of lines) {
            const trimmed = line.trim();
            if (trimmed.includes('if ') || trimmed.includes('if('))
                cyclomatic++;
            if (trimmed.includes('else if'))
                cyclomatic++;
            if (trimmed.includes('for ') || trimmed.includes('for(')) {
                cyclomatic++;
                cognitive += 3;
            }
            if (trimmed.includes('while ') || trimmed.includes('while(')) {
                cyclomatic++;
                cognitive += 3;
            }
            if (trimmed.includes('&&'))
                cyclomatic++;
            if (trimmed.includes('||'))
                cyclomatic++;
            if (trimmed.includes('case '))
                cyclomatic++;
            if (trimmed.includes('catch ') || trimmed.includes('catch('))
                cyclomatic++;
            if (trimmed.includes('void ') || trimmed.includes('public ') ||
                trimmed.includes('private ') || trimmed.includes('protected ')) {
                if (trimmed.includes('(') && trimmed.includes(')')) {
                    functions++;
                    cognitive++;
                }
            }
            if (trimmed.includes('class ')) {
                classes++;
                cognitive += 2;
            }
            if (trimmed.includes('interface ')) {
                classes++;
                cognitive += 2;
            }
        }
        return {
            cyclomatic,
            cognitive,
            halstead: this.getDefaultHalstead(),
            loc: lines.length,
            functions,
            classes
        };
    }
    calculateHalstead(uniqueOperators, uniqueOperands, totalOperators, totalOperands) {
        const vocabulary = uniqueOperators + uniqueOperands;
        const length = totalOperators + totalOperands;
        const volume = length * Math.log2(vocabulary || 1);
        const difficulty = (uniqueOperators / 2) * (totalOperands / (uniqueOperands || 1));
        const effort = volume * difficulty;
        const time = effort / 18;
        const bugs = volume / 3000;
        return {
            length,
            vocabulary,
            volume: Math.round(volume),
            difficulty: Math.round(difficulty * 100) / 100,
            effort: Math.round(effort),
            time: Math.round(time),
            bugs: Math.round(bugs * 100) / 100
        };
    }
    getDefaultHalstead() {
        return {
            length: 0,
            vocabulary: 0,
            volume: 0,
            difficulty: 0,
            effort: 0,
            time: 0,
            bugs: 0
        };
    }
    calculateTestabilityScore(complexity) {
        let score = 100;
        score -= Math.min(complexity.cyclomatic * 2, 30);
        score -= Math.min(complexity.cognitive * 1, 20);
        if (complexity.loc > 500)
            score -= 10;
        if (complexity.loc > 1000)
            score -= 10;
        if (complexity.functions > 20)
            score -= 5;
        if (complexity.classes > 10)
            score -= 5;
        if (complexity.halstead.difficulty > 20)
            score -= 10;
        if (complexity.halstead.bugs > 1)
            score -= 5;
        return Math.max(0, Math.min(100, score));
    }
    recommendTestTypes(complexity) {
        const types = ['unit'];
        if (complexity.classes > 0) {
            types.push('integration');
        }
        if (complexity.cyclomatic > 10) {
            types.push('property');
            types.push('mutation');
        }
        if (complexity.functions > 5) {
            types.push('integration');
        }
        if (complexity.loc > 200) {
            types.push('integration');
            types.push('e2e');
        }
        return [...new Set(types)];
    }
    recommendStrategies(complexity) {
        const strategies = [];
        if (complexity.cyclomatic > 5) {
            strategies.push('test-first');
        }
        if (complexity.classes > 0) {
            strategies.push('behavior-driven');
        }
        if (complexity.cognitive > 10) {
            strategies.push('example-based');
        }
        if (complexity.functions > 10) {
            strategies.push('data-driven');
        }
        if (complexity.halstead.difficulty > 15) {
            strategies.push('specification-based');
        }
        return strategies.length > 0 ? strategies : ['example-based'];
    }
    async identifyRiskAreas(sourceCode, language) {
        const riskAreas = [];
        if (language === 'typescript' || language === 'javascript') {
            const ast = parser.parse(sourceCode, {
                sourceType: 'module',
                plugins: ['typescript', 'jsx', 'decorators-legacy']
            });
            traverse(ast, {
                FunctionDeclaration: (path) => {
                    const complexity = this.calculateNodeComplexity(path.node);
                    if (complexity > 10) {
                        riskAreas.push({
                            file: 'current',
                            name: path.node.id?.name || 'anonymous',
                            level: complexity > 20 ? 'critical' : complexity > 15 ? 'high' : 'medium',
                            reasons: [`Cyclomatic complexity: ${complexity}`],
                            recommendations: [
                                'Break down into smaller functions',
                                'Add comprehensive unit tests',
                                'Consider refactoring'
                            ]
                        });
                    }
                },
                BlockStatement: (path) => {
                    const depth = this.getNodeDepth(path);
                    if (depth > 4) {
                        riskAreas.push({
                            file: 'current',
                            name: `Nested block at line ${path.node.loc?.start.line}`,
                            level: depth > 6 ? 'high' : 'medium',
                            reasons: [`Nesting depth: ${depth}`],
                            recommendations: [
                                'Reduce nesting levels',
                                'Extract nested logic to functions',
                                'Use early returns'
                            ]
                        });
                    }
                },
                TryStatement: (path) => {
                    if (!path.node.handler) {
                        riskAreas.push({
                            file: 'current',
                            name: `Try block at line ${path.node.loc?.start.line}`,
                            level: 'medium',
                            reasons: ['Try block without catch handler'],
                            recommendations: ['Add proper error handling']
                        });
                    }
                },
                MemberExpression: (path) => {
                    if (!path.node.optional && this.isPotentialNullAccess(path)) {
                        riskAreas.push({
                            file: 'current',
                            name: `Property access at line ${path.node.loc?.start.line}`,
                            level: 'low',
                            reasons: ['Potential null/undefined access'],
                            recommendations: ['Add null checks or use optional chaining']
                        });
                    }
                }
            });
        }
        return riskAreas;
    }
    calculateNodeComplexity(node) {
        let complexity = 1;
        const countComplexity = (n) => {
            if (!n)
                return;
            if (t.isIfStatement(n))
                complexity++;
            if (t.isConditionalExpression(n))
                complexity++;
            if (t.isLogicalExpression(n) && (n.operator === '&&' || n.operator === '||'))
                complexity++;
            if (t.isForStatement(n) || t.isForInStatement(n) || t.isForOfStatement(n))
                complexity++;
            if (t.isWhileStatement(n) || t.isDoWhileStatement(n))
                complexity++;
            if (t.isSwitchCase(n))
                complexity++;
            if (t.isCatchClause(n))
                complexity++;
            Object.values(n).forEach(child => {
                if (typeof child === 'object') {
                    if (Array.isArray(child)) {
                        child.forEach(countComplexity);
                    }
                    else {
                        countComplexity(child);
                    }
                }
            });
        };
        countComplexity(node);
        return complexity;
    }
    getNodeDepth(path) {
        let depth = 0;
        let current = path;
        while (current && current.parentPath) {
            if (t.isBlockStatement(current.node) || t.isFunction(current.node)) {
                depth++;
            }
            current = current.parentPath;
        }
        return depth;
    }
    isPotentialNullAccess(path) {
        const object = path.node.object;
        if (t.isIdentifier(object)) {
            const name = object.name;
            return name.includes('response') ||
                name.includes('result') ||
                name.includes('data') ||
                name.includes('error');
        }
        return false;
    }
    estimateTestingEffort(complexity, riskAreas) {
        let hours = 0;
        hours += complexity.functions * 0.5;
        hours += complexity.classes * 2;
        hours += complexity.cyclomatic * 0.1;
        hours += riskAreas.filter(r => r.level === 'critical').length * 2;
        hours += riskAreas.filter(r => r.level === 'high').length * 1;
        hours += riskAreas.filter(r => r.level === 'medium').length * 0.5;
        const breakdown = {
            unit: Math.round(hours * 0.5),
            integration: Math.round(hours * 0.3),
            e2e: Math.round(hours * 0.1),
            performance: Math.round(hours * 0.05),
            security: Math.round(hours * 0.05)
        };
        let confidence = 'medium';
        if (complexity.cyclomatic > 20 || complexity.cognitive > 30) {
            confidence = 'low';
        }
        else if (complexity.cyclomatic < 10 && complexity.cognitive < 15) {
            confidence = 'high';
        }
        return {
            hours: Math.round(hours),
            confidence,
            breakdown
        };
    }
    extractFunctions(sourceCode, language) {
        if (language === 'typescript' || language === 'javascript') {
            const sourceFile = this.project.createSourceFile('temp.ts', sourceCode, { overwrite: true });
            const functions = sourceFile.getFunctions();
            const methods = sourceFile.getClasses().flatMap(c => c.getMethods());
            return [...functions, ...methods];
        }
        return [];
    }
    extractClasses(sourceCode, language) {
        if (language === 'typescript' || language === 'javascript') {
            const sourceFile = this.project.createSourceFile('temp.ts', sourceCode, { overwrite: true });
            return sourceFile.getClasses();
        }
        return [];
    }
    extractDependencies(sourceCode, language) {
        const dependencies = [];
        if (language === 'typescript' || language === 'javascript') {
            const ast = parser.parse(sourceCode, {
                sourceType: 'module',
                plugins: ['typescript', 'jsx', 'decorators-legacy']
            });
            traverse(ast, {
                ImportDeclaration: (path) => {
                    dependencies.push(path.node.source.value);
                },
                CallExpression: (path) => {
                    if (t.isIdentifier(path.node.callee, { name: 'require' })) {
                        const arg = path.node.arguments[0];
                        if (t.isStringLiteral(arg)) {
                            dependencies.push(arg.value);
                        }
                    }
                }
            });
        }
        return [...new Set(dependencies)];
    }
    extractTestPoints(sourceCode, language) {
        const testPoints = [];
        if (language === 'typescript' || language === 'javascript') {
            const sourceFile = this.project.createSourceFile('temp.ts', sourceCode, { overwrite: true });
            const functions = sourceFile.getFunctions();
            for (const func of functions) {
                if (func.isExported()) {
                    testPoints.push({
                        type: 'function',
                        name: func.getName(),
                        parameters: func.getParameters().map(p => ({
                            name: p.getName(),
                            type: p.getType().getText(),
                            optional: p.isOptional()
                        })),
                        returnType: func.getReturnType().getText()
                    });
                }
            }
            const classes = sourceFile.getClasses();
            for (const cls of classes) {
                if (cls.isExported()) {
                    testPoints.push({
                        type: 'class',
                        name: cls.getName(),
                        methods: cls.getMethods().filter(m => !m.isPrivate()).map(m => ({
                            name: m.getName(),
                            parameters: m.getParameters().map(p => ({
                                name: p.getName(),
                                type: p.getType().getText(),
                                optional: p.isOptional()
                            })),
                            returnType: m.getReturnType().getText()
                        }))
                    });
                }
            }
        }
        return testPoints;
    }
}
