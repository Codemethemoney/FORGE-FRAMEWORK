# USA-Scope Library

**Scope Boundary Calculator for US-A Contracts**

The USA-Scope library provides precise scope calculation and boundary enforcement for US-A contracts, ensuring that code changes stay within defined limits and constraints.

## Features

- 🎯 **Precise Scope Calculation** - Accurately determines which files and directories are in scope
- 🚧 **Boundary Enforcement** - Enforces strict limits on files, lines, size, and complexity
- 🔍 **Pattern Matching** - Advanced glob, regex, and custom pattern matching
- 📊 **Complexity Analysis** - Analyzes cyclomatic and cognitive complexity
- 🔄 **Git Integration** - Tracks uncommitted changes and repository state
- 📈 **Diff Analysis** - Analyzes changes between versions
- ⚡ **Performance Optimized** - Caching and parallel processing support

## Installation

```bash
npm install @forge/usa-scope
```

## Basic Usage

```typescript
import { 
  ScopeCalculator, 
  DEFAULT_SCOPE_CONTEXT 
} from '@forge/usa-scope';
import { USAContract } from '@forge/usa-contracts';

// Initialize calculator with context
const calculator = new ScopeCalculator({
  workingDirectory: process.cwd(),
  gitRoot: process.cwd(),
  ignorePatterns: ['node_modules/**', '.git/**'],
  cacheEnabled: true
});

// Calculate scope for a contract
const contract: USAContract = {
  // ... contract definition
  scope: {
    boundary: {
      maxFiles: 50,
      maxLines: 5000,
      maxSize: 5 * 1024 * 1024, // 5MB
      maxComplexity: 100
    },
    included: [
      { path: 'src/**/*.ts', type: 'pattern' },
      { path: 'tests/**/*.test.ts', type: 'pattern' }
    ],
    excluded: [
      { path: '**/*.spec.ts', type: 'pattern' }
    ]
  }
};

const analysis = await calculator.calculate(contract);

// Check results
if (analysis.violations.length > 0) {
  console.error('Scope violations detected:', analysis.violations);
}

console.log('Scope Statistics:', analysis.statistics);
console.log('Confidence:', analysis.confidence);
console.log('Recommendations:', analysis.recommendations);
```

## Advanced Features

### Pattern Matching

```typescript
import { PatternMatcher } from '@forge/usa-scope';

const matcher = new PatternMatcher();

// Match files against patterns
const files = ['src/index.ts', 'src/utils.ts', 'tests/test.ts'];
const result = matcher.match(files, 'src/**/*.ts');

console.log('Matched:', result.matches);
console.log('Excluded:', result.excluded);
console.log('Confidence:', result.confidence);

// Check pattern validity
if (matcher.isValidPattern('src/**/*.{ts,tsx}')) {
  console.log('Pattern is valid');
}

// Create pattern from file list
const pattern = matcher.createPattern(files);
console.log('Generated pattern:', pattern);
```

### Boundary Enforcement

```typescript
import { BoundaryEnforcer } from '@forge/usa-scope';

const enforcer = new BoundaryEnforcer();

const boundary = {
  maxFiles: 100,
  maxLines: 10000,
  maxSize: 10 * 1024 * 1024, // 10MB
  maxComplexity: 500,
  strictMode: true
};

// Check if scope is within boundaries
const result = enforcer.enforce(items, boundary, statistics);

if (!result.valid) {
  console.error('Boundary violations:', result.violations);
  console.log('Suggestions:', result.suggestions);
}

// Check if scope can be expanded
const canExpand = enforcer.canExpand(
  currentItems,
  additionalItems,
  boundary,
  statistics
);

// Get utilization metrics
const utilization = enforcer.calculateUtilization(statistics, boundary);
console.log(`File utilization: ${utilization.files}%`);
console.log(`Overall utilization: ${utilization.overall}%`);
```

### Complexity Analysis

```typescript
import { ComplexityAnalyzer } from '@forge/usa-scope';

const analyzer = new ComplexityAnalyzer();

const code = `
function process(data) {
  if (data.type === 'A') {
    for (let i = 0; i < data.items.length; i++) {
      // Processing logic
    }
  }
}
`;

const metrics = await analyzer.analyze(code, 'example.ts');

console.log('Cyclomatic Complexity:', metrics.cyclomatic);
console.log('Cognitive Complexity:', metrics.cognitive);
console.log('Maintainability Index:', metrics.maintainability);
```

### Git Integration

```typescript
import { GitAnalyzer } from '@forge/usa-scope';

const gitAnalyzer = new GitAnalyzer({
  workingDirectory: process.cwd()
});

// Get repository status
const gitStatus = await gitAnalyzer.analyze();

if (gitStatus) {
  console.log('Branch:', gitStatus.branch);
  console.log('Uncommitted changes:', gitStatus.uncommittedChanges);
  console.log('Modified files:', gitStatus.modifiedFiles);
}

// Get changed files between commits
const changedFiles = await gitAnalyzer.getChangedFiles('HEAD~5', 'HEAD');
console.log('Changed files:', changedFiles);

// Get file history
const history = await gitAnalyzer.getFileHistory('src/index.ts', 10);
console.log('File history:', history);
```

### Diff Analysis

```typescript
import { DiffAnalyzer } from '@forge/usa-scope';

const diffAnalyzer = new DiffAnalyzer({
  workingDirectory: process.cwd()
});

// Analyze content differences
const oldContent = 'const x = 1;';
const newContent = 'const x = 2;\nconst y = 3;';

const diff = await diffAnalyzer.analyzeContent(
  oldContent,
  newContent,
  'example.ts'
);

console.log('Additions:', diff.additions);
console.log('Deletions:', diff.deletions);
console.log('Impact Score:', diff.impactScore);
console.log('Estimated Effort:', diff.estimatedEffort, 'hours');
```

## Configuration

### Scope Context Options

```typescript
interface ScopeContext {
  workingDirectory: string;      // Base directory for scope calculation
  gitRoot?: string;              // Git repository root
  branch?: string;               // Current git branch
  commit?: string;               // Current commit hash
  ignorePatterns?: string[];     // Patterns to ignore
  includeHidden?: boolean;       // Include hidden files (default: false)
  followSymlinks?: boolean;      // Follow symbolic links (default: false)
  cacheEnabled?: boolean;        // Enable caching (default: true)
}
```

### Scope Boundary Options

```typescript
interface ScopeBoundary {
  maxFiles: number;              // Maximum number of files
  maxLines: number;              // Maximum total lines
  maxSize: number;               // Maximum total size in bytes
  maxComplexity: number;         // Maximum cyclomatic complexity
  allowedExtensions?: string[];  // Allowed file extensions
  forbiddenPatterns?: string[];  // Forbidden file patterns
  rootDirectory?: string;        // Root directory constraint
  maxDepth?: number;             // Maximum directory depth
  strictMode?: boolean;          // Enable strict checking
}
```

## Performance Considerations

- **Caching**: Enable caching for repeated calculations on the same scope
- **Parallel Processing**: Use parallel option for large file sets
- **Ignore Patterns**: Configure ignore patterns to skip unnecessary files
- **Pattern Optimization**: Use specific patterns rather than broad wildcards

## Testing

```bash
# Run tests
npm test

# Run tests with coverage
npm run test:coverage

# Run tests in watch mode
npm run test:watch
```

## API Reference

### ScopeCalculator

- `calculate(contract: USAContract): Promise<ScopeAnalysis>` - Calculate scope analysis
- `clearCache(): void` - Clear pattern matching cache

### PatternMatcher

- `match(files: string[], pattern: string): PatternMatch` - Match files against pattern
- `matchMultiple(files: string[], patterns: string[]): PatternMatch[]` - Match multiple patterns
- `matchesPattern(file: string, pattern: string): boolean` - Check single file match
- `isValidPattern(pattern: string): boolean` - Validate pattern syntax
- `createPattern(files: string[]): string` - Generate pattern from files

### BoundaryEnforcer

- `enforce(items, boundary, statistics): EnforcementResult` - Check boundary violations
- `canExpand(current, additional, boundary, stats): boolean` - Check if scope can expand
- `suggestBoundary(items, statistics): ScopeBoundary` - Suggest optimal boundary
- `calculateUtilization(statistics, boundary): UtilizationMetrics` - Calculate utilization

### ComplexityAnalyzer

- `analyze(content: string, filePath: string): Promise<ComplexityMetrics>` - Analyze complexity

### GitAnalyzer

- `analyze(): Promise<GitScopeAnalysis>` - Get repository status
- `getChangedFiles(from: string, to: string): Promise<string[]>` - Get changed files
- `getDiffStats(from: string, to: string): Promise<DiffStats>` - Get diff statistics
- `getFileHistory(path: string, limit: number): Promise<FileHistory[]>` - Get file history

### DiffAnalyzer

- `analyzeContent(old: string, new: string, file: string): Promise<DiffAnalysis>` - Analyze content diff
- `analyzeFiles(oldPath: string, newPath: string): Promise<DiffAnalysis>` - Analyze file diff
- `analyzeDirectory(oldDir: string, newDir: string): Promise<DiffAnalysis>` - Analyze directory diff

## Error Handling

```typescript
try {
  const analysis = await calculator.calculate(contract);
  // Process results
} catch (error) {
  if (error.code === 'SCOPE_TOO_LARGE') {
    console.error('Scope exceeds maximum boundaries');
  } else if (error.code === 'INVALID_PATTERN') {
    console.error('Invalid pattern in scope definition');
  } else {
    console.error('Scope calculation failed:', error);
  }
}
```

## Best Practices

1. **Start with restrictive boundaries** - Begin with small scope and expand as needed
2. **Use specific patterns** - Prefer `src/**/*.ts` over `**/*`
3. **Exclude generated files** - Always exclude build outputs and dependencies
4. **Monitor complexity** - High complexity indicates need for refactoring
5. **Cache when possible** - Enable caching for repeated calculations
6. **Validate patterns** - Check pattern validity before using in contracts
7. **Review violations** - Address all violations before proceeding with changes

## License

MIT

## Contributing

See [CONTRIBUTING.md](../../CONTRIBUTING.md) for contribution guidelines.
