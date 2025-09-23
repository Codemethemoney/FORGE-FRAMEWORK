export interface DocumentationConfig {
  sourceDir: string;
  outputDir: string;
  format: 'markdown' | 'html' | 'mdx' | 'json';
  includeExamples: boolean;
  includeTests: boolean;
  includeDiagrams: boolean;
  generateSearch: boolean;
}

export interface DocumentationMetadata {
  title: string;
  description: string;
  category: string;
  tags: string[];
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  estimatedTime: string;
  prerequisites: string[];
  learningObjectives: string[];
}

export interface TrainingModule {
  id: string;
  title: string;
  description: string;
  modules: TrainingLesson[];
  assessments: Assessment[];
  completionCriteria: CompletionCriteria;
}

export interface TrainingLesson {
  id: string;
  title: string;
  content: string;
  examples: CodeExample[];
  exercises: Exercise[];
  resources: Resource[];
}

export interface CodeExample {
  id: string;
  title: string;
  description: string;
  language: string;
  code: string;
  output?: string;
  explanation: string;
  runnable: boolean;
}

export interface Exercise {
  id: string;
  title: string;
  problem: string;
  hints: string[];
  solution: string;
  tests: string;
  difficulty: number;
}

export interface Assessment {
  id: string;
  type: 'quiz' | 'coding' | 'project';
  questions: Question[];
  passingScore: number;
  timeLimit?: number;
}

export interface Question {
  id: string;
  type: 'multiple-choice' | 'code' | 'essay';
  question: string;
  options?: string[];
  correctAnswer: string | string[];
  explanation: string;
  points: number;
}

export interface CompletionCriteria {
  minScore: number;
  requiredModules: string[];
  requiredExercises: string[];
  timeTracking: boolean;
}

export interface Resource {
  id: string;
  title: string;
  type: 'video' | 'article' | 'documentation' | 'tool';
  url: string;
  description: string;
  required: boolean;
}

export interface DocumentationResult {
  success: boolean;
  outputPath: string;
  filesGenerated: string[];
  metadata: DocumentationMetadata;
  errors?: string[];
  warnings?: string[];
}

export interface KnowledgeEntry {
  id: string;
  title: string;
  content: string;
  category: string;
  tags: string[];
  relatedEntries: string[];
  lastUpdated: Date;
  version: string;
}
