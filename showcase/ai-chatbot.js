#!/usr/bin/env node

/**
 * FORGE Showcase: AI Chatbot Interface (ChatGPT Clone)
 * Advanced AI chat interface with multiple models and features
 *
 * Build time target: <30 seconds
 * Features: Multi-model chat, document analysis, code generation
 */

const { spawn } = require('child_process');
const chalk = require('chalk');

console.log(chalk.cyan('\n🤖 FORGE Showcase: AI Chatbot Interface (ChatGPT Clone)\n'));

const buildDescription = `
Build an advanced AI chatbot interface like ChatGPT with:

- Multi-model support (GPT-4, Claude, Gemini, local models)
- Real-time streaming responses with typing indicators
- Conversation history with search and organization
- Document upload and analysis (PDF, Word, images)
- Code generation with syntax highlighting and execution
- Image generation and editing capabilities
- Voice input and text-to-speech output
- Custom instructions and system prompts
- Conversation sharing and collaboration
- Plugin system for external tools and APIs
- Advanced prompt templates and shortcuts
- Conversation export (PDF, markdown, JSON)
- Dark/light theme with customizable UI
- Mobile-responsive design with PWA support
- Usage analytics and token counting
- Team workspaces and shared conversations
- Custom model fine-tuning interface
- Real-time collaboration on conversations
- Integration with popular productivity tools
- Advanced search across conversation history
- Conversation branching and versioning
`;

function runShowcase() {
  console.log(chalk.blue('Starting AI chatbot interface build...'));

  const startTime = Date.now();

  const forgeProcess = spawn('node', [
    '../packages/cli/dist/index.js',
    'create',
    buildDescription.trim(),
    '--framework', 'react',
    '--database', 'postgresql',
    '--no-deploy'
  ], {
    cwd: __dirname,
    stdio: 'pipe'
  });

  let output = '';

  forgeProcess.stdout.on('data', (data) => {
    const text = data.toString();
    output += text;
    process.stdout.write(text);
  });

  forgeProcess.stderr.on('data', (data) => {
    process.stderr.write(data);
  });

  forgeProcess.on('close', (code) => {
    const totalTime = ((Date.now() - startTime) / 1000).toFixed(1);

    if (code === 0) {
      console.log(chalk.green(`\n✅ AI Chatbot Interface built in ${totalTime}s`));
      console.log(chalk.cyan('📊 Generated Features:'));
      console.log('  • Multi-model AI chat support');
      console.log('  • Real-time streaming responses');
      console.log('  • Document analysis and Q&A');
      console.log('  • Code generation and execution');
      console.log('  • Image generation and editing');
      console.log('  • Voice input and TTS output');
      console.log('  • Plugin system for extensions');
      console.log('  • Conversation management');
      console.log('  • Team collaboration features');
      console.log('  • Advanced prompt engineering tools');
    } else {
      console.log(chalk.red(`\n❌ Build failed with code ${code}`));
    }
  });
}

if (require.main === module) {
  runShowcase();
}

module.exports = { runShowcase };