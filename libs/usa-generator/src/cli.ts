#!/usr/bin/env node

/**
 * CLI for generating US-A contracts from natural language
 */

import { program } from 'commander';
import { ContractGenerator } from '@forge/usa-generator';
import { ContractValidator } from '@forge/usa-contracts';
import * as fs from 'fs';
import * as path from 'path';
import * as yaml from 'js-yaml';
import chalk from 'chalk';
import ora from 'ora';
import prompts from 'prompts';

// CLI version
const version = '0.1.0';

// Configure program
program
  .name('usa-generate')
  .description('Generate US-A contracts from natural language')
  .version(version);

// Generate command
program
  .command('generate')
  .alias('gen')
  .description('Generate a contract from natural language')
  .option('-t, --text <text>', 'Natural language text')
  .option('-f, --file <file>', 'Read text from file')
  .option('-o, --output <file>', 'Output file (default: stdout)')
  .option('--format <format>', 'Output format: json or yaml (default: yaml)', 'yaml')
  .option('--author <name>', 'Author name (required)')
  .option('--email <email>', 'Author email')
  .option('--project-type <type>', 'Project type: api|library|application|service', 'application')
  .option('--priority <level>', 'Priority: critical|high|medium|low', 'medium')
  .option('--validate', 'Validate generated contract', false)
  .option('--template', 'Use template matching', true)
  .action(async (options) => {
    const spinner = ora();

    try {
      // Get text input
      let text = options.text;
      if (options.file) {
        spinner.start(`Reading ${options.file}`);
        text = fs.readFileSync(options.file, 'utf-8');
        spinner.succeed();
      }

      if (!text) {
        // Interactive mode
        const response = await prompts({
          type: 'text',
          name: 'text',
          message: 'Enter contract description (or type "done" on new line to finish):',
          validate: (value) => value.length > 10 || 'Please provide more detail (min 10 characters)',
        });
        text = response.text;
      }

      // Get author if not provided
      let author = options.author;
      if (!author) {
        const response = await prompts({
          type: 'text',
          name: 'author',
          message: 'Author name:',
          validate: (value) => value.length > 0 || 'Author name is required',
        });
        author = response.author;
      }

      // Generate contract
      spinner.start('Generating contract...');
      
      const generator = new ContractGenerator({
        author: {
          name: author,
          email: options.email,
        },
        defaultPriority: options.priority,
        projectType: options.projectType,
        addDefaultCompliance: true,
        addDefaultExecution: true,
      });

      const result = await generator.generate(text);
      spinner.succeed('Contract generated');

      // Display confidence scores
      console.log(chalk.cyan('\n📊 Confidence Scores:'));
      console.log(`  Overall: ${getConfidenceBar(result.confidence.overall)}`);
      console.log(`  Intent:  ${getConfidenceBar(result.confidence.intent)}`);
      console.log(`  Scope:   ${getConfidenceBar(result.confidence.scope)}`);
      console.log(`  Criteria: ${getConfidenceBar(result.confidence.criteria)}`);

      // Display warnings
      if (result.warnings.length > 0) {
        console.log(chalk.yellow('\n⚠️  Warnings:'));
        result.warnings.forEach(w => console.log(`  - ${w}`));
      }

      // Display suggestions
      if (result.suggestions.length > 0) {
        console.log(chalk.blue('\n💡 Suggestions:'));
        result.suggestions.forEach(s => console.log(`  - ${s}`));
      }

      // Validate if requested
      if (options.validate) {
        spinner.start('Validating contract...');
        const validator = new ContractValidator();
        const validation = await validator.validate(result.contract);
        
        if (validation.valid) {
          spinner.succeed('Contract is valid');
        } else {
          spinner.fail('Contract validation failed');
          const errors = validation.validations.filter(v => !v.passed);
          console.log(chalk.red('\n❌ Validation Errors:'));
          errors.forEach(e => console.log(`  - ${e.name}: ${e.message}`));
        }
      }

      // Format output
      let output: string;
      if (options.format === 'json') {
        output = JSON.stringify(result.contract, null, 2);
      } else {
        output = yaml.dump(result.contract, {
          indent: 2,
          lineWidth: 120,
          noRefs: true,
        });
      }

      // Write output
      if (options.output) {
        fs.writeFileSync(options.output, output);
        console.log(chalk.green(`\n✅ Contract saved to ${options.output}`));
      } else {
        console.log(chalk.cyan('\n📄 Generated Contract:\n'));
        console.log(output);
      }

    } catch (error) {
      spinner.fail('Generation failed');
      console.error(chalk.red(error.message));
      process.exit(1);
    }
  });

// Parse command
program
  .command('parse')
  .description('Parse natural language and show extracted information')
  .option('-t, --text <text>', 'Natural language text')
  .option('-f, --file <file>', 'Read text from file')
  .action(async (options) => {
    try {
      // Get text input
      let text = options.text;
      if (options.file) {
        text = fs.readFileSync(options.file, 'utf-8');
      }

      if (!text) {
        const response = await prompts({
          type: 'text',
          name: 'text',
          message: 'Enter text to parse:',
        });
        text = response.text;
      }

      // Parse text
      const { NLParser } = await import('@forge/usa-generator');
      const parser = new NLParser();
      const result = parser.parse(text);

      // Display results
      console.log(chalk.cyan('\n🔍 Parse Results:\n'));

      // Intents
      if (result.intents.length > 0) {
        console.log(chalk.yellow('Intents:'));
        result.intents.forEach(i => {
          const icon = i.type === 'problem' ? '❗' : 
                       i.type === 'solution' ? '✅' :
                       i.type === 'requirement' ? '📋' : '📊';
          console.log(`  ${icon} [${i.type}] ${i.text.substring(0, 80)}...`);
          console.log(`     Confidence: ${(i.confidence * 100).toFixed(1)}%`);
        });
      }

      // Entities
      if (result.entities.length > 0) {
        console.log(chalk.yellow('\nEntities:'));
        const byType = result.entities.reduce((acc, e) => {
          if (!acc[e.type]) acc[e.type] = [];
          acc[e.type].push(e.value);
          return acc;
        }, {} as Record<string, string[]>);
        
        Object.entries(byType).forEach(([type, values]) => {
          console.log(`  ${type}: ${values.join(', ')}`);
        });
      }

      // Metrics
      if (result.metrics.length > 0) {
        console.log(chalk.yellow('\nMetrics:'));
        result.metrics.forEach(m => {
          console.log(`  - ${m.name}: ${m.target}${m.unit || ''}`);
        });
      }

      // Requirements
      if (result.requirements.length > 0) {
        console.log(chalk.yellow('\nRequirements:'));
        result.requirements.forEach(r => {
          const priority = r.priority ? ` [${r.priority.toUpperCase()}]` : '';
          const testable = r.testable ? '✓' : '✗';
          console.log(`  ${testable}${priority} ${r.text.substring(0, 60)}...`);
        });
      }

      // Sentiment
      console.log(chalk.yellow('\nSentiment:'));
      console.log(`  ${getSentimentIcon(result.sentiment.label)} ${result.sentiment.label} (${result.sentiment.score.toFixed(2)})`);

      // Technical terms
      if (result.technicalTerms.length > 0) {
        console.log(chalk.yellow('\nTechnical Terms:'));
        console.log(`  ${result.technicalTerms.join(', ')}`);
      }

    } catch (error) {
      console.error(chalk.red(error.message));
      process.exit(1);
    }
  });

// Template command
program
  .command('templates')
  .description('List available contract templates')
  .option('-c, --category <category>', 'Filter by category')
  .action(async (options) => {
    try {
      const { TemplateMatcher } = await import('@forge/usa-generator');
      const matcher = new TemplateMatcher();
      
      let templates = matcher.getAllTemplates();
      if (options.category) {
        templates = templates.filter(t => t.category === options.category);
      }

      console.log(chalk.cyan('\n📑 Available Templates:\n'));
      
      templates.forEach(t => {
        console.log(chalk.yellow(`${t.name} (${t.id})`));
        console.log(`  Category: ${t.category}`);
        console.log(`  Description: ${t.description}`);
        console.log(`  Keywords: ${t.keywords.slice(0, 5).join(', ')}`);
        console.log(`  Examples:`);
        t.examples.slice(0, 2).forEach(ex => {
          console.log(`    - "${ex}"`);
        });
        console.log();
      });

    } catch (error) {
      console.error(chalk.red(error.message));
      process.exit(1);
    }
  });

// Match command
program
  .command('match')
  .description('Find best matching template for text')
  .option('-t, --text <text>', 'Natural language text')
  .action(async (options) => {
    try {
      let text = options.text;
      if (!text) {
        const response = await prompts({
          type: 'text',
          name: 'text',
          message: 'Enter text to match:',
        });
        text = response.text;
      }

      const { TemplateMatcher } = await import('@forge/usa-generator');
      const matcher = new TemplateMatcher();
      const matches = matcher.findMatches(text, 0.3);

      if (matches.length === 0) {
        console.log(chalk.yellow('No matching templates found'));
        return;
      }

      console.log(chalk.cyan('\n🎯 Template Matches:\n'));
      
      matches.forEach((match, index) => {
        const score = (match.score * 100).toFixed(1);
        console.log(`${index + 1}. ${chalk.yellow(match.template.name)} (${score}% match)`);
        console.log(`   Category: ${match.template.category}`);
        console.log(`   Matched Keywords: ${match.matches.keywords.join(', ')}`);
        if (match.matches.patterns.length > 0) {
          console.log(`   Matched Patterns: ${match.matches.patterns.length}`);
        }
        console.log();
      });

    } catch (error) {
      console.error(chalk.red(error.message));
      process.exit(1);
    }
  });

// Helper functions
function getConfidenceBar(confidence: number): string {
  const percent = Math.round(confidence * 100);
  const filled = Math.round(confidence * 20);
  const empty = 20 - filled;
  
  let color = chalk.red;
  if (confidence > 0.7) color = chalk.green;
  else if (confidence > 0.5) color = chalk.yellow;
  
  const bar = color('█'.repeat(filled)) + chalk.gray('░'.repeat(empty));
  return `${bar} ${percent}%`;
}

function getSentimentIcon(sentiment: string): string {
  switch (sentiment) {
    case 'positive': return '😊';
    case 'negative': return '😔';
    default: return '😐';
  }
}

// Parse arguments
program.parse(process.argv);

// Show help if no command provided
if (!process.argv.slice(2).length) {
  program.outputHelp();
}
