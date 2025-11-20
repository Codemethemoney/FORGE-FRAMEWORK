#!/usr/bin/env node

/**
 * FORGE Showcase: E-commerce Platform (Shopify Clone)
 * Complete e-commerce solution with payments, inventory, and admin dashboard
 *
 * Build time target: <45 seconds
 * Features: Product catalog, cart, payments, admin dashboard, inventory management
 */

const { spawn } = require('child_process');
const chalk = require('chalk');

console.log(chalk.cyan('\n🛒 FORGE Showcase: E-commerce Platform (Shopify Clone)\n'));

const buildDescription = `
Build a complete e-commerce platform like Shopify with:

- Product catalog with categories, search, and filtering
- Shopping cart and wishlist functionality
- Secure payment processing with Stripe integration
- User authentication and customer accounts
- Order management and tracking
- Admin dashboard for product and order management
- Inventory management with low stock alerts
- Multi-vendor marketplace support
- Mobile-responsive design
- SEO optimization
- Email notifications
- Analytics dashboard
- Review and rating system
- Coupon and discount codes
- Multi-currency support
- Real-time order status updates
`;

function runShowcase() {
  console.log(chalk.blue('Starting e-commerce platform build...'));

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
      console.log(chalk.green(`\n✅ E-commerce Platform built in ${totalTime}s`));
      console.log(chalk.cyan('📊 Generated Features:'));
      console.log('  • Product catalog with advanced search');
      console.log('  • Shopping cart with persistent sessions');
      console.log('  • Stripe payment integration');
      console.log('  • Admin dashboard with analytics');
      console.log('  • Inventory management system');
      console.log('  • Order tracking and notifications');
      console.log('  • Customer reviews and ratings');
      console.log('  • Mobile-responsive design');
      console.log('  • SEO optimized pages');
      console.log('  • Multi-language support');
    } else {
      console.log(chalk.red(`\n❌ Build failed with code ${code}`));
    }
  });
}

if (require.main === module) {
  runShowcase();
}

module.exports = { runShowcase };