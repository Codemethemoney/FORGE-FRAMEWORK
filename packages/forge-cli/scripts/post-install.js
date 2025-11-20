#!/usr/bin/env node

/**
 * Post-install script for FORGE CLI
 * Shows welcome message and setup instructions
 */

const chalk = require('chalk');
const boxen = require('boxen');
const figlet = require('figlet');

function showWelcomeMessage() {
  console.log('\n');
  console.log(chalk.cyan(figlet.textSync('FORGE', { horizontalLayout: 'full' })));

  const welcomeMessage = `
${chalk.green('🎉 Welcome to FORGE Framework!')}

${chalk.white('FORGE is now installed and ready to use.')}

${chalk.yellow('Quick Start:')}
  ${chalk.cyan('forge create "Build me a todo app"')} - Create a new project
  ${chalk.cyan('forge build "Add user authentication"')} - Extend existing project
  ${chalk.cyan('forge deploy')} - Deploy to production
  ${chalk.cyan('forge --help')} - Show all commands

${chalk.yellow('Examples:')}
  ${chalk.cyan('forge create "E-commerce platform with payments"')}
  ${chalk.cyan('forge create "Social media app like Twitter"')}
  ${chalk.cyan('forge create "Project management tool like Jira"')}

${chalk.yellow('Resources:')}
  📖 Documentation: ${chalk.blue('https://forge.dev/docs')}
  💬 Discord Community: ${chalk.blue('https://discord.gg/forge')}
  🐛 Report Issues: ${chalk.blue('https://github.com/forge-framework/forge-cli/issues')}

${chalk.green('Ready to build the future? Start with:')} ${chalk.cyan('forge create')}
  `;

  console.log(boxen(welcomeMessage, {
    padding: 1,
    borderColor: 'cyan',
    borderStyle: 'round'
  }));
  console.log('\n');
}

// Check if we should show the welcome message
const args = process.argv.slice(2);
if (!args.includes('--silent')) {
  showWelcomeMessage();
}