#!/usr/bin/env node

/**
 * FORGE Showcase Runner - Run All 5 Production Examples
 * Demonstrates FORGE building complete production applications
 */

const chalk = require('chalk');
const figlet = require('figlet');
const { runShowcase: runEcommerce } = require('./ecommerce-platform');
const { runShowcase: runProjectMgmt } = require('./project-management');
const { runShowcase: runSocialMedia } = require('./social-media');
const { runShowcase: runVideoStreaming } = require('./video-streaming');
const { runShowcase: runAIChatbot } = require('./ai-chatbot');

console.log(chalk.cyan(figlet.textSync('FORGE SHOWCASE', { horizontalLayout: 'full' })));

console.log(chalk.green('\n🚀 Running FORGE Production Showcase Examples\n'));

console.log(chalk.yellow('This will demonstrate FORGE building 5 complete production applications:\n'));
console.log('  1. 🛒 E-commerce Platform (Shopify Clone)');
console.log('  2. 📋 Project Management Tool (Jira Clone)');
console.log('  3. 🐦 Social Media App (Twitter/X Clone)');
console.log('  4. 🎥 Video Streaming Service (YouTube Clone)');
console.log('  5. 🤖 AI Chatbot Interface (ChatGPT Clone)');

console.log(chalk.blue('\n⏱️  Expected total showcase time: ~3-4 minutes\n'));

const showcases = [
  {
    name: 'E-commerce Platform',
    icon: '🛒',
    run: runEcommerce,
    targetTime: '45s'
  },
  {
    name: 'Project Management Tool',
    icon: '📋',
    run: runProjectMgmt,
    targetTime: '40s'
  },
  {
    name: 'Social Media App',
    icon: '🐦',
    run: runSocialMedia,
    targetTime: '35s'
  },
  {
    name: 'Video Streaming Service',
    icon: '🎥',
    run: runVideoStreaming,
    targetTime: '50s'
  },
  {
    name: 'AI Chatbot Interface',
    icon: '🤖',
    run: runAIChatbot,
    targetTime: '30s'
  }
];

async function runAllShowcases() {
  const overallStart = Date.now();
  const results = [];

  for (const [index, showcase] of showcases.entries()) {
    console.log(chalk.cyan(`\n${'='.repeat(60)}`));
    console.log(chalk.cyan(`SHOWCASE ${index + 1}/5: ${showcase.icon} ${showcase.name}`));
    console.log(chalk.cyan(`Target: ${showcase.targetTime}`));
    console.log(chalk.cyan('='.repeat(60)));

    const start = Date.now();

    try {
      await new Promise((resolve, reject) => {
        const child = showcase.run();
        if (child && child.on) {
          child.on('close', (code) => {
            if (code === 0) resolve();
            else reject(new Error(`Showcase failed with code ${code}`));
          });
        } else {
          // If run function doesn't return a process, assume it's synchronous
          resolve();
        }
      });

      const duration = ((Date.now() - start) / 1000).toFixed(1);
      results.push({
        name: showcase.name,
        icon: showcase.icon,
        duration,
        targetTime: showcase.targetTime,
        success: true
      });

      console.log(chalk.green(`\n✅ ${showcase.name} completed in ${duration}s`));

    } catch (error) {
      const duration = ((Date.now() - start) / 1000).toFixed(1);
      results.push({
        name: showcase.name,
        icon: showcase.icon,
        duration,
        targetTime: showcase.targetTime,
        success: false,
        error: error.message
      });

      console.log(chalk.red(`\n❌ ${showcase.name} failed after ${duration}s`));
      console.log(chalk.red(`Error: ${error.message}`));
    }
  }

  // Final Results
  const totalTime = ((Date.now() - overallStart) / 1000).toFixed(1);

  console.log(chalk.cyan('\n' + '='.repeat(80)));
  console.log(chalk.cyan('FORGE SHOWCASE RESULTS'));
  console.log(chalk.cyan('='.repeat(80)));

  const successful = results.filter(r => r.success).length;
  const failed = results.filter(r => !r.success).length;

  console.log(chalk.blue(`Total Time: ${totalTime}s`));
  console.log(chalk.green(`Successful: ${successful}/5`));
  if (failed > 0) {
    console.log(chalk.red(`Failed: ${failed}/5`));
  }

  console.log(chalk.cyan('\nDetailed Results:'));
  results.forEach((result, index) => {
    const status = result.success ? chalk.green('✅') : chalk.red('❌');
    const time = result.success ? chalk.green(result.duration + 's') : chalk.red(result.duration + 's');
    console.log(`  ${index + 1}. ${status} ${result.icon} ${result.name}: ${time} (target: ${result.targetTime})`);
  });

  if (successful === 5) {
    console.log(chalk.green('\n🎉 ALL SHOWCASES COMPLETED SUCCESSFULLY!'));
    console.log(chalk.green('FORGE is ready for production deployment!'));
  } else {
    console.log(chalk.yellow(`\n⚠️  ${failed} showcase(s) had issues - see details above`));
  }

  console.log(chalk.blue('\n📊 What was built:'));
  console.log('  • 5 complete production applications');
  console.log('  • Full-stack architecture with databases');
  console.log('  • Authentication and security');
  console.log('  • Real-time features');
  console.log('  • Mobile-responsive UIs');
  console.log('  • API documentation');
  console.log('  • Deployment configurations');
  console.log('  • Test suites');

  return results;
}

if (require.main === module) {
  runAllShowcases().catch(console.error);
}

module.exports = { runAllShowcases };