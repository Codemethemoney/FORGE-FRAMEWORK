# Phase 7 Reconnaissance Report
Generated: Fri Nov 14 04:59:45 CST 2025

## Agent Infrastructure Analysis

### Agent Libraries Found
```
libs/agent-audit
libs/agent-communication
libs/agent-core
libs/agent-documentation
libs/agent-memory
libs/agent-orchestrator
libs/agent-provenance
libs/agent-tasks
libs/agent-test
```

### Lines of Code per Agent
```
agent-audit:     7191 lines
agent-communication:     7073 lines
agent-core:    17794 lines
agent-documentation:     3015 lines
agent-memory:     6274 lines
agent-orchestrator:    20215 lines
agent-provenance:     9803 lines
agent-tasks:    11510 lines
agent-test:    17656 lines
```

### Agent Dependencies
#### agent-core
```json
  "dependencies": {
    "@anthropic-ai/sdk": "^0.65.0",
    "@forge/ai-integration": "workspace:*",
    "events": "^3.3.0",
    "uuid": "^9.0.1"
  },
  "devDependencies": {
    "@types/node": "^20.0.0",
    "@types/uuid": "^9.0.0",
    "@vitest/coverage-v8": "^1.0.0",
    "@vitest/ui": "^1.0.0",
    "eslint": "^8.0.0",
    "prettier": "^3.0.0",
    "rimraf": "^5.0.0",
    "tsup": "^8.0.0",
    "typescript": "^5.0.0",
    "vitest": "^1.0.0"
  },
  "peerDependencies": {
    "typescript": ">=4.5.0"
  },
```

#### agent-test
```json
  "dependencies": {
    "@forge/agent-core": "workspace:*",
    "@forge/agent-tasks": "workspace:*",
    "@forge/tcode-core": "workspace:*",
    "@forge/usa-contracts": "workspace:*",
    "@babel/parser": "^7.24.0",
    "@babel/traverse": "^7.24.0",
    "@babel/types": "^7.24.0",
    "@babel/generator": "^7.24.0",
    "ts-morph": "^22.0.0",
    "istanbul-lib-coverage": "^3.2.2",
    "istanbul-lib-source-maps": "^4.0.1",
    "istanbul-lib-report": "^3.0.1",
    "istanbul-reports": "^3.1.7",
    "handlebars": "^4.7.8"
  },
  "devDependencies": {
    "@types/node": "^20.11.0",
    "@types/babel__traverse": "^7.20.5",
    "@types/babel__generator": "^7.6.8",
    "@vitest/coverage-v8": "^1.2.0",
```

#### agent-audit
```json
  "dependencies": {
    "@forge/agent-core": "workspace:*",
    "@forge/agent-tasks": "workspace:*",
    "@forge/tcode-core": "workspace:*",
    "@forge/usa-contracts": "workspace:*",
    "@typescript-eslint/parser": "^7.0.0",
    "@typescript-eslint/typescript-estree": "^7.0.0",
    "eslint": "^8.57.0",
    "eslint-plugin-security": "^2.1.0",
    "eslint-plugin-sonarjs": "^0.24.0",
    "typescript": "^5.4.0",
    "semver": "^7.6.0",
    "glob": "^10.3.10",
    "lodash": "^4.17.21",
    "ajv": "^8.12.0",
    "js-yaml": "^4.1.0",
    "marked": "^12.0.0",
    "node-html-parser": "^6.1.12"
  },
  "devDependencies": {
    "@types/eslint": "^8.56.0",
```

#### agent-memory
```json
  "dependencies": {
    "@forge/agent-core": "workspace:*",
    "@forge/tcode-core": "workspace:*",
    "@opentelemetry/api": "^1.9.0",
    "lru-cache": "^10.2.0",
    "msgpackr": "^1.10.1",
    "p-limit": "^5.0.0",
    "zod": "^3.23.0"
  },
  "devDependencies": {
    "@types/node": "^20.14.0",
    "@vitest/ui": "^1.6.0",
    "benchmark": "^2.1.4",
    "eslint": "^8.57.0",
    "tsup": "^8.1.0",
    "typedoc": "^0.26.0",
    "typescript": "^5.5.0",
    "vitest": "^1.6.0"
  },
  "peerDependencies": {
    "ioredis": "^5.3.0",
```

#### agent-provenance
```json
  "dependencies": {
    "@forge/agent-core": "workspace:*",
    "@forge/tcode-core": "workspace:*",
    "date-fns": "^2.30.0",
    "events": "^3.3.0",
    "merkletreejs": "^0.3.11",
    "uuid": "^9.0.1"
  },
  "devDependencies": {
    "@octokit/rest": "^20.0.2",
    "@types/jest": "^29.5.8",
    "@types/node": "^20.9.0",
    "@types/uuid": "^9.0.7",
    "@typescript-eslint/eslint-plugin": "^6.11.0",
    "@typescript-eslint/parser": "^6.11.0",
    "eslint": "^8.53.0",
    "eslint-config-prettier": "^9.0.0",
    "eslint-plugin-prettier": "^5.0.1",
    "jest": "^29.7.0",
    "prettier": "^3.1.0",
    "rimraf": "^5.0.5",
```

