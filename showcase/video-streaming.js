#!/usr/bin/env node

/**
 * FORGE Showcase: Video Streaming Service (YouTube Clone)
 * Complete video platform with encoding, CDN, and monetization
 *
 * Build time target: <50 seconds
 * Features: Video upload, streaming, comments, subscriptions
 */

const { spawn } = require('child_process');
const chalk = require('chalk');

console.log(chalk.cyan('\n🎥 FORGE Showcase: Video Streaming Service (YouTube Clone)\n'));

const buildDescription = `
Build a comprehensive video streaming platform like YouTube with:

- Video upload with automatic encoding and compression
- Adaptive bitrate streaming (HLS/DASH) for optimal quality
- Video player with custom controls and quality selection
- Comment system with threading and reactions
- Channel subscriptions and notification bell
- Video recommendations using ML algorithms
- Search with autocomplete and advanced filters
- Playlist creation and management
- Live streaming support with chat
- Video analytics and creator dashboard
- Monetization with ads and channel memberships
- Content moderation and copyright detection
- Mobile apps for iOS and Android
- Offline download functionality
- Video thumbnails and automatic preview generation
- Closed captions and subtitle support
- Community posts and channel pages
- Premium subscription tiers
- Content creator tools and studio
- Global CDN for fast video delivery
- Real-time viewer count and engagement metrics
`;

function runShowcase() {
  console.log(chalk.blue('Starting video streaming platform build...'));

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
      console.log(chalk.green(`\n✅ Video Streaming Platform built in ${totalTime}s`));
      console.log(chalk.cyan('📊 Generated Features:'));
      console.log('  • Video upload with automatic encoding');
      console.log('  • Adaptive streaming player');
      console.log('  • Comment system with moderation');
      console.log('  • Channel subscriptions');
      console.log('  • ML-powered recommendations');
      console.log('  • Live streaming with chat');
      console.log('  • Creator analytics dashboard');
      console.log('  • Monetization and ad system');
      console.log('  • Mobile apps (React Native)');
      console.log('  • Global CDN integration');
    } else {
      console.log(chalk.red(`\n❌ Build failed with code ${code}`));
    }
  });
}

if (require.main === module) {
  runShowcase();
}

module.exports = { runShowcase };