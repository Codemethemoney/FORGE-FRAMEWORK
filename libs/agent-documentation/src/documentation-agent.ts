import { BaseAgent, AgentRole, AgentTask, AgentResult, AgentStatus } from '@forge/agent-core';
import { DocumentationGenerator } from './generator';
import { TrainingManager } from './training';
import { KnowledgeBase } from './knowledge';
import { InteractiveDocBuilder } from './interactive';
import { DocumentationConfig, DocumentationResult, TrainingModule } from './types';
import * as path from 'path';
import * as fs from 'fs-extra';

export class DocumentationAgent extends BaseAgent {
  private generator: DocumentationGenerator;
  private trainingManager: TrainingManager;
  private knowledgeBase: KnowledgeBase;
  private interactiveBuilder: InteractiveDocBuilder;

  constructor() {
    super(AgentRole.DOCUMENTATION);
    this.generator = new DocumentationGenerator();
    this.trainingManager = new TrainingManager();
    this.knowledgeBase = new KnowledgeBase();
    this.interactiveBuilder = new InteractiveDocBuilder();
  }

  async initialize(context: any): Promise<void> {
    await super.initialize(context);
    await this.knowledgeBase.initialize();
    await this.trainingManager.initialize();
  }

  async plan(task: AgentTask): Promise<AgentTask[]> {
    const subtasks: AgentTask[] = [];

    switch (task.type) {
      case 'generate_documentation':
        subtasks.push(...this.planDocumentationGeneration(task));
        break;
      case 'create_training':
        subtasks.push(...this.planTrainingCreation(task));
        break;
      case 'update_knowledge':
        subtasks.push(...this.planKnowledgeUpdate(task));
        break;
      case 'create_interactive':
        subtasks.push(...this.planInteractiveDocCreation(task));
        break;
      default:
        throw new Error(`Unknown documentation task type: ${task.type}`);
    }

    return subtasks;
  }

  async execute(task: AgentTask): Promise<AgentResult> {
    this.status = AgentStatus.EXECUTING;
    const telemetry = this.createTelemetry();

    try {
      let result: DocumentationResult;

      switch (task.type) {
        case 'generate_api_docs':
          result = await this.generateAPIDocs(task.input);
          break;
        case 'generate_guides':
          result = await this.generateGuides(task.input);
          break;
        case 'create_tutorial':
          result = await this.createTutorial(task.input);
          break;
        case 'update_knowledge_base':
          result = await this.updateKnowledgeBase(task.input);
          break;
        case 'create_interactive_docs':
          result = await this.createInteractiveDocs(task.input);
          break;
        case 'generate_training_module':
          result = await this.generateTrainingModule(task.input);
          break;
        default:
          throw new Error(`Unknown documentation task type: ${task.type}`);
      }

      telemetry.endTime = Date.now();
      telemetry.metrics['files_generated'] = result.filesGenerated.length;

      return this.createResult(
        task.id,
        result.success ? AgentStatus.COMPLETED : AgentStatus.FAILED,
        result
      );
    } catch (error) {
      this.status = AgentStatus.FAILED;
      telemetry.errors.push(error as Error);
      throw error;
    }
  }

  private planDocumentationGeneration(task: AgentTask): AgentTask[] {
    return [
      {
        id: `${task.id}-scan`,
        type: 'scan_codebase',
        priority: 1,
        dependencies: [],
        input: { sourceDir: task.input.sourceDir }
      },
      {
        id: `${task.id}-extract`,
        type: 'extract_comments',
        priority: 2,
        dependencies: [`${task.id}-scan`],
        input: {}
      },
      {
        id: `${task.id}-generate`,
        type: 'generate_api_docs',
        priority: 3,
        dependencies: [`${task.id}-extract`],
        input: { format: task.input.format }
      },
      {
        id: `${task.id}-validate`,
        type: 'validate_documentation',
        priority: 4,
        dependencies: [`${task.id}-generate`],
        input: {}
      }
    ];
  }

  private planTrainingCreation(task: AgentTask): AgentTask[] {
    return [
      {
        id: `${task.id}-analyze`,
        type: 'analyze_learning_path',
        priority: 1,
        dependencies: [],
        input: { topic: task.input.topic }
      },
      {
        id: `${task.id}-content`,
        type: 'create_content',
        priority: 2,
        dependencies: [`${task.id}-analyze`],
        input: {}
      },
      {
        id: `${task.id}-exercises`,
        type: 'generate_exercises',
        priority: 3,
        dependencies: [`${task.id}-content`],
        input: {}
      },
      {
        id: `${task.id}-assessment`,
        type: 'create_assessment',
        priority: 4,
        dependencies: [`${task.id}-exercises`],
        input: {}
      }
    ];
  }

  private planKnowledgeUpdate(task: AgentTask): AgentTask[] {
    return [
      {
        id: `${task.id}-collect`,
        type: 'collect_changes',
        priority: 1,
        dependencies: [],
        input: {}
      },
      {
        id: `${task.id}-index`,
        type: 'index_content',
        priority: 2,
        dependencies: [`${task.id}-collect`],
        input: {}
      },
      {
        id: `${task.id}-link`,
        type: 'update_links',
        priority: 3,
        dependencies: [`${task.id}-index`],
        input: {}
      }
    ];
  }

  private planInteractiveDocCreation(task: AgentTask): AgentTask[] {
    return [
      {
        id: `${task.id}-parse`,
        type: 'parse_examples',
        priority: 1,
        dependencies: [],
        input: { examples: task.input.examples }
      },
      {
        id: `${task.id}-sandbox`,
        type: 'create_sandboxes',
        priority: 2,
        dependencies: [`${task.id}-parse`],
        input: {}
      },
      {
        id: `${task.id}-build`,
        type: 'build_interactive',
        priority: 3,
        dependencies: [`${task.id}-sandbox`],
        input: {}
      }
    ];
  }

  private async generateAPIDocs(input: any): Promise<DocumentationResult> {
    const config: DocumentationConfig = {
      sourceDir: input.sourceDir || './src',
      outputDir: input.outputDir || './docs/api',
      format: input.format || 'markdown',
      includeExamples: input.includeExamples !== false,
      includeTests: input.includeTests !== false,
      includeDiagrams: input.includeDiagrams !== false,
      generateSearch: input.generateSearch !== false
    };

    return await this.generator.generateAPIDocs(config);
  }

  private async generateGuides(input: any): Promise<DocumentationResult> {
    const guides = await this.generator.generateGuides({
      topics: input.topics || [],
      outputDir: input.outputDir || './docs/guides',
      format: input.format || 'mdx'
    });

    return guides;
  }

  private async createTutorial(input: any): Promise<DocumentationResult> {
    const tutorial = await this.trainingManager.createTutorial({
      title: input.title,
      topic: input.topic,
      difficulty: input.difficulty || 'beginner',
      estimatedTime: input.estimatedTime || '30 minutes',
      includeExercises: input.includeExercises !== false
    });

    return tutorial;
  }

  private async updateKnowledgeBase(input: any): Promise<DocumentationResult> {
    await this.knowledgeBase.update({
      entries: input.entries || [],
      rebuildIndex: input.rebuildIndex !== false
    });

    return {
      success: true,
      outputPath: './docs/knowledge',
      filesGenerated: input.entries.map((e: any) => e.path),
      metadata: {
        title: 'Knowledge Base Update',
        description: `Updated ${input.entries.length} entries`,
        category: 'knowledge',
        tags: ['knowledge-base', 'update'],
        difficulty: 'intermediate',
        estimatedTime: '5 minutes',
        prerequisites: [],
        learningObjectives: []
      }
    };
  }

  private async createInteractiveDocs(input: any): Promise<DocumentationResult> {
    return await this.interactiveBuilder.build({
      sourceFiles: input.sourceFiles || [],
      outputDir: input.outputDir || './docs/interactive',
      enablePlayground: input.enablePlayground !== false,
      includeTests: input.includeTests !== false
    });
  }

  private async generateTrainingModule(input: any): Promise<DocumentationResult> {
    const module: TrainingModule = await this.trainingManager.createModule({
      title: input.title,
      description: input.description,
      topics: input.topics || [],
      difficulty: input.difficulty || 'intermediate',
      includeAssessment: input.includeAssessment !== false
    });

    const outputPath = path.join('./docs/training', module.id);
    await fs.ensureDir(outputPath);

    // Write module files
    const filesGenerated = await this.trainingManager.writeModule(module, outputPath);

    return {
      success: true,
      outputPath,
      filesGenerated,
      metadata: {
        title: module.title,
        description: module.description,
        category: 'training',
        tags: ['training', 'module', ...input.topics],
        difficulty: input.difficulty,
        estimatedTime: `${module.modules.length * 30} minutes`,
        prerequisites: input.prerequisites || [],
        learningObjectives: module.modules.map(m => m.title)
      }
    };
  }

  async validate(task: AgentTask): Promise<boolean> {
    // Validate documentation coverage
    const coverage = await this.generator.calculateCoverage();
    if (coverage < 0.95) {
      this.emit('validation:warning', {
        message: `Documentation coverage is ${(coverage * 100).toFixed(2)}%, below 95% threshold`
      });
    }

    // Validate knowledge base integrity
    const kbValid = await this.knowledgeBase.validate();
    if (!kbValid) {
      this.emit('validation:error', {
        message: 'Knowledge base validation failed'
      });
      return false;
    }

    // Validate training materials
    const trainingValid = await this.trainingManager.validateAllModules();
    if (!trainingValid) {
      this.emit('validation:error', {
        message: 'Training module validation failed'
      });
      return false;
    }

    return true;
  }
}
