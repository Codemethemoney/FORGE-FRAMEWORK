# US-A Contract Generator

Natural Language to US-A Contract Generator for the FORGE Framework.

## 📋 Overview

The USA Generator transforms natural language descriptions into structured US-A contracts. It uses NLP techniques to extract intents, entities, requirements, and metrics from text, then generates valid contracts that can be validated by the USA Contract system.

## 🚀 Features

### Natural Language Processing
- **Intent Extraction**: Identifies problems, solutions, requirements, and metrics
- **Entity Recognition**: Detects files, directories, components, systems, and technologies
- **Metric Extraction**: Finds performance targets, percentages, and measurements
- **Requirement Analysis**: Categorizes and prioritizes requirements (MoSCoW)
- **Sentiment Analysis**: Determines positive, negative, or neutral tone
- **Date Extraction**: Identifies absolute and relative dates

### Contract Generation
- **Intelligent Mapping**: Maps NL elements to contract structures
- **Template Matching**: Matches input to common contract patterns
- **Scope Detection**: Automatically identifies files and directories
- **Criteria Generation**: Creates testable acceptance criteria
- **Compliance Rules**: Adds appropriate compliance based on project type
- **Confidence Scoring**: Provides confidence levels for generated content

### Template System
- **Built-in Templates**: 
  - API Feature Implementation
  - Performance Optimization
  - Bug Fix
  - Security Enhancement
  - Code Refactoring
  - Infrastructure Setup
- **Pattern Matching**: Uses keywords and regex patterns
- **Template Application**: Merges templates with custom content

## 📦 Installation

```bash
cd libs/usa-generator
npm install
```

## 🔧 Usage

### Basic Generation

```typescript
import { ContractGenerator } from '@forge/usa-generator';

const generator = new ContractGenerator({
  author: {
    name: 'John Developer',
    email: 'john@example.com'
  },
  projectType: 'api',
  addDefaultCompliance: true
});

const text = `
  The authentication system is broken. Users cannot login.
  Fix the OAuth implementation in src/auth/oauth.ts.
  Response time should be under 200ms.
  Achieve 95% test coverage.
`;

const result = await generator.generate(text);

console.log('Contract Generated!');
console.log('Confidence:', result.confidence.overall);
console.log('Warnings:', result.warnings);
console.log('Suggestions:', result.suggestions);
```

### Using the NL Parser Directly

```typescript
import { NLParser } from '@forge/usa-generator';

const parser = new NLParser();
const result = parser.parse('Fix the memory leak causing crashes');

console.log('Intents:', result.intents);
console.log('Entities:', result.entities);
console.log('Metrics:', result.metrics);
console.log('Sentiment:', result.sentiment);
```

### Template Matching

```typescript
import { TemplateMatcher } from '@forge/usa-generator';

const matcher = new TemplateMatcher();
const text = 'Add new REST API endpoint for user management';

const match = matcher.getBestMatch(text);
if (match) {
  console.log('Matched template:', match.template.name);
  console.log('Confidence:', match.score);
  
  // Apply template to generate contract structure
  const contract = matcher.applyTemplate(match.template);
}
```

### Generation with Context

```typescript
const request = {
  description: 'Build authentication API with OAuth support',
  context: {
    projectType: 'api',
    language: 'typescript',
    framework: 'express'
  },
  hints: {
    priority: 'high',
    scope: {
      included: {
        directories: ['src/auth/']
      }
    }
  }
};

const result = await generator.generate(request);
```

### Refining Contracts

```typescript
// Generate initial contract
const result = await generator.generate('Fix authentication bug');

// Refine with additional information
const refined = generator.refine(
  result.contract,
  'Response time should be under 150ms. Add JWT token support.'
);
```

## 📊 Examples

### Example 1: Bug Fix

**Input:**
```text
The memory leak in the indexing system is causing out-of-memory errors.
It happens when processing files larger than 100MB.
Fix the buffer cleanup in libs/tcode-core/src/index/index.ts.
Memory usage should stay below 500MB.
```

**Generated Contract (excerpt):**
```yaml
metadata:
  priority: high
  status: draft
  
intent:
  problem:
    summary: "Memory leak in the indexing system causing OOM errors"
    description: "The indexing system has a memory leak when processing large files..."
    affectedEntities: ["indexing system"]
    
  solution:
    summary: "Fix buffer cleanup in the indexer"
    approach: "Implement proper disposal patterns and memory management..."
    
  metrics:
    - name: "Memory Usage"
      target: 500
      unit: "MB"
      
scope:
  included:
    files: ["libs/tcode-core/src/index/index.ts"]
    
acceptanceCriteria:
  - description: "Memory usage stays below 500MB"
    type: automated
    validation:
      command: "npm run test:memory"
      expected: 500
```

### Example 2: Feature Implementation

**Input:**
```text
Implement a new REST API endpoint for user profile management.
It should support CRUD operations with proper validation.
Use TypeScript and Express framework.
Response time must be under 100ms.
Add authentication using JWT tokens.
Include unit tests with 90% coverage.
```

**Generated Contract Features:**
- Intent with clear problem/solution
- Scope including API directories
- Multiple acceptance criteria for CRUD operations
- Compliance rules for coverage and security
- Execution configuration for Node.js

## 🎯 Confidence Scoring

The generator provides confidence scores for different aspects:

- **Overall**: Combined confidence (0-1)
- **Intent**: How well problem/solution were extracted
- **Scope**: Clarity of file/directory boundaries  
- **Criteria**: Quality of testable requirements

High confidence (>0.7) indicates good extraction quality.
Low confidence (<0.5) suggests more detail needed.

## 🛠️ Configuration Options

### Generator Options

```typescript
interface GeneratorOptions {
  author: {
    name: string;
    email?: string;
    tcodeUri?: string;
  };
  defaultPriority?: 'critical' | 'high' | 'medium' | 'low';
  defaultStatus?: 'draft' | 'proposed' | 'approved' | 'active';
  projectType?: 'api' | 'library' | 'application' | 'service';
  framework?: string;
  addDefaultCompliance?: boolean;
  addDefaultExecution?: boolean;
  confidenceThreshold?: number;
  templates?: {
    compliance?: Partial<USAContractCompliance>;
    execution?: Partial<USAContractExecution>;
  };
}
```

### Parser Options

```typescript
interface NLParserOptions {
  extractDates?: boolean;
  analyzeSentiment?: boolean;
  extractTechnicalTerms?: boolean;
  minConfidence?: number;
  customPatterns?: Record<string, RegExp>;
  domainVocabulary?: string[];
}
```

## 📁 Project Structure

```
libs/usa-generator/
├── src/
│   ├── parser/
│   │   └── nl-parser.ts         # Natural language processing
│   ├── generator/
│   │   ├── contract-generator.ts # Main generator logic
│   │   └── template-matcher.ts   # Template matching system
│   └── index.ts                  # Main exports
├── tests/
│   ├── nl-parser.test.ts        # Parser tests
│   ├── contract-generator.test.ts # Generator tests
│   └── template-matcher.test.ts  # Template tests
├── package.json
├── tsconfig.json
├── vitest.config.ts
└── README.md
```

## 🧪 Testing

```bash
# Run all tests
npm test

# Watch mode
npm run test:watch

# Coverage report
npm run test:coverage
```

## 📈 Performance

- **Parsing Speed**: <100ms for typical input
- **Generation Speed**: <200ms for complete contract
- **Template Matching**: <50ms for all templates
- **Memory Usage**: <50MB for processing

## 🔄 Integration with USA Contracts

Generated contracts are fully compatible with the USA Contract validation system:

```typescript
import { ContractGenerator } from '@forge/usa-generator';
import { ContractValidator } from '@forge/usa-contracts';

// Generate contract from NL
const generator = new ContractGenerator({ author: { name: 'Dev' } });
const genResult = await generator.generate('Fix authentication bug');

// Validate generated contract
const validator = new ContractValidator();
const valResult = await validator.validate(genResult.contract);

console.log('Valid:', valResult.valid);
```

## 🚀 Best Practices

1. **Provide Clear Descriptions**: More detail = higher confidence
2. **Include Specific Files**: Mention exact file paths when known
3. **Specify Metrics**: Include numbers and measurements
4. **Use Keywords**: "must", "should", "require" help identify requirements
5. **Add Context**: Mention technologies and frameworks

## 🎨 Custom Templates

Create custom templates for your domain:

```typescript
const customTemplate: ContractTemplate = {
  id: 'custom-migration',
  name: 'Database Migration',
  category: 'infrastructure',
  keywords: ['migrate', 'database', 'schema'],
  patterns: [/migrate\s+database/i],
  template: {
    intent: {
      problem: {
        summary: 'Database schema needs updating'
      }
    },
    scope: {
      included: {
        directories: ['migrations/']
      }
    }
  },
  confidence: 0.85,
  examples: ['Migrate database schema']
};

matcher.addTemplate(customTemplate);
```

## 📝 Natural Language Tips

### Good Input Examples

✅ **Specific and Detailed:**
```
Fix the memory leak in UserService.ts that occurs when processing 
large datasets. Memory usage should not exceed 512MB. The issue 
is in the data transformation loop around line 145.
```

✅ **Clear Requirements:**
```
The API must validate all input parameters. Response time should 
be under 200ms. All endpoints require JWT authentication. 
Achieve 95% code coverage.
```

### Poor Input Examples

❌ **Too Vague:**
```
Fix the bug
```

❌ **No Context:**
```
Make it faster
```

## 🤝 Contributing

Contributions welcome! Areas for improvement:
- Additional NLP patterns
- More contract templates
- ML-based intent classification
- Language support beyond English

## 📄 License

MIT

---

**Status**: Section 3 of Phase 2 is complete. Natural Language to Contract generation is fully implemented with NLP parsing, template matching, and intelligent contract generation.
