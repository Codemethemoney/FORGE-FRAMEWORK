import { DocumentationResult } from '../types';
import * as fs from 'fs-extra';
import * as path from 'path';
import { bundleMDX } from 'mdx-bundler';
import * as shiki from 'shiki';

export interface InteractiveDocOptions {
  sourceFiles: string[];
  outputDir: string;
  enablePlayground: boolean;
  includeTests: boolean;
}

export class InteractiveDocBuilder {
  private highlighter: shiki.Highlighter | null;

  constructor() {
    this.highlighter = null;
  }

  async initialize(): Promise<void> {
    this.highlighter = await shiki.getHighlighter({
      theme: 'github-dark',
      langs: ['typescript', 'javascript', 'tsx', 'jsx', 'json', 'bash', 'yaml']
    });
  }

  async build(options: InteractiveDocOptions): Promise<DocumentationResult> {
    const filesGenerated: string[] = [];
    const errors: string[] = [];

    try {
      await fs.ensureDir(options.outputDir);

      // Process each source file
      for (const sourceFile of options.sourceFiles) {
        if (!await fs.pathExists(sourceFile)) {
          errors.push(`Source file not found: ${sourceFile}`);
          continue;
        }

        const result = await this.processFile(sourceFile, options);
        filesGenerated.push(...result.filesGenerated);
      }

      // Generate playground if enabled
      if (options.enablePlayground) {
        const playgroundFiles = await this.generatePlayground(options.outputDir);
        filesGenerated.push(...playgroundFiles);
      }

      // Generate test runner if enabled
      if (options.includeTests) {
        const testFiles = await this.generateTestRunner(options.outputDir);
        filesGenerated.push(...testFiles);
      }

      // Generate index
      const indexFile = await this.generateIndex(options.outputDir, filesGenerated);
      filesGenerated.push(indexFile);

      return {
        success: true,
        outputPath: options.outputDir,
        filesGenerated,
        metadata: {
          title: 'Interactive Documentation',
          description: 'Interactive code documentation with live examples',
          category: 'interactive',
          tags: ['interactive', 'playground', 'examples'],
          difficulty: 'intermediate',
          estimatedTime: '15 minutes',
          prerequisites: ['JavaScript', 'TypeScript'],
          learningObjectives: ['Understanding through interaction', 'Hands-on learning']
        },
        errors
      };
    } catch (error) {
      errors.push((error as Error).message);
      return {
        success: false,
        outputPath: options.outputDir,
        filesGenerated,
        metadata: {
          title: 'Interactive Documentation',
          description: 'Failed to generate',
          category: 'interactive',
          tags: [],
          difficulty: 'intermediate',
          estimatedTime: '0 minutes',
          prerequisites: [],
          learningObjectives: []
        },
        errors
      };
    }
  }

  private async processFile(
    sourceFile: string,
    options: InteractiveDocOptions
  ): Promise<{ filesGenerated: string[] }> {
    const filesGenerated: string[] = [];
    const fileName = path.basename(sourceFile, path.extname(sourceFile));
    const outputFile = path.join(options.outputDir, `${fileName}.mdx`);

    // Read source file
    const content = await fs.readFile(sourceFile, 'utf-8');

    // Extract code examples
    const examples = this.extractExamples(content);

    // Generate MDX content
    const mdxContent = await this.generateMDXContent(fileName, content, examples, options);

    // Bundle MDX
    const bundled = await this.bundleMDX(mdxContent, options.outputDir);

    // Write bundled output
    await fs.writeFile(outputFile, bundled.code);
    filesGenerated.push(outputFile);

    // Write example files
    for (let i = 0; i < examples.length; i++) {
      const exampleFile = path.join(options.outputDir, 'examples', `${fileName}-example-${i + 1}.tsx`);
      await fs.ensureDir(path.dirname(exampleFile));
      await fs.writeFile(exampleFile, examples[i].code);
      filesGenerated.push(exampleFile);
    }

    return { filesGenerated };
  }

  private extractExamples(content: string): Array<{ code: string; description: string }> {
    const examples: Array<{ code: string; description: string }> = [];
    
    // Extract code blocks with @example annotation
    const exampleRegex = /\/\*\*[\s\S]*?@example([\s\S]*?)\*\//g;
    let match;

    while ((match = exampleRegex.exec(content)) !== null) {
      const exampleContent = match[1].trim();
      const codeMatch = exampleContent.match(/```[\w]*\n([\s\S]*?)```/);
      
      if (codeMatch) {
        examples.push({
          code: codeMatch[1].trim(),
          description: exampleContent.split('```')[0].trim()
        });
      }
    }

    // Also extract standalone code blocks
    const codeBlockRegex = /```(typescript|javascript|tsx|jsx)\n([\s\S]*?)```/g;
    while ((match = codeBlockRegex.exec(content)) !== null) {
      const code = match[2].trim();
      if (code.includes('function') || code.includes('class') || code.includes('const')) {
        examples.push({
          code,
          description: 'Code example'
        });
      }
    }

    return examples;
  }

  private async generateMDXContent(
    fileName: string,
    sourceContent: string,
    examples: Array<{ code: string; description: string }>,
    options: InteractiveDocOptions
  ): Promise<string> {
    let mdx = `---
title: ${fileName}
interactive: true
---

import { Playground } from '@/components/Playground';
import { CodeBlock } from '@/components/CodeBlock';
import { TestRunner } from '@/components/TestRunner';

# ${fileName}

## Overview

This is an interactive documentation for \`${fileName}\`. 
You can edit and run the code examples directly in your browser.

`;

    // Add syntax-highlighted source code
    if (this.highlighter) {
      const highlighted = this.highlighter.codeToHtml(sourceContent, { lang: 'typescript' });
      mdx += `## Source Code

<CodeBlock>
${highlighted}
</CodeBlock>

`;
    }

    // Add interactive examples
    if (examples.length > 0 && options.enablePlayground) {
      mdx += '## Interactive Examples\n\n';
      
      for (let i = 0; i < examples.length; i++) {
        const example = examples[i];
        mdx += `### Example ${i + 1}: ${example.description}

<Playground
  code={\`${example.code.replace(/`/g, '\\`')}\`}
  language="typescript"
  editable={true}
  runnable={true}
/>

`;
      }
    }

    // Add test runner
    if (options.includeTests) {
      mdx += `## Run Tests

<TestRunner 
  testFile="${fileName}.test.ts"
  showCoverage={true}
/>

`;
    }

    // Add API documentation section
    mdx += `## API Reference

### Functions

${this.generateAPISection(sourceContent, 'function')}

### Classes

${this.generateAPISection(sourceContent, 'class')}

### Types

${this.generateAPISection(sourceContent, 'type')}

`;

    return mdx;
  }

  private generateAPISection(content: string, type: string): string {
    const regex = type === 'function' 
      ? /export\s+(async\s+)?function\s+(\w+)/g
      : type === 'class'
      ? /export\s+class\s+(\w+)/g
      : /export\s+type\s+(\w+)/g;

    const matches: string[] = [];
    let match;

    while ((match = regex.exec(content)) !== null) {
      const name = type === 'function' ? match[2] : match[1];
      matches.push(`- \`${name}\``);
    }

    return matches.length > 0 ? matches.join('\n') : 'No exports found.';
  }

  private async bundleMDX(mdxSource: string, outputDir: string): Promise<{ code: string }> {
    try {
      const result = await bundleMDX({
        source: mdxSource,
        cwd: outputDir,
        mdxOptions(options) {
          options.remarkPlugins = [...(options.remarkPlugins ?? [])];
          options.rehypePlugins = [...(options.rehypePlugins ?? [])];
          return options;
        }
      });

      return result;
    } catch (error) {
      // Fallback if bundling fails
      return { 
        code: `// MDX bundling failed\n// Original content:\n/*\n${mdxSource}\n*/\nexport default function Component() { return null; }` 
      };
    }
  }

  private async generatePlayground(outputDir: string): Promise<string[]> {
    const filesGenerated: string[] = [];
    const playgroundDir = path.join(outputDir, 'playground');
    await fs.ensureDir(playgroundDir);

    // Generate playground HTML
    const htmlFile = path.join(playgroundDir, 'index.html');
    await fs.writeFile(htmlFile, this.getPlaygroundHTML());
    filesGenerated.push(htmlFile);

    // Generate playground JavaScript
    const jsFile = path.join(playgroundDir, 'playground.js');
    await fs.writeFile(jsFile, this.getPlaygroundJS());
    filesGenerated.push(jsFile);

    // Generate playground CSS
    const cssFile = path.join(playgroundDir, 'playground.css');
    await fs.writeFile(cssFile, this.getPlaygroundCSS());
    filesGenerated.push(cssFile);

    return filesGenerated;
  }

  private getPlaygroundHTML(): string {
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>FORGE Framework Playground</title>
  <link rel="stylesheet" href="playground.css">
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/codemirror/5.65.2/codemirror.min.css">
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/codemirror/5.65.2/theme/monokai.min.css">
</head>
<body>
  <div class="playground-container">
    <header>
      <h1>FORGE Framework Interactive Playground</h1>
      <div class="controls">
        <button id="run-btn">▶ Run</button>
        <button id="clear-btn">Clear</button>
        <button id="share-btn">Share</button>
      </div>
    </header>
    
    <div class="editor-container">
      <div class="editor-panel">
        <h3>Code Editor</h3>
        <textarea id="code-editor"></textarea>
      </div>
      
      <div class="output-panel">
        <h3>Output</h3>
        <div id="output"></div>
      </div>
    </div>
    
    <div class="examples">
      <h3>Examples</h3>
      <select id="example-selector">
        <option value="">Select an example...</option>
        <option value="basic">Basic Example</option>
        <option value="async">Async Operations</option>
        <option value="agent">Agent Example</option>
      </select>
    </div>
  </div>
  
  <script src="https://cdnjs.cloudflare.com/ajax/libs/codemirror/5.65.2/codemirror.min.js"></script>
  <script src="https://cdnjs.cloudflare.com/ajax/libs/codemirror/5.65.2/mode/javascript/javascript.min.js"></script>
  <script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
  <script src="playground.js"></script>
</body>
</html>`;
  }

  private getPlaygroundJS(): string {
    return `// FORGE Framework Playground JavaScript
const editor = CodeMirror.fromTextArea(document.getElementById('code-editor'), {
  mode: 'javascript',
  theme: 'monokai',
  lineNumbers: true,
  indentUnit: 2,
  tabSize: 2,
  lineWrapping: true,
  autoCloseBrackets: true,
  matchBrackets: true
});

const examples = {
  basic: \`// Basic FORGE Example
const forge = {
  execute: async (task) => {
    console.log('Executing task:', task);
    return { success: true, result: task.toUpperCase() };
  }
};

async function main() {
  const result = await forge.execute('hello world');
  console.log('Result:', result);
}

main().catch(console.error);\`,
  
  async: \`// Async Operations Example
async function processItems(items) {
  const results = await Promise.all(
    items.map(async (item, index) => {
      await new Promise(resolve => setTimeout(resolve, 100));
      return { index, processed: item * 2 };
    })
  );
  return results;
}

processItems([1, 2, 3, 4, 5])
  .then(results => console.log('Processed:', results))
  .catch(console.error);\`,
  
  agent: \`// Agent Example
class Agent {
  constructor(name) {
    this.name = name;
  }
  
  async plan(task) {
    console.log(\`\${this.name} planning: \${task}\`);
    return ['step1', 'step2', 'step3'];
  }
  
  async execute(steps) {
    for (const step of steps) {
      console.log(\`Executing \${step}\`);
      await new Promise(r => setTimeout(r, 500));
    }
    return 'Task completed!';
  }
}

async function runAgent() {
  const agent = new Agent('OrchestratorAgent');
  const steps = await agent.plan('Build feature X');
  const result = await agent.execute(steps);
  console.log('Final result:', result);
}

runAgent();\`
};

// Run button handler
document.getElementById('run-btn').addEventListener('click', async () => {
  const code = editor.getValue();
  const output = document.getElementById('output');
  output.innerHTML = '';
  
  // Capture console output
  const originalLog = console.log;
  const originalError = console.error;
  
  console.log = (...args) => {
    const message = args.map(arg => 
      typeof arg === 'object' ? JSON.stringify(arg, null, 2) : String(arg)
    ).join(' ');
    output.innerHTML += '<div class="log">' + escapeHtml(message) + '</div>';
  };
  
  console.error = (...args) => {
    const message = args.map(arg => 
      typeof arg === 'object' ? JSON.stringify(arg, null, 2) : String(arg)
    ).join(' ');
    output.innerHTML += '<div class="error">' + escapeHtml(message) + '</div>';
  };
  
  try {
    // Transform and execute code
    const transformed = Babel.transform(code, {
      presets: ['env'],
      plugins: []
    }).code;
    
    await eval(\`(async () => { \${transformed} })()\`);
  } catch (error) {
    console.error('Error:', error.message);
  } finally {
    // Restore console
    console.log = originalLog;
    console.error = originalError;
  }
});

// Clear button handler
document.getElementById('clear-btn').addEventListener('click', () => {
  editor.setValue('');
  document.getElementById('output').innerHTML = '';
});

// Share button handler
document.getElementById('share-btn').addEventListener('click', () => {
  const code = editor.getValue();
  const encoded = btoa(encodeURIComponent(code));
  const url = window.location.origin + window.location.pathname + '?code=' + encoded;
  navigator.clipboard.writeText(url);
  alert('Shareable link copied to clipboard!');
});

// Example selector
document.getElementById('example-selector').addEventListener('change', (e) => {
  const example = examples[e.target.value];
  if (example) {
    editor.setValue(example);
  }
});

// Load shared code from URL
const urlParams = new URLSearchParams(window.location.search);
const sharedCode = urlParams.get('code');
if (sharedCode) {
  try {
    const decoded = decodeURIComponent(atob(sharedCode));
    editor.setValue(decoded);
  } catch (e) {
    console.error('Invalid shared code');
  }
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}`;
  }

  private getPlaygroundCSS(): string {
    return `/* FORGE Framework Playground Styles */
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  font-family: 'SF Mono', Monaco, 'Cascadia Code', monospace;
  background: #1e1e1e;
  color: #d4d4d4;
  height: 100vh;
  overflow: hidden;
}

.playground-container {
  display: flex;
  flex-direction: column;
  height: 100vh;
}

header {
  background: #2d2d2d;
  padding: 1rem;
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-bottom: 2px solid #007acc;
}

h1 {
  font-size: 1.5rem;
  color: #007acc;
}

.controls {
  display: flex;
  gap: 1rem;
}

button {
  background: #007acc;
  color: white;
  border: none;
  padding: 0.5rem 1rem;
  border-radius: 4px;
  cursor: pointer;
  font-size: 14px;
  transition: background 0.2s;
}

button:hover {
  background: #005a9e;
}

.editor-container {
  display: flex;
  flex: 1;
  overflow: hidden;
}

.editor-panel,
.output-panel {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.editor-panel h3,
.output-panel h3 {
  background: #2d2d2d;
  padding: 0.5rem 1rem;
  border-bottom: 1px solid #444;
}

#code-editor {
  display: none;
}

.CodeMirror {
  flex: 1;
  height: 100%;
  font-size: 14px;
}

#output {
  flex: 1;
  padding: 1rem;
  overflow-y: auto;
  background: #1e1e1e;
  font-family: monospace;
}

#output .log {
  color: #d4d4d4;
  margin-bottom: 0.5rem;
  white-space: pre-wrap;
}

#output .error {
  color: #f48771;
  margin-bottom: 0.5rem;
  white-space: pre-wrap;
}

.examples {
  background: #2d2d2d;
  padding: 1rem;
  border-top: 1px solid #444;
}

.examples select {
  width: 100%;
  padding: 0.5rem;
  background: #1e1e1e;
  color: #d4d4d4;
  border: 1px solid #444;
  border-radius: 4px;
}

@media (max-width: 768px) {
  .editor-container {
    flex-direction: column;
  }
}`;
  }

  private async generateTestRunner(outputDir: string): Promise<string[]> {
    const filesGenerated: string[] = [];
    const testDir = path.join(outputDir, 'tests');
    await fs.ensureDir(testDir);

    // Generate test runner HTML
    const htmlFile = path.join(testDir, 'runner.html');
    await fs.writeFile(htmlFile, this.getTestRunnerHTML());
    filesGenerated.push(htmlFile);

    // Generate test runner JavaScript
    const jsFile = path.join(testDir, 'runner.js');
    await fs.writeFile(jsFile, this.getTestRunnerJS());
    filesGenerated.push(jsFile);

    return filesGenerated;
  }

  private getTestRunnerHTML(): string {
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>FORGE Test Runner</title>
  <style>
    body { font-family: system-ui; margin: 20px; background: #1e1e1e; color: #d4d4d4; }
    .test-result { margin: 10px 0; padding: 10px; border-radius: 4px; }
    .pass { background: #0e4429; border-left: 4px solid #4ade80; }
    .fail { background: #4c0519; border-left: 4px solid #f87171; }
    .pending { background: #422006; border-left: 4px solid #fbbf24; }
    .stats { margin: 20px 0; padding: 15px; background: #2d2d2d; border-radius: 4px; }
    button { background: #007acc; color: white; border: none; padding: 10px 20px; 
             border-radius: 4px; cursor: pointer; }
  </style>
</head>
<body>
  <h1>FORGE Framework Test Runner</h1>
  <div class="controls">
    <button onclick="runTests()">Run All Tests</button>
    <button onclick="clearResults()">Clear Results</button>
  </div>
  <div id="stats" class="stats"></div>
  <div id="results"></div>
  <script src="runner.js"></script>
</body>
</html>`;
  }

  private getTestRunnerJS(): string {
    return `// FORGE Framework Test Runner
const tests = [];
let currentSuite = '';

function describe(name, fn) {
  currentSuite = name;
  fn();
}

function it(name, fn) {
  tests.push({ suite: currentSuite, name, fn });
}

function expect(actual) {
  return {
    toBe(expected) {
      if (actual !== expected) {
        throw new Error(\`Expected \${expected} but got \${actual}\`);
      }
    },
    toEqual(expected) {
      if (JSON.stringify(actual) !== JSON.stringify(expected)) {
        throw new Error(\`Expected \${JSON.stringify(expected)} but got \${JSON.stringify(actual)}\`);
      }
    },
    toThrow() {
      try {
        actual();
        throw new Error('Expected function to throw');
      } catch (e) {
        // Expected
      }
    }
  };
}

async function runTests() {
  const results = document.getElementById('results');
  const stats = document.getElementById('stats');
  results.innerHTML = '';
  
  let passed = 0;
  let failed = 0;
  
  for (const test of tests) {
    const div = document.createElement('div');
    div.className = 'test-result';
    
    try {
      await test.fn();
      div.className += ' pass';
      div.textContent = '✓ ' + test.suite + ' > ' + test.name;
      passed++;
    } catch (error) {
      div.className += ' fail';
      div.innerHTML = '✗ ' + test.suite + ' > ' + test.name + 
                      '<br><small>' + error.message + '</small>';
      failed++;
    }
    
    results.appendChild(div);
  }
  
  stats.innerHTML = \`
    <strong>Test Results:</strong><br>
    Total: \${tests.length}<br>
    Passed: \${passed}<br>
    Failed: \${failed}<br>
    Success Rate: \${((passed / tests.length) * 100).toFixed(1)}%
  \`;
}

function clearResults() {
  document.getElementById('results').innerHTML = '';
  document.getElementById('stats').innerHTML = '';
}

// Example tests
describe('Example Tests', () => {
  it('should pass basic assertion', () => {
    expect(1 + 1).toBe(2);
  });
  
  it('should pass object comparison', () => {
    expect({ a: 1, b: 2 }).toEqual({ a: 1, b: 2 });
  });
  
  it('should handle async operations', async () => {
    const result = await new Promise(resolve => 
      setTimeout(() => resolve('done'), 10)
    );
    expect(result).toBe('done');
  });
});`;
  }

  private async generateIndex(outputDir: string, files: string[]): Promise<string> {
    const indexFile = path.join(outputDir, 'index.html');
    
    const content = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>FORGE Interactive Documentation</title>
  <style>
    body { 
      font-family: system-ui; 
      max-width: 1200px; 
      margin: 0 auto; 
      padding: 20px;
      background: #1e1e1e;
      color: #d4d4d4;
    }
    h1 { color: #007acc; }
    .file-list { 
      list-style: none; 
      padding: 0; 
    }
    .file-list li { 
      padding: 10px; 
      margin: 5px 0; 
      background: #2d2d2d; 
      border-radius: 4px;
      border-left: 3px solid #007acc;
    }
    .file-list a { 
      color: #4ec9b0; 
      text-decoration: none; 
    }
    .file-list a:hover { 
      text-decoration: underline; 
    }
    .tools {
      margin: 20px 0;
      padding: 20px;
      background: #2d2d2d;
      border-radius: 4px;
    }
    .tools a {
      display: inline-block;
      margin: 5px;
      padding: 10px 20px;
      background: #007acc;
      color: white;
      text-decoration: none;
      border-radius: 4px;
    }
  </style>
</head>
<body>
  <h1>FORGE Interactive Documentation</h1>
  
  <div class="tools">
    <h2>Interactive Tools</h2>
    <a href="playground/index.html">Code Playground</a>
    <a href="tests/runner.html">Test Runner</a>
  </div>
  
  <h2>Documentation Files</h2>
  <ul class="file-list">
${files
  .filter(f => f.endsWith('.mdx') || f.endsWith('.md'))
  .map(f => {
    const relativePath = path.relative(outputDir, f);
    return `    <li><a href="${relativePath}">${relativePath}</a></li>`;
  })
  .join('\n')}
  </ul>
</body>
</html>`;

    await fs.writeFile(indexFile, content);
    return indexFile;
  }
}
