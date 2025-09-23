/**
 * Mobile Application Template
 * @module @forge/bmad-templates/templates/mobile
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
 * Create Mobile App template
 */
export function createMobileAppTemplate(): BMadTemplate {
  const questions: TemplateQuestion[] = [
    {
      id: 'platform',
      category: 'technology',
      question: 'Target platform(s)?',
      type: 'multiselect',
      options: ['iOS', 'Android', 'Both'],
      required: true,
      default: ['Both']
    },
    {
      id: 'framework',
      category: 'technology',
      question: 'Development framework?',
      type: 'select',
      options: ['React Native', 'Flutter', 'Ionic', 'Native', 'Xamarin', 'NativeScript'],
      required: true,
      default: 'React Native'
    },
    {
      id: 'ui-framework',
      category: 'ui',
      question: 'UI component library?',
      type: 'select',
      options: [
        'Native Base',
        'React Native Elements',
        'Material Design',
        'Custom',
        'None'
      ],
      required: false,
      default: 'React Native Elements'
    },
    {
      id: 'navigation',
      category: 'architecture',
      question: 'Navigation type?',
      type: 'select',
      options: ['Stack', 'Tab', 'Drawer', 'Combined'],
      required: true,
      default: 'Combined'
    },
    {
      id: 'auth',
      category: 'features',
      question: 'Authentication method?',
      type: 'select',
      options: ['Social Login', 'Email/Password', 'Biometric', 'All', 'None'],
      required: true,
      default: 'Email/Password'
    },
    {
      id: 'offline',
      category: 'features',
      question: 'Offline support required?',
      type: 'boolean',
      required: true,
      default: true
    },
    {
      id: 'push-notifications',
      category: 'features',
      question: 'Push notifications?',
      type: 'boolean',
      required: false,
      default: true
    },
    {
      id: 'analytics',
      category: 'monitoring',
      question: 'Analytics platform?',
      type: 'select',
      options: ['Firebase', 'Mixpanel', 'Amplitude', 'Custom', 'None'],
      required: false,
      default: 'Firebase'
    },
    {
      id: 'backend',
      category: 'infrastructure',
      question: 'Backend type?',
      type: 'select',
      options: ['REST API', 'GraphQL', 'Firebase', 'AWS Amplify', 'Custom'],
      required: true,
      default: 'REST API'
    },
    {
      id: 'state-management',
      category: 'architecture',
      question: 'State management?',
      type: 'select',
      options: ['Redux', 'MobX', 'Context API', 'Zustand', 'None'],
      required: false,
      default: 'Redux'
    },
    {
      id: 'testing',
      category: 'quality',
      question: 'Testing strategy?',
      type: 'select',
      options: ['Unit', 'Integration', 'E2E', 'All'],
      required: true,
      default: 'All'
    },
    {
      id: 'app-store',
      category: 'deployment',
      question: 'Deploy to app stores?',
      type: 'boolean',
      required: true,
      default: true
    }
  ];

  const contracts: ContractTemplate[] = [
    {
      id: 'mobile-setup',
      name: 'Mobile App Setup',
      description: 'Initialize mobile app project',
      baseContract: {
        intent: 'Set up mobile application project',
        scope: {
          included: ['Project structure', 'Dependencies', 'Configuration'],
          excluded: ['Features', 'Backend integration'],
          boundary: {
            maxComplexity: 2,
            maxDependencies: 10
          },
          estimatedLOC: 300
        }
      },
      parameters: [],
      constraints: [],
      validations: []
    },
    {
      id: 'mobile-ui',
      name: 'Mobile UI Components',
      description: 'User interface implementation',
      baseContract: {
        intent: 'Implement mobile UI components',
        scope: {
          included: ['Screens', 'Components', 'Navigation'],
          excluded: ['Backend', 'Business logic'],
          boundary: {
            maxComplexity: 3,
            maxDependencies: 15
          },
          estimatedLOC: 1500
        }
      },
      parameters: [],
      constraints: [],
      validations: []
    },
    {
      id: 'mobile-features',
      name: 'Mobile Features',
      description: 'Core mobile features',
      baseContract: {
        intent: 'Implement mobile-specific features',
        scope: {
          included: ['Native features', 'Device APIs', 'Platform integration'],
          excluded: ['UI', 'Backend'],
          boundary: {
            maxComplexity: 3,
            maxDependencies: 8
          },
          estimatedLOC: 800
        }
      },
      parameters: [],
      constraints: [],
      validations: []
    }
  ];

  const decompositionStrategy: DecompositionStrategy = {
    type: 'functional',
    maxDepth: 3,
    parallelizable: true,
    rules: [
      {
        condition: (task) => task.metadata.platforms?.includes('Both'),
        action: 'split',
        subtaskTemplate: 'platform-specific',
        priority: 1
      },
      {
        condition: (task) => task.metadata.hasOffline === true,
        action: 'split',
        subtaskTemplate: 'offline-sync',
        priority: 2
      }
    ]
  };

  return {
    id: uuidv4(),
    name: 'Mobile Application',
    version: '1.0.0',
    domain: TemplateDomain.MOBILE_APP,
    pattern: TemplatePattern.MVC,
    description: 'Cross-platform mobile application',
    tags: ['mobile', 'ios', 'android', 'cross-platform', 'app'],
    questions,
    contracts,
    validations: [],
    decompositionStrategy,
    avgExecutionTime: 4800,
    successRate: 0.90,
    usageCount: 0,
    author: 'FORGE Team',
    created: new Date(),
    updated: new Date()
  };
}

/**
 * Create iOS Native App template
 */
export function createIOSNativeTemplate(): BMadTemplate {
  return {
    id: uuidv4(),
    name: 'iOS Native Application',
    version: '1.0.0',
    domain: TemplateDomain.MOBILE_APP,
    pattern: TemplatePattern.MVC,
    description: 'Native iOS application with Swift',
    tags: ['ios', 'swift', 'native', 'apple', 'mobile'],
    questions: [
      {
        id: 'swift-version',
        category: 'technology',
        question: 'Swift version?',
        type: 'select',
        options: ['Swift 5.9', 'Swift 5.8', 'Swift 5.7'],
        required: true,
        default: 'Swift 5.9'
      },
      {
        id: 'min-ios',
        category: 'compatibility',
        question: 'Minimum iOS version?',
        type: 'select',
        options: ['iOS 17', 'iOS 16', 'iOS 15', 'iOS 14'],
        required: true,
        default: 'iOS 16'
      },
      {
        id: 'ui-framework',
        category: 'ui',
        question: 'UI framework?',
        type: 'select',
        options: ['SwiftUI', 'UIKit', 'Both'],
        required: true,
        default: 'SwiftUI'
      },
      {
        id: 'architecture',
        category: 'architecture',
        question: 'Architecture pattern?',
        type: 'select',
        options: ['MVVM', 'MVP', 'MVC', 'VIPER', 'Clean'],
        required: true,
        default: 'MVVM'
      }
    ],
    contracts: [],
    validations: [],
    decompositionStrategy: {
      type: 'functional',
      maxDepth: 2,
      parallelizable: true,
      rules: []
    },
    avgExecutionTime: 3600,
    successRate: 0.92,
    usageCount: 0,
    author: 'FORGE Team',
    created: new Date(),
    updated: new Date()
  };
}

/**
 * Create Android Native App template
 */
export function createAndroidNativeTemplate(): BMadTemplate {
  return {
    id: uuidv4(),
    name: 'Android Native Application',
    version: '1.0.0',
    domain: TemplateDomain.MOBILE_APP,
    pattern: TemplatePattern.MVC,
    description: 'Native Android application with Kotlin',
    tags: ['android', 'kotlin', 'native', 'google', 'mobile'],
    questions: [
      {
        id: 'language',
        category: 'technology',
        question: 'Programming language?',
        type: 'select',
        options: ['Kotlin', 'Java'],
        required: true,
        default: 'Kotlin'
      },
      {
        id: 'min-sdk',
        category: 'compatibility',
        question: 'Minimum SDK version?',
        type: 'select',
        options: ['API 34', 'API 33', 'API 31', 'API 29', 'API 26'],
        required: true,
        default: 'API 29'
      },
      {
        id: 'ui-toolkit',
        category: 'ui',
        question: 'UI toolkit?',
        type: 'select',
        options: ['Jetpack Compose', 'XML Layouts', 'Both'],
        required: true,
        default: 'Jetpack Compose'
      },
      {
        id: 'architecture',
        category: 'architecture',
        question: 'Architecture components?',
        type: 'multiselect',
        options: ['ViewModel', 'LiveData', 'Room', 'Navigation', 'WorkManager'],
        required: false,
        default: ['ViewModel', 'LiveData', 'Room']
      }
    ],
    contracts: [],
    validations: [],
    decompositionStrategy: {
      type: 'functional',
      maxDepth: 2,
      parallelizable: true,
      rules: []
    },
    avgExecutionTime: 3600,
    successRate: 0.91,
    usageCount: 0,
    author: 'FORGE Team',
    created: new Date(),
    updated: new Date()
  };
}

/**
 * Export all mobile templates
 */
export const mobileTemplates = [
  createMobileAppTemplate(),
  createIOSNativeTemplate(),
  createAndroidNativeTemplate()
];
