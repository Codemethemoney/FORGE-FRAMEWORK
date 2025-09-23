import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { DocumentationAgent } from '../src/documentation-agent';
import { AgentRole, AgentStatus, AgentTask } from '@forge/agent-core';
import * as fs from 'fs-extra';
import * as path from 'path';

vi.mock('fs-extra');

describe('DocumentationAgent', () => {
  let agent: DocumentationAgent;
  let mockContext: any;

  beforeEach(async () => {
    agent = new DocumentationAgent();
    mockContext = {
      sessionId: 'test-session',
      projectId: 'test-project',
      config: {},
      constraints: {
        maxTokens: 4000,
        temperature: 0.7,
        parallelism: 4
      }
    };
    await agent.initialize(mockContext);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('initialization', () => {
    it('should initialize with correct role', () => {
      expect(agent.getRole()).toBe(AgentRole.DOCUMENTATION);
    });

    it('should initialize knowledge base and training manager', async () => {
      const newAgent = new DocumentationAgent();
      await newAgent.initialize(mockContext);
      expect(newAgent.getStatus()).toBe(AgentStatus.IDLE);
    });
  });

  describe('plan', () => {
    it('should plan documentation generation tasks', async () => {
      const task: AgentTask = {
        id: 'doc-001',
        type: 'generate_documentation',
        priority: 1,
        dependencies: [],
        input: {
          sourceDir: './src',
          format: 'markdown'
        }
      };

      const subtasks = await agent.plan(task);
      
      expect(subtasks).toHaveLength(4);
      expect(subtasks[0].type).toBe('scan_codebase');
      expect(subtasks[1].type).toBe('extract_comments');
      expect(subtasks[2].type).toBe('generate_api_docs');
      expect(subtasks[3].type).toBe('validate_documentation');
    });

    it('should plan training creation tasks', async () => {
      const task: AgentTask = {
        id: 'train-001',
        type: 'create_training',
        priority: 1,
        dependencies: [],
        input: {
          topic: 'Agent Framework',
          includeAssessment: true
        }
      };

      const subtasks = await agent.plan(task);
      
      expect(subtasks).toHaveLength(4);
      expect(subtasks[0].type).toBe('analyze_learning_path');
      expect(subtasks[1].type).toBe('create_content');
      expect(subtasks[2].type).toBe('generate_exercises');
      expect(subtasks[3].type).toBe('create_assessment');
    });

    it('should plan knowledge update tasks', async () => {
      const task: AgentTask = {
        id: 'kb-001',
        type: 'update_knowledge',
        priority: 1,
        dependencies: [],
        input: {
          entries: []
        }
      };

      const subtasks = await agent.plan(task);
      
      expect(subtasks).toHaveLength(3);
      expect(subtasks[0].type).toBe('collect_changes');
      expect(subtasks[1].type).toBe('index_content');
      expect(subtasks[2].type).toBe('update_links');
    });

    it('should plan interactive documentation creation', async () => {
      const task: AgentTask = {
        id: 'interactive-001',
        type: 'create_interactive',
        priority: 1,
        dependencies: [],
        input: {
          examples: [],
          enablePlayground: true
        }
      };

      const subtasks = await agent.plan(task);
      
      expect(subtasks).toHaveLength(3);
      expect(subtasks[0].type).toBe('parse_examples');
      expect(subtasks[1].type).toBe('create_sandboxes');
      expect(subtasks[2].type).toBe('build_interactive');
    });

    it('should throw error for unknown task type', async () => {
      const task: AgentTask = {
        id: 'unknown-001',
        type: 'unknown_task',
        priority: 1,
        dependencies: [],
        input: {}
      };

      await expect(agent.plan(task)).rejects.toThrow('Unknown documentation task type');
    });
  });

  describe('execute', () => {
    it('should generate API documentation', async () => {
      const task: AgentTask = {
        id: 'api-001',
        type: 'generate_api_docs',
        priority: 1,
        dependencies: [],
        input: {
          sourceDir: './src',
          outputDir: './docs/api',
          format: 'markdown'
        }
      };

      vi.mocked(fs.ensureDir).mockResolvedValue(undefined as any);
      vi.mocked(fs.pathExists).mockResolvedValue(true);
      vi.mocked(fs.readFile).mockResolvedValue('// Sample code');
      vi.mocked(fs.writeFile).mockResolvedValue(undefined);

      const result = await agent.execute(task);
      
      expect(result.status).toBe(AgentStatus.COMPLETED);
      expect(result.output.success).toBe(true);
      expect(result.output.outputPath).toBe('./docs/api');
    });

    it('should generate guides', async () => {
      const task: AgentTask = {
        id: 'guide-001',
        type: 'generate_guides',
        priority: 1,
        dependencies: [],
        input: {
          topics: [
            { slug: 'getting-started', title: 'Getting Started', description: 'Intro guide' }
          ],
          outputDir: './docs/guides'
        }
      };

      vi.mocked(fs.ensureDir).mockResolvedValue(undefined as any);
      vi.mocked(fs.writeFile).mockResolvedValue(undefined);

      const result = await agent.execute(task);
      
      expect(result.status).toBe(AgentStatus.COMPLETED);
      expect(result.output.success).toBe(true);
    });

    it('should create tutorials', async () => {
      const task: AgentTask = {
        id: 'tutorial-001',
        type: 'create_tutorial',
        priority: 1,
        dependencies: [],
        input: {
          title: 'Agent Tutorial',
          topic: 'Agents',
          difficulty: 'beginner'
        }
      };

      vi.mocked(fs.ensureDir).mockResolvedValue(undefined as any);
      vi.mocked(fs.writeFile).mockResolvedValue(undefined);

      const result = await agent.execute(task);
      
      expect(result.status).toBe(AgentStatus.COMPLETED);
      expect(result.output.success).toBe(true);
    });

    it('should update knowledge base', async () => {
      const task: AgentTask = {
        id: 'kb-update-001',
        type: 'update_knowledge_base',
        priority: 1,
        dependencies: [],
        input: {
          entries: [
            { path: 'entry1.md', content: 'Entry 1' }
          ]
        }
      };

      vi.mocked(fs.ensureDir).mockResolvedValue(undefined as any);
      vi.mocked(fs.pathExists).mockResolvedValue(false);
      vi.mocked(fs.writeFile).mockResolvedValue(undefined);

      const result = await agent.execute(task);
      
      expect(result.status).toBe(AgentStatus.COMPLETED);
      expect(result.output.success).toBe(true);
    });

    it('should create interactive documentation', async () => {
      const task: AgentTask = {
        id: 'interactive-001',
        type: 'create_interactive_docs',
        priority: 1,
        dependencies: [],
        input: {
          sourceFiles: ['./src/example.ts'],
          enablePlayground: true
        }
      };

      vi.mocked(fs.ensureDir).mockResolvedValue(undefined as any);
      vi.mocked(fs.pathExists).mockResolvedValue(true);
      vi.mocked(fs.readFile).mockResolvedValue('// Example code');
      vi.mocked(fs.writeFile).mockResolvedValue(undefined);

      const result = await agent.execute(task);
      
      expect(result.status).toBe(AgentStatus.COMPLETED);
      expect(result.output.success).toBe(true);
    });

    it('should generate training modules', async () => {
      const task: AgentTask = {
        id: 'training-001',
        type: 'generate_training_module',
        priority: 1,
        dependencies: [],
        input: {
          title: 'FORGE Training',
          description: 'Complete training module',
          topics: ['agents', 'documentation'],
          includeAssessment: true
        }
      };

      vi.mocked(fs.ensureDir).mockResolvedValue(undefined as any);
      vi.mocked(fs.writeFile).mockResolvedValue(undefined);

      const result = await agent.execute(task);
      
      expect(result.status).toBe(AgentStatus.COMPLETED);
      expect(result.output.success).toBe(true);
      expect(result.output.metadata.category).toBe('training');
    });

    it('should handle execution errors', async () => {
      const task: AgentTask = {
        id: 'error-001',
        type: 'generate_api_docs',
        priority: 1,
        dependencies: [],
        input: {}
      };

      vi.mocked(fs.ensureDir).mockRejectedValue(new Error('File system error'));

      await expect(agent.execute(task)).rejects.toThrow('File system error');
      expect(agent.getStatus()).toBe(AgentStatus.FAILED);
    });
  });

  describe('validate', () => {
    it('should validate documentation coverage', async () => {
      vi.mocked(fs.pathExists).mockResolvedValue(true);
      vi.mocked(fs.readdir).mockResolvedValue([
        { name: 'file1.ts', isDirectory: () => false } as any,
        { name: 'file2.ts', isDirectory: () => false } as any
      ]);
      vi.mocked(fs.readFile).mockResolvedValue('/** JSDoc */ function test() {}');

      const task: AgentTask = {
        id: 'validate-001',
        type: 'validate',
        priority: 1,
        dependencies: [],
        input: {}
      };

      const isValid = await agent.validate(task);
      expect(isValid).toBe(true);
    });

    it('should warn on low documentation coverage', async () => {
      vi.mocked(fs.pathExists).mockResolvedValue(true);
      vi.mocked(fs.readdir).mockResolvedValue([
        { name: 'file1.ts', isDirectory: () => false } as any,
        { name: 'file2.ts', isDirectory: () => false } as any
      ]);
      vi.mocked(fs.readFile).mockResolvedValue('function test() {}'); // No JSDoc

      const warnings: any[] = [];
      agent.on('validation:warning', (warning) => warnings.push(warning));

      const task: AgentTask = {
        id: 'validate-002',
        type: 'validate',
        priority: 1,
        dependencies: [],
        input: {}
      };

      await agent.validate(task);
      expect(warnings).toHaveLength(1);
      expect(warnings[0].message).toContain('Documentation coverage');
    });
  });
});
