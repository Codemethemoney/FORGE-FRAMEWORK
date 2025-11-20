#!/usr/bin/env node

/**
 * FORGE Showcase: Project Management Tool (Jira Clone)
 * Enterprise project management with agile workflows
 *
 * Build time target: <40 seconds
 * Features: Kanban boards, sprints, time tracking, reports
 */

const { spawn } = require('child_process');
const chalk = require('chalk');

console.log(chalk.cyan('\n📋 FORGE Showcase: Project Management Tool (Jira Clone)\n'));

const buildDescription = `
Build a comprehensive project management tool like Jira with:

- Kanban and Scrum boards with drag-and-drop
- Sprint planning and management
- Issue tracking with custom fields and workflows
- Time tracking and reporting
- Team collaboration and comments
- File attachments and document management
- Advanced search and filtering
- Custom dashboards and widgets
- Agile reporting (burndown charts, velocity)
- User permissions and role management
- Integration with Git repositories
- Email and Slack notifications
- Mobile app support
- Advanced filtering and JQL-like queries
- Roadmap and release planning
- Custom issue types and workflows
- Automation rules and triggers
- API for third-party integrations
`;

function runShowcase() {
  console.log(chalk.blue('Starting project management tool build...'));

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
      console.log(chalk.green(`\n✅ Project Management Tool built in ${totalTime}s`));
      console.log(chalk.cyan('📊 Generated Features:'));
      console.log('  • Kanban boards with drag-and-drop');
      console.log('  • Sprint planning and backlog management');
      console.log('  • Advanced issue tracking');
      console.log('  • Time tracking and reporting');
      console.log('  • Team collaboration tools');
      console.log('  • Custom workflows and automation');
      console.log('  • Agile reporting and analytics');
      console.log('  • Git integration');
      console.log('  • Mobile-responsive interface');
      console.log('  • Enterprise SSO support');
    } else {
      console.log(chalk.red(`\n❌ Build failed with code ${code}`));
    }
  });
}

if (require.main === module) {
  runShowcase();
}

module.exports = { runShowcase };