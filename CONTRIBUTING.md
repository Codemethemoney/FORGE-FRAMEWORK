# Contributing to FORGE Framework

Thank you for your interest in contributing to FORGE! This document provides guidelines and instructions for contributing to the project.

## 📋 Table of Contents

- [Code of Conduct](#code-of-conduct)
- [Getting Started](#getting-started)
- [Development Process](#development-process)
- [Submitting Changes](#submitting-changes)
- [Coding Standards](#coding-standards)
- [Testing Guidelines](#testing-guidelines)
- [Documentation](#documentation)

## 🤝 Code of Conduct

By participating in this project, you agree to abide by our Code of Conduct:

- **Be Respectful**: Treat everyone with respect and kindness
- **Be Professional**: Keep discussions focused and constructive
- **Be Inclusive**: Welcome diverse perspectives and experiences
- **Be Patient**: Remember that everyone was a beginner once

## 🚀 Getting Started

1. **Fork the Repository**
   ```bash
   git clone https://github.com/your-username/forge-framework.git
   cd forge-framework
   ```

2. **Install Dependencies**
   ```bash
   nvm install
   nvm use
   corepack enable
   pnpm install
   ```

3. **Create a Branch**
   ```bash
   git checkout -b feature/your-feature-name
   ```

4. **Set Up Development Environment**
   ```bash
   cp .env.example .env
   docker-compose up -d
   pnpm run setup
   ```

## 💻 Development Process

### 1. Write Tests First (TDD)

Before implementing any feature:

```typescript
// tests/unit/my-feature.test.ts
describe('MyFeature', () => {
  it('should do something specific', () => {
    // Write your test first
    expect(myFeature()).toBe(expectedResult);
  });
});
```

### 2. Implement the Feature

Follow the FORGE methodology:
- Create a US-A contract defining the scope
- Implement incrementally with validation
- Ensure all tests pass

### 3. Document Your Code

```typescript
/**
 * Processes a T-Code manifest and generates execution plan
 * 
 * @param manifest - T-Code manifest with file spans
 * @param contract - US-A contract defining constraints
 * @returns ExecutionPlan with validated task graph
 * 
 * @example
 * const plan = processManifest(manifest, contract);
 * await orchestrator.execute(plan);
 */
export function processManifest(
  manifest: TCodeManifest,
  contract: USAContract
): ExecutionPlan {
  // Implementation
}
```

## 📝 Submitting Changes

### 1. Commit Message Format

Follow [Conventional Commits](https://www.conventionalcommits.org/):

```bash
# Format: <type>(<scope>): <subject>

# Examples:
git commit -m "feat(tcode): add semantic search capability"
git commit -m "fix(agent): resolve memory leak in orchestrator"
git commit -m "docs(api): update authentication examples"
git commit -m "test(usa): add contract validation edge cases"
git commit -m "perf(bmad): optimize task decomposition algorithm"
git commit -m "refactor(observability): simplify metrics collection"
```

**Types:**
- `feat`: New feature
- `fix`: Bug fix
- `docs`: Documentation only
- `test`: Adding tests
- `perf`: Performance improvement
- `refactor`: Code restructuring
- `style`: Formatting changes
- `chore`: Maintenance tasks

### 2. Pull Request Process

1. **Ensure all checks pass:**
   ```bash
   pnpm run lint
   pnpm run typecheck
   pnpm test
   pnpm run build
   ```

2. **Update documentation** if needed

3. **Create a US-A contract** for your changes:
   ```yaml
   # contracts/feature-xyz.yaml
   version: 1.0.0
   agent: developer
   objective: Implement feature XYZ
   scope:
     files:
       - libs/feature/src/xyz.ts
   validation:
     - tests_pass: true
     - coverage: '>= 95%'
   ```

4. **Open a Pull Request** with:
   - Clear title and description
   - Link to related issues
   - Screenshots/demos if applicable
   - US-A contract included

## 📏 Coding Standards

### TypeScript

```typescript
// ✅ Good
interface UserConfig {
  readonly id: string;
  readonly name: string;
  readonly roles: readonly Role[];
}

function processUser(config: UserConfig): Result<User, Error> {
  // Explicit error handling
  if (!validateConfig(config)) {
    return err(new ValidationError('Invalid config'));
  }
  
  return ok(new User(config));
}

// ❌ Bad
function processUser(config: any) {
  // Implicit any, no error handling
  return new User(config);
}
```

### File Structure

```
libs/my-feature/
├── src/
│   ├── index.ts           # Public API exports only
│   ├── types/             # TypeScript interfaces/types
│   ├── utils/             # Utility functions
│   ├── core/              # Core business logic
│   └── adapters/          # External integrations
├── tests/
│   ├── unit/              # Unit tests
│   └── integration/       # Integration tests
├── README.md
├── package.json
└── tsconfig.json
```

## 🧪 Testing Guidelines

### Coverage Requirements

- **Minimum**: 95% overall coverage
- **Critical Paths**: 100% coverage required
- **New Code**: Must have tests before merge

### Test Organization

```typescript
describe('ComponentName', () => {
  describe('methodName', () => {
    it('should handle normal case', () => {
      // Arrange
      const input = setupInput();
      
      // Act
      const result = component.method(input);
      
      // Assert
      expect(result).toMatchExpectedOutput();
    });

    it('should handle error case', () => {
      // Test error scenarios
    });

    it('should handle edge case', () => {
      // Test boundary conditions
    });
  });
});
```

### Running Tests

```bash
# All tests
pnpm test

# Specific library
pnpm test tcode-core

# With coverage
pnpm test:coverage

# Watch mode
pnpm test:watch

# E2E tests
pnpm test:e2e
```

## 📚 Documentation

### Code Documentation

- All public APIs must have JSDoc comments
- Include examples for complex functions
- Document parameters, returns, and exceptions

### ADRs (Architecture Decision Records)

For significant changes, create an ADR:

```markdown
# ADR-XXXX: Title

## Status
Accepted/Proposed/Deprecated

## Context
Why this decision is needed

## Decision
What we decided to do

## Consequences
What happens as a result
```

### API Documentation

Update OpenAPI specs for API changes:

```yaml
paths:
  /api/v1/resource:
    post:
      summary: Create resource
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/Resource'
      responses:
        '201':
          description: Resource created
```

## 🔧 Tools and Scripts

```bash
# Development
pnpm run dev              # Start dev server
pnpm run build            # Build all packages

# Quality
pnpm run lint:fix         # Auto-fix linting issues
pnpm run format           # Format with Prettier
pnpm run typecheck        # TypeScript validation

# Testing
pnpm test                 # Run tests
pnpm test:coverage        # Coverage report
pnpm test:mutation        # Mutation testing

# Documentation
pnpm run docs:build       # Build documentation
pnpm run docs:serve       # Serve documentation
```

## 🎯 Areas for Contribution

### Good First Issues

Look for issues labeled `good-first-issue`:
- Documentation improvements
- Test coverage increases
- Minor bug fixes
- Code formatting

### Feature Requests

Check issues labeled `enhancement`:
- New agent capabilities
- Performance optimizations
- Tool integrations
- UI improvements

### Priority Areas

- **T-Code System**: Token optimization algorithms
- **US-A Contracts**: Validation rule engines
- **Agent Framework**: New agent types
- **B-Mad**: Decomposition strategies
- **Observability**: Custom metrics
- **ML**: Model improvements

## ❓ Questions?

- **Discord**: [Join our community](https://discord.gg/forge)
- **GitHub Discussions**: [Ask questions](https://github.com/forge-framework/forge/discussions)
- **Email**: contribute@forge-framework.dev

Thank you for contributing to FORGE! 🚀