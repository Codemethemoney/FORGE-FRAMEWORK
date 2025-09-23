# 🚀 FORGE Framework

> **F**ast **O**rchestrated **R**eal-time **G**eneration **E**ngine  
> Lightning-fast, zero-mistake AI Agent Operating System

[![CI Status](https://github.com/forge-framework/forge/workflows/CI/badge.svg)](https://github.com/forge-framework/forge/actions)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.5.4-blue.svg)](https://www.typescriptlang.org/)
[![Node](https://img.shields.io/badge/Node-20.18.0-green.svg)](https://nodejs.org/)
[![License](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

## 📋 Table of Contents

- [Overview](#overview)
- [Architecture](#architecture)
- [Quick Start](#quick-start)
- [Development](#development)
- [Testing](#testing)
- [Deployment](#deployment)
- [Documentation](#documentation)
- [Contributing](#contributing)

## 🎯 Overview

FORGE is a revolutionary AI agent framework that combines:

- **T-Code System**: Token-aware code indexing with semantic understanding
- **US-A Contracts**: Unambiguous single-agent contracts for deterministic execution
- **Agent Framework**: Autonomous agents for orchestration, development, testing, and auditing
- **B-Mad Integration**: Break-down, Map, Assemble, Deliver task decomposition
- **Zero-Mistake Architecture**: Every operation validated before execution

### Key Features

- ⚡ **Lightning Fast**: Sub-second task execution with parallel processing
- 🔒 **Zero Mistakes**: Binary pass/fail validation on every operation
- 🤖 **Autonomous Agents**: Self-organizing, self-healing agent swarms
- 📊 **Full Observability**: OpenTelemetry-powered metrics and tracing
- 🧪 **Test-First**: 95%+ coverage enforced at CI gates
- 🔐 **Security-First**: Automated vulnerability scanning and compliance

## 🏗️ Architecture

```
forge-framework/
├── apps/                 # Deployable applications
│   ├── api/             # REST API server
│   ├── cli/             # Command-line interface
│   └── worker/          # Background job processor
├── libs/                 # Shared libraries
│   ├── tcode-core/      # T-Code indexing system
│   ├── usa-contracts/   # Contract engine
│   ├── agent-*          # Agent implementations
│   ├── bmad-*          # B-Mad components
│   └── observability/   # Monitoring & telemetry
├── docker/              # Container configurations
├── docs/                # Documentation
│   ├── adr/            # Architecture Decision Records
│   ├── api/            # API documentation
│   └── runbooks/       # Operational guides
└── scripts/             # Build and deployment scripts
```

## 🚀 Quick Start

### Prerequisites

- **Node.js** 20.18.0+ (use [nvm](https://github.com/nvm-sh/nvm))
- **Docker** & Docker Compose
- **Git** 2.40+
- **pnpm** 8.0+ (via corepack)

### Installation

```bash
# Clone the repository
git clone https://github.com/your-org/forge-framework.git
cd forge-framework

# Install Node.js version
nvm install
nvm use

# Enable corepack for pnpm
corepack enable

# Install dependencies
pnpm install

# Run setup script
pnpm run setup

# Start development environment
docker-compose up -d
```

### Verify Installation

```bash
# Run tests
pnpm test

# Check types
pnpm run typecheck

# Run linter
pnpm run lint

# Start development server
pnpm run dev
```

## 🔧 Development

### Available Scripts

```bash
# Development
pnpm run dev              # Start development server
pnpm run build            # Build all packages
pnpm run clean            # Clean build artifacts

# Testing
pnpm test                 # Run unit tests
pnpm test:e2e            # Run end-to-end tests
pnpm test:integration    # Run integration tests
pnpm test:coverage       # Generate coverage report

# Code Quality
pnpm run lint            # Run ESLint
pnpm run lint:fix        # Auto-fix linting issues
pnpm run format          # Format with Prettier
pnpm run typecheck       # TypeScript type checking

# Docker
pnpm run docker:up       # Start all services
pnpm run docker:down     # Stop all services
pnpm run docker:logs     # View service logs
pnpm run docker:build    # Rebuild containers
```

### Project Structure

Each library follows this structure:

```
libs/[library-name]/
├── src/
│   ├── index.ts         # Public API exports
│   ├── types/           # TypeScript interfaces
│   ├── utils/           # Utility functions
│   └── [feature]/       # Feature modules
├── tests/
│   ├── unit/            # Unit tests
│   └── integration/     # Integration tests
├── package.json
├── tsconfig.json
└── README.md
```

### Environment Variables

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

Required variables:

```env
NODE_ENV=development
PORT=3000
DATABASE_URL=postgresql://user:pass@localhost:5432/forge
REDIS_URL=redis://localhost:6379
OPENAI_API_KEY=sk-...
ANTHROPIC_API_KEY=sk-ant-...
```

## 🧪 Testing

### Test Strategy

- **Unit Tests**: Jest for isolated component testing
- **Integration Tests**: Testing service interactions
- **E2E Tests**: Playwright for full user workflows
- **Performance Tests**: k6 for load testing
- **Security Tests**: OWASP ZAP automated scanning

### Running Tests

```bash
# All tests
pnpm test

# Specific library
pnpm test tcode-core

# Watch mode
pnpm test:watch

# Coverage report
pnpm test:coverage

# E2E tests
pnpm test:e2e
```

### Coverage Requirements

- Minimum 95% code coverage
- 100% coverage for critical paths
- Enforced via CI gates

## 📦 Deployment

### Local Development

```bash
docker-compose up
```

Access services:
- API: http://localhost:3000
- Grafana: http://localhost:3001
- Jaeger: http://localhost:16686
- Prometheus: http://localhost:9090

### Production Deployment

```bash
# Build production images
pnpm run build:prod

# Deploy to Kubernetes
kubectl apply -f k8s/

# Run database migrations
pnpm run migrate:prod
```

## 📚 Documentation

- [Architecture Decision Records](docs/adr/)
- [API Documentation](docs/api/)
- [Agent Development Guide](docs/guides/agents.md)
- [T-Code Specification](docs/specs/tcode.md)
- [US-A Contract Format](docs/specs/usa-contracts.md)

## 🤝 Contributing

Please read [CONTRIBUTING.md](CONTRIBUTING.md) for details on our code of conduct and development process.

### Development Workflow

1. Create feature branch from `main`
2. Write tests first (TDD)
3. Implement feature
4. Ensure all tests pass
5. Update documentation
6. Submit PR with US-A contract

### Commit Convention

We use [Conventional Commits](https://www.conventionalcommits.org/):

```
feat(tcode): add semantic search capability
fix(agent): resolve memory leak in orchestrator
docs(api): update authentication examples
test(usa): add contract validation edge cases
```

## 📈 Phase Progress

| Phase | Status | Description |
|-------|--------|-------------|
| 0 | ✅ Complete | Foundation & Environment Setup |
| 1 | ✅ Complete | T-Code System Implementation |
| 2 | ✅ Complete | US-A Contract Engine |
| 3 | ✅ Complete | Agent Framework |
| 4 | ✅ Complete | B-Mad Integration |
| 5 | ⏳ In Progress | System Integration |
| 6 | ❌ Not Started | Testing Suite |
| 7 | ❌ Not Started | Observability |
| 8 | ❌ Not Started | Machine Learning |
| 9 | ❌ Not Started | Production Readiness |
| 10 | ❌ Not Started | Launch & Iteration |

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- OpenAI & Anthropic for LLM capabilities
- The open-source community for foundational libraries
- Contributors and early adopters

## 🔗 Links

- [Homepage](https://forge-framework.dev)
- [Documentation](https://docs.forge-framework.dev)
- [API Reference](https://api.forge-framework.dev)
- [Community Discord](https://discord.gg/forge)
- [GitHub](https://github.com/forge-framework/forge)

---

Built with ❤️ by the FORGE Team