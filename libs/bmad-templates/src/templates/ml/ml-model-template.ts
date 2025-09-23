/**
 * Machine Learning Model Template
 * @module @forge/bmad-templates/templates/ml
 * @version 1.0.0
 */

import { v4 as uuidv4 } from 'uuid';
import {
  BMadTemplate,
  TemplateDomain,
  TemplatePattern,
  TemplateQuestion,
  ContractTemplate,
  DecompositionStrategy
} from '../../types';

/**
 * Create ML Model Training template
 */
export function createMLModelTemplate(): BMadTemplate {
  const questions: TemplateQuestion[] = [
    {
      id: 'ml-task',
      category: 'problem',
      question: 'What type of ML task?',
      type: 'select',
      options: [
        'Classification',
        'Regression', 
        'Clustering',
        'Time Series',
        'NLP',
        'Computer Vision',
        'Recommendation',
        'Anomaly Detection'
      ],
      required: true,
      default: 'Classification'
    },
    {
      id: 'framework',
      category: 'technology',
      question: 'Which ML framework?',
      type: 'select',
      options: ['TensorFlow', 'PyTorch', 'Scikit-learn', 'XGBoost', 'LightGBM', 'Keras', 'JAX'],
      required: true,
      default: 'TensorFlow'
    },
    {
      id: 'data-size',
      category: 'data',
      question: 'Approximate dataset size?',
      type: 'select',
      options: ['< 1GB', '1-10GB', '10-100GB', '> 100GB'],
      required: true,
      default: '1-10GB'
    },
    {
      id: 'model-architecture',
      category: 'architecture',
      question: 'Model architecture type?',
      type: 'select',
      options: [
        'Neural Network',
        'CNN',
        'RNN/LSTM',
        'Transformer',
        'Random Forest',
        'Gradient Boosting',
        'SVM',
        'Custom'
      ],
      required: true,
      default: 'Neural Network'
    },
    {
      id: 'training-infrastructure',
      category: 'infrastructure',
      question: 'Training infrastructure?',
      type: 'select',
      options: ['Local', 'Cloud GPU', 'Distributed', 'Edge'],
      required: true,
      default: 'Cloud GPU'
    },
    {
      id: 'hyperparameter-tuning',
      category: 'optimization',
      question: 'Hyperparameter tuning strategy?',
      type: 'select',
      options: ['Grid Search', 'Random Search', 'Bayesian Optimization', 'None'],
      required: false,
      default: 'Random Search'
    },
    {
      id: 'model-serving',
      category: 'deployment',
      question: 'Model serving approach?',
      type: 'select',
      options: ['REST API', 'Batch', 'Streaming', 'Edge Deployment'],
      required: true,
      default: 'REST API'
    },
    {
      id: 'monitoring',
      category: 'mlops',
      question: 'Enable model monitoring?',
      type: 'boolean',
      required: true,
      default: true
    },
    {
      id: 'experiment-tracking',
      category: 'mlops',
      question: 'Experiment tracking tool?',
      type: 'select',
      options: ['MLflow', 'Weights & Biases', 'TensorBoard', 'Neptune', 'None'],
      required: false,
      default: 'MLflow'
    },
    {
      id: 'explainability',
      category: 'ethics',
      question: 'Include model explainability?',
      type: 'boolean',
      required: false,
      default: true
    }
  ];

  const contracts: ContractTemplate[] = [
    {
      id: 'ml-data-prep',
      name: 'Data Preparation Pipeline',
      description: 'Data loading, cleaning, and preprocessing',
      baseContract: {
        intent: 'Prepare data for ML training',
        scope: {
          included: ['Data loading', 'Preprocessing', 'Feature engineering'],
          excluded: ['Model training', 'Deployment'],
          boundary: {
            maxComplexity: 3,
            maxDependencies: 5
          },
          estimatedLOC: 500
        }
      },
      parameters: [],
      constraints: [],
      validations: []
    },
    {
      id: 'ml-model-training',
      name: 'Model Training Pipeline',
      description: 'Model architecture and training loop',
      baseContract: {
        intent: 'Train ML model',
        scope: {
          included: ['Model definition', 'Training', 'Validation'],
          excluded: ['Data preparation', 'Deployment'],
          boundary: {
            maxComplexity: 4,
            maxDependencies: 8
          },
          estimatedLOC: 800
        }
      },
      parameters: [],
      constraints: [],
      validations: []
    },
    {
      id: 'ml-evaluation',
      name: 'Model Evaluation',
      description: 'Model evaluation and metrics',
      baseContract: {
        intent: 'Evaluate model performance',
        scope: {
          included: ['Metrics', 'Validation', 'Testing'],
          excluded: ['Training', 'Deployment'],
          boundary: {
            maxComplexity: 2,
            maxDependencies: 3
          },
          estimatedLOC: 300
        }
      },
      parameters: [],
      constraints: [],
      validations: []
    }
  ];

  const decompositionStrategy: DecompositionStrategy = {
    type: 'temporal',
    maxDepth: 3,
    parallelizable: true,
    rules: [
      {
        condition: (task) => task.metadata.dataSize === '> 100GB',
        action: 'parallelize',
        priority: 1
      },
      {
        condition: (task) => task.metadata.hasHyperparameterTuning === true,
        action: 'split',
        subtaskTemplate: 'hyperparameter-optimization',
        priority: 2
      }
    ]
  };

  return {
    id: uuidv4(),
    name: 'Machine Learning Model',
    version: '1.0.0',
    domain: TemplateDomain.ML_MODEL,
    pattern: TemplatePattern.PIPELINE,
    description: 'Complete ML pipeline from data to deployment',
    tags: ['ml', 'ai', 'model', 'training', 'pipeline'],
    questions,
    contracts,
    validations: [],
    decompositionStrategy,
    avgExecutionTime: 7200,
    successRate: 0.88,
    usageCount: 0,
    author: 'FORGE Team',
    created: new Date(),
    updated: new Date()
  };
}

/**
 * Create Deep Learning template
 */
export function createDeepLearningTemplate(): BMadTemplate {
  const baseTemplate = createMLModelTemplate();
  
  return {
    ...baseTemplate,
    id: uuidv4(),
    name: 'Deep Learning Model',
    description: 'Deep neural network model with advanced architectures',
    tags: ['deep-learning', 'neural-network', ...baseTemplate.tags],
    questions: [
      ...baseTemplate.questions,
      {
        id: 'gpu-count',
        category: 'infrastructure',
        question: 'Number of GPUs for training?',
        type: 'number',
        required: false,
        default: 1,
        validation: (value) => value >= 0 && value <= 8
      },
      {
        id: 'mixed-precision',
        category: 'optimization',
        question: 'Use mixed precision training?',
        type: 'boolean',
        required: false,
        default: true
      }
    ]
  };
}

/**
 * Create Computer Vision template
 */
export function createComputerVisionTemplate(): BMadTemplate {
  return {
    id: uuidv4(),
    name: 'Computer Vision Model',
    version: '1.0.0',
    domain: TemplateDomain.ML_MODEL,
    pattern: TemplatePattern.PIPELINE,
    description: 'Computer vision model for image/video processing',
    tags: ['cv', 'computer-vision', 'image', 'video', 'ml'],
    questions: [
      {
        id: 'cv-task',
        category: 'problem',
        question: 'Computer vision task?',
        type: 'select',
        options: [
          'Image Classification',
          'Object Detection',
          'Segmentation',
          'Face Recognition',
          'OCR',
          'Pose Estimation'
        ],
        required: true,
        default: 'Image Classification'
      },
      {
        id: 'pretrained-model',
        category: 'model',
        question: 'Use pretrained model?',
        type: 'select',
        options: ['ResNet', 'EfficientNet', 'YOLO', 'Vision Transformer', 'None'],
        required: false,
        default: 'ResNet'
      },
      {
        id: 'augmentation',
        category: 'data',
        question: 'Data augmentation strategy?',
        type: 'select',
        options: ['Basic', 'Advanced', 'AutoAugment', 'None'],
        required: true,
        default: 'Basic'
      }
    ],
    contracts: [],
    validations: [],
    decompositionStrategy: {
      type: 'functional',
      maxDepth: 3,
      parallelizable: true,
      rules: []
    },
    avgExecutionTime: 5400,
    successRate: 0.90,
    usageCount: 0,
    author: 'FORGE Team',
    created: new Date(),
    updated: new Date()
  };
}

/**
 * Create NLP Model template
 */
export function createNLPModelTemplate(): BMadTemplate {
  return {
    id: uuidv4(),
    name: 'NLP Model',
    version: '1.0.0',
    domain: TemplateDomain.ML_MODEL,
    pattern: TemplatePattern.PIPELINE,
    description: 'Natural Language Processing model',
    tags: ['nlp', 'text', 'language', 'ml', 'transformer'],
    questions: [
      {
        id: 'nlp-task',
        category: 'problem',
        question: 'NLP task type?',
        type: 'select',
        options: [
          'Text Classification',
          'Named Entity Recognition',
          'Sentiment Analysis',
          'Text Generation',
          'Translation',
          'Question Answering',
          'Summarization'
        ],
        required: true,
        default: 'Text Classification'
      },
      {
        id: 'model-size',
        category: 'model',
        question: 'Model size preference?',
        type: 'select',
        options: ['Small (<100M)', 'Medium (100M-1B)', 'Large (>1B)'],
        required: true,
        default: 'Medium (100M-1B)'
      },
      {
        id: 'pretrained',
        category: 'model',
        question: 'Use pretrained model?',
        type: 'select',
        options: ['BERT', 'GPT', 'RoBERTa', 'T5', 'Custom'],
        required: true,
        default: 'BERT'
      }
    ],
    contracts: [],
    validations: [],
    decompositionStrategy: {
      type: 'functional',
      maxDepth: 3,
      parallelizable: false,
      rules: []
    },
    avgExecutionTime: 4800,
    successRate: 0.89,
    usageCount: 0,
    author: 'FORGE Team',
    created: new Date(),
    updated: new Date()
  };
}

/**
 * Export all ML templates
 */
export const mlTemplates = [
  createMLModelTemplate(),
  createDeepLearningTemplate(),
  createComputerVisionTemplate(),
  createNLPModelTemplate()
];
