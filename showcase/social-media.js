#!/usr/bin/env node

/**
 * FORGE Showcase: Social Media App (Twitter/X Clone)
 * Real-time social media platform with advanced features
 *
 * Build time target: <35 seconds
 * Features: Posts, real-time feeds, messaging, notifications
 */

const { spawn } = require('child_process');
const chalk = require('chalk');

console.log(chalk.cyan('\n🐦 FORGE Showcase: Social Media App (Twitter/X Clone)\n'));

const buildDescription = `
Build a modern social media platform like Twitter/X with:

- Real-time timeline and feed with infinite scroll
- Post creation with text, images, videos, and polls
- Like, repost, quote tweet, and comment functionality
- Follow/unfollow system with follower/following lists
- Real-time direct messaging with media support
- Push notifications for interactions and mentions
- Trending topics and hashtag support
- Advanced search with filters (users, posts, hashtags)
- User profiles with bio, links, and verification
- Privacy settings (public, protected, private accounts)
- Content moderation and reporting system
- Live streaming support
- Story/fleeting posts feature
- Multiple media upload with compression
- GIF and emoji picker integration
- Dark/light mode toggle
- Progressive Web App (PWA) support
- Real-time analytics for content creators
- Thread/conversation view
- Bookmark and save posts functionality
`;

function runShowcase() {
  console.log(chalk.blue('Starting social media platform build...'));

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
      console.log(chalk.green(`\n✅ Social Media Platform built in ${totalTime}s`));
      console.log(chalk.cyan('📊 Generated Features:'));
      console.log('  • Real-time timeline with WebSocket updates');
      console.log('  • Rich media post creation');
      console.log('  • Follow/unfollow social graph');
      console.log('  • Direct messaging system');
      console.log('  • Push notifications');
      console.log('  • Trending topics and hashtags');
      console.log('  • Advanced search and discovery');
      console.log('  • Content moderation tools');
      console.log('  • Analytics dashboard');
      console.log('  • PWA with offline support');
    } else {
      console.log(chalk.red(`\n❌ Build failed with code ${code}`));
    }
  });
}

if (require.main === module) {
  runShowcase();
}

module.exports = { runShowcase };