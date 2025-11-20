"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.strategyFactory = exports.DecompositionStrategyFactory = exports.DomainSpecificDecomposition = exports.RiskBasedDecomposition = exports.ComplexityBasedDecomposition = exports.DataDrivenDecomposition = exports.TemporalDecomposition = exports.FunctionalDecomposition = void 0;
const bmad_core_1 = require("@forge/bmad-core");
const uuid_1 = require("uuid");
class BaseDecompositionStrategy {
    getConfidence(task, context) {
        let confidence = 0.5;
        if (task.description && task.description.length > 50) {
            confidence += 0.1;
        }
        if (task.estimatedSize && task.estimatedSize < 500) {
            confidence += 0.2;
        }
        if (context.currentDepth < context.maxDepth / 2) {
            confidence += 0.1;
        }
        if (task.dependencies && task.dependencies.length < 3) {
            confidence += 0.1;
        }
        return Math.min(confidence, 1.0);
    }
    createSubtask(parentTask, name, description, type, estimatedSize) {
        return {
            id: (0, uuid_1.v4)(),
            name,
            description,
            type,
            status: 'pending',
            priority: parentTask.priority || 2,
            estimatedSize,
            actualSize: 0,
            complexity: parentTask.complexity || bmad_core_1.ComplexityLevel.MEDIUM,
            confidence: 0.7,
            dependencies: [],
            subtasks: [],
            metadata: {
                parentTaskId: parentTask.id,
                decompositionStrategy: this.name,
                createdAt: new Date().toISOString()
            },
            validation: parentTask.validation,
            createdAt: new Date(),
            updatedAt: new Date()
        };
    }
}
class FunctionalDecomposition extends BaseDecompositionStrategy {
    name = 'functional';
    canDecompose(task, context) {
        return (task.type === bmad_core_1.TaskType.COMPOSITE ||
            (task.description && task.description.includes(' and ')) ||
            (task.estimatedSize && task.estimatedSize > 100));
    }
    async decompose(task, context) {
        const subtasks = [];
        if (task.type === bmad_core_1.TaskType.COMPOSITE && task.subtasks) {
            return task.subtasks;
        }
        const functionalUnits = this.identifyFunctionalUnits(task);
        for (const unit of functionalUnits) {
            const subtask = this.createSubtask(task, unit.name, unit.description, bmad_core_1.TaskType.ATOMIC, Math.floor(task.estimatedSize / functionalUnits.length));
            subtasks.push(subtask);
        }
        if (subtasks.length === 0) {
            subtasks.push(this.createSubtask(task, `${task.name} - Setup`, 'Initialize and prepare', bmad_core_1.TaskType.ATOMIC, 20), this.createSubtask(task, `${task.name} - Core`, 'Main implementation', bmad_core_1.TaskType.ATOMIC, 60), this.createSubtask(task, `${task.name} - Cleanup`, 'Finalize and validate', bmad_core_1.TaskType.ATOMIC, 20));
        }
        return subtasks;
    }
    identifyFunctionalUnits(task) {
        const units = [];
        if (!task.description)
            return units;
        const andParts = task.description.split(/\s+and\s+/i);
        if (andParts.length > 1) {
            andParts.forEach((part, i) => {
                units.push({
                    name: `${task.name} - Part ${i + 1}`,
                    description: part.trim()
                });
            });
            return units;
        }
        const actionVerbs = ['create', 'update', 'delete', 'fetch', 'process', 'validate', 'transform'];
        const words = task.description.toLowerCase().split(/\s+/);
        const foundVerbs = words.filter(w => actionVerbs.includes(w));
        foundVerbs.forEach(verb => {
            units.push({
                name: `${task.name} - ${verb}`,
                description: `${verb} operations for ${task.name}`
            });
        });
        return units;
    }
}
exports.FunctionalDecomposition = FunctionalDecomposition;
class TemporalDecomposition extends BaseDecompositionStrategy {
    name = 'temporal';
    canDecompose(task, context) {
        return (task.type === bmad_core_1.TaskType.SEQUENTIAL ||
            (task.metadata && task.metadata.hasTemporalDependencies) ||
            (task.description && /first|then|after|before|finally/.test(task.description.toLowerCase())));
    }
    async decompose(task, context) {
        const phases = this.identifyTemporalPhases(task);
        const subtasks = [];
        for (let i = 0; i < phases.length; i++) {
            const phase = phases[i];
            const subtask = this.createSubtask(task, phase.name, phase.description, bmad_core_1.TaskType.ATOMIC, Math.floor(task.estimatedSize / phases.length));
            if (i > 0) {
                subtask.dependencies = [subtasks[i - 1].id];
            }
            subtasks.push(subtask);
        }
        return subtasks;
    }
    identifyTemporalPhases(task) {
        const phases = [];
        if (task.description) {
            const markers = ['first', 'then', 'next', 'after', 'finally'];
            const sentences = task.description.split(/[.!?]/);
            sentences.forEach(sentence => {
                for (const marker of markers) {
                    if (sentence.toLowerCase().includes(marker)) {
                        phases.push({
                            name: `${task.name} - Phase ${phases.length + 1}`,
                            description: sentence.trim()
                        });
                        break;
                    }
                }
            });
        }
        if (phases.length === 0) {
            phases.push({ name: `${task.name} - Initialization`, description: 'Setup and preparation phase' }, { name: `${task.name} - Processing`, description: 'Main processing phase' }, { name: `${task.name} - Finalization`, description: 'Cleanup and validation phase' });
        }
        return phases;
    }
}
exports.TemporalDecomposition = TemporalDecomposition;
class DataDrivenDecomposition extends BaseDecompositionStrategy {
    name = 'data-driven';
    canDecompose(task, context) {
        return ((task.metadata && task.metadata.dataFlow) ||
            (task.inputs && Object.keys(task.inputs).length > 0) ||
            (task.outputs && Object.keys(task.outputs).length > 0));
    }
    async decompose(task, context) {
        const subtasks = [];
        if (task.inputs) {
            const inputTask = this.createSubtask(task, `${task.name} - Input Processing`, 'Validate and process input data', bmad_core_1.TaskType.ATOMIC, 20);
            inputTask.inputs = task.inputs;
            subtasks.push(inputTask);
        }
        const transformTask = this.createSubtask(task, `${task.name} - Data Transformation`, 'Transform and manipulate data', bmad_core_1.TaskType.ATOMIC, 50);
        if (subtasks.length > 0) {
            transformTask.dependencies = [subtasks[subtasks.length - 1].id];
        }
        subtasks.push(transformTask);
        if (task.outputs) {
            const outputTask = this.createSubtask(task, `${task.name} - Output Generation`, 'Generate and format output data', bmad_core_1.TaskType.ATOMIC, 30);
            outputTask.outputs = task.outputs;
            outputTask.dependencies = [transformTask.id];
            subtasks.push(outputTask);
        }
        return subtasks;
    }
}
exports.DataDrivenDecomposition = DataDrivenDecomposition;
class ComplexityBasedDecomposition extends BaseDecompositionStrategy {
    name = 'complexity-based';
    canDecompose(task, context) {
        return (task.complexity === bmad_core_1.ComplexityLevel.HIGH ||
            task.complexity === bmad_core_1.ComplexityLevel.VERY_HIGH ||
            (task.estimatedSize && task.estimatedSize > 200));
    }
    async decompose(task, context) {
        const subtasks = [];
        const complexityLevel = task.complexity || bmad_core_1.ComplexityLevel.MEDIUM;
        switch (complexityLevel) {
            case bmad_core_1.ComplexityLevel.VERY_HIGH:
                for (let i = 0; i < 5; i++) {
                    subtasks.push(this.createSubtask(task, `${task.name} - Component ${i + 1}`, `Handle component ${i + 1} of complex task`, bmad_core_1.TaskType.ATOMIC, Math.floor(task.estimatedSize / 5)));
                }
                break;
            case bmad_core_1.ComplexityLevel.HIGH:
                for (let i = 0; i < 3; i++) {
                    subtasks.push(this.createSubtask(task, `${task.name} - Module ${i + 1}`, `Process module ${i + 1}`, bmad_core_1.TaskType.ATOMIC, Math.floor(task.estimatedSize / 3)));
                }
                break;
            default:
                subtasks.push(this.createSubtask(task, `${task.name} - Core`, 'Core implementation', bmad_core_1.TaskType.ATOMIC, 70), this.createSubtask(task, `${task.name} - Edge Cases`, 'Handle edge cases', bmad_core_1.TaskType.ATOMIC, 30));
        }
        subtasks.forEach(subtask => {
            subtask.complexity = this.reducedComplexity(complexityLevel);
        });
        return subtasks;
    }
    reducedComplexity(current) {
        switch (current) {
            case bmad_core_1.ComplexityLevel.VERY_HIGH:
                return bmad_core_1.ComplexityLevel.HIGH;
            case bmad_core_1.ComplexityLevel.HIGH:
                return bmad_core_1.ComplexityLevel.MEDIUM;
            case bmad_core_1.ComplexityLevel.MEDIUM:
                return bmad_core_1.ComplexityLevel.LOW;
            default:
                return bmad_core_1.ComplexityLevel.VERY_LOW;
        }
    }
}
exports.ComplexityBasedDecomposition = ComplexityBasedDecomposition;
class RiskBasedDecomposition extends BaseDecompositionStrategy {
    name = 'risk-based';
    canDecompose(task, context) {
        return ((task.metadata && task.metadata.riskLevel && task.metadata.riskLevel > 5) ||
            (task.validation && task.validation.required) ||
            task.type === bmad_core_1.TaskType.CONDITIONAL);
    }
    async decompose(task, context) {
        const subtasks = [];
        const assessmentTask = this.createSubtask(task, `${task.name} - Risk Assessment`, 'Identify and evaluate risks', bmad_core_1.TaskType.ATOMIC, 15);
        subtasks.push(assessmentTask);
        const mitigationTask = this.createSubtask(task, `${task.name} - Risk Mitigation`, 'Implement risk mitigation strategies', bmad_core_1.TaskType.ATOMIC, 25);
        mitigationTask.dependencies = [assessmentTask.id];
        subtasks.push(mitigationTask);
        const implementationTask = this.createSubtask(task, `${task.name} - Safe Implementation`, 'Implement with safety checks', bmad_core_1.TaskType.ATOMIC, 40);
        implementationTask.dependencies = [mitigationTask.id];
        subtasks.push(implementationTask);
        const validationTask = this.createSubtask(task, `${task.name} - Validation`, 'Validate results and safety', bmad_core_1.TaskType.ATOMIC, 20);
        validationTask.dependencies = [implementationTask.id];
        validationTask.validation = task.validation;
        subtasks.push(validationTask);
        return subtasks;
    }
}
exports.RiskBasedDecomposition = RiskBasedDecomposition;
class DomainSpecificDecomposition extends BaseDecompositionStrategy {
    name = 'domain-specific';
    domainPatterns = {
        api: ['authentication', 'validation', 'processing', 'response'],
        database: ['connection', 'query', 'transaction', 'cleanup'],
        ui: ['layout', 'styling', 'interaction', 'accessibility'],
        ml: ['preprocessing', 'training', 'evaluation', 'deployment'],
        testing: ['setup', 'execution', 'assertion', 'teardown']
    };
    canDecompose(task, context) {
        if (!task.metadata || !task.metadata.domain)
            return false;
        return Object.keys(this.domainPatterns).includes(task.metadata.domain);
    }
    async decompose(task, context) {
        const subtasks = [];
        const domain = task.metadata.domain;
        const patterns = this.domainPatterns[domain] || [];
        patterns.forEach((pattern, index) => {
            const subtask = this.createSubtask(task, `${task.name} - ${pattern.charAt(0).toUpperCase() + pattern.slice(1)}`, `Handle ${pattern} for ${task.name}`, bmad_core_1.TaskType.ATOMIC, Math.floor(task.estimatedSize / patterns.length));
            if (index > 0) {
                subtask.dependencies = [subtasks[index - 1].id];
            }
            subtasks.push(subtask);
        });
        return subtasks;
    }
}
exports.DomainSpecificDecomposition = DomainSpecificDecomposition;
class DecompositionStrategyFactory {
    strategies = new Map();
    constructor() {
        this.registerStrategy(new FunctionalDecomposition());
        this.registerStrategy(new TemporalDecomposition());
        this.registerStrategy(new DataDrivenDecomposition());
        this.registerStrategy(new ComplexityBasedDecomposition());
        this.registerStrategy(new RiskBasedDecomposition());
        this.registerStrategy(new DomainSpecificDecomposition());
    }
    registerStrategy(strategy) {
        this.strategies.set(strategy.name, strategy);
    }
    getStrategy(name) {
        return this.strategies.get(name);
    }
    getAllStrategies() {
        return Array.from(this.strategies.values());
    }
    findBestStrategy(task, context) {
        let bestStrategy;
        let highestConfidence = 0;
        for (const strategy of this.strategies.values()) {
            if (strategy.canDecompose(task, context)) {
                const confidence = strategy.getConfidence(task, context);
                if (confidence > highestConfidence) {
                    highestConfidence = confidence;
                    bestStrategy = strategy;
                }
            }
        }
        return bestStrategy;
    }
}
exports.DecompositionStrategyFactory = DecompositionStrategyFactory;
exports.strategyFactory = new DecompositionStrategyFactory();
