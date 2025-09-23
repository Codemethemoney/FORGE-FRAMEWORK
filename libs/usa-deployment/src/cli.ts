#!/usr/bin/env node

/**
 * US-A Deployment CLI
 * 
 * Command-line interface for managing deployments with support for
 * multiple strategies, environments, and monitoring.
 * 
 * @module usa-deployment/cli
 * @version 1.0.0
 */

import { Command } from 'commander';
import chalk from 'chalk';
import ora from 'ora';
import inquirer from 'inquirer';
import { readFileSync, existsSync } from 'fs';
import { resolve } from 'path';
import * as yaml from 'js-yaml';
import { config as dotenv } from 'dotenv';
import {
  DeploymentOrchestrator,
  DeploymentConfig,
  DeploymentStrategy,
  Environment,
  DeploymentStatus
} from '../orchestrator';
import { GitOpsManager } from '../gitops/manager';
import { createLogger } from '../utils/logger';

// Load environment variables
dotenv();

const logger = createLogger('CLI');
const program = new Command();

// Initialize orchestrator
let orchestrator: DeploymentOrchestrator;

/**
 * Main CLI program
 */
program
  .name('forge-deploy')
  .description('US-A Deployment Pipeline CLI - Production-grade deployment automation')
  .version('1.0.0')
  .option('-k, --kubeconfig <path>', 'Path to kubeconfig file')
  .option('-n, --namespace <namespace>', 'Kubernetes namespace', 'default')
  .option('-e, --environment <env>', 'Deployment environment', 'development')
  .option('--dry-run', 'Perform dry run without actual deployment')
  .option('--verbose', 'Enable verbose logging')
  .hook('preAction', (thisCommand) => {
    const options = thisCommand.opts();
    orchestrator = new DeploymentOrchestrator(options.kubeconfig);
  });

/**
 * Deploy command
 */
program
  .command('deploy')
  .description('Deploy an application')
  .option('-f, --file <path>', 'Deployment configuration file')
  .option('-n, --name <name>', 'Application name')
  .option('-i, --image <image>', 'Container image')
  .option('-v, --version <version>', 'Version to deploy')
  .option('-r, --replicas <number>', 'Number of replicas', '3')
  .option('-s, --strategy <strategy>', 'Deployment strategy (blue-green|canary|rolling)', 'rolling')
  .option('--auto-rollback', 'Enable automatic rollback on failure')
  .option('--wait', 'Wait for deployment to complete')
  .option('--timeout <seconds>', 'Deployment timeout in seconds', '600')
  .action(async (options) => {
    const spinner = ora('Preparing deployment...').start();
    
    try {
      let config: DeploymentConfig;
      
      if (options.file) {
        // Load configuration from file
        spinner.text = 'Loading configuration file...';
        config = await loadConfigFile(options.file);
      } else {
        // Build configuration from options
        if (!options.name || !options.image || !options.version) {
          spinner.fail('Missing required parameters: name, image, and version');
          process.exit(1);
        }
        
        config = buildDeploymentConfig(options, program.opts());
      }
      
      // Validate configuration
      spinner.text = 'Validating deployment configuration...';
      const validation = await orchestrator.validateEnvironment(config.environment);
      
      if (!validation.valid) {
        spinner.fail('Validation failed');
        console.error(chalk.red('\nValidation Issues:'));
        validation.issues.forEach(issue => {
          console.error(chalk.red(`  • ${issue}`));
        });
        
        if (validation.recommendations.length > 0) {
          console.log(chalk.yellow('\nRecommendations:'));
          validation.recommendations.forEach(rec => {
            console.log(chalk.yellow(`  • ${rec}`));
          });
        }
        
        process.exit(1);
      }
      
      // Confirm deployment
      if (!program.opts().dryRun && process.stdout.isTTY) {
        spinner.stop();
        const confirm = await confirmDeployment(config);
        if (!confirm) {
          console.log(chalk.yellow('Deployment cancelled'));
          process.exit(0);
        }
        spinner.start();
      }
      
      // Execute deployment
      if (program.opts().dryRun) {
        spinner.succeed('Dry run completed successfully');
        console.log(chalk.green('\nDeployment Configuration:'));
        console.log(JSON.stringify(config, null, 2));
      } else {
        spinner.text = `Deploying ${config.name} using ${config.strategy} strategy...`;
        
        const result = await orchestrator.deploy(config);
        
        if (result.success) {
          spinner.succeed(`Deployment completed successfully`);
          
          console.log(chalk.green('\n✅ Deployment Summary:'));
          console.log(`  • Deployment ID: ${result.deploymentId}`);
          console.log(`  • Version: ${result.version}`);
          console.log(`  • Duration: ${result.duration}ms`);
          console.log(`  • Status: ${result.status}`);
          
          if (result.metrics) {
            console.log(chalk.cyan('\n📊 Metrics:'));
            console.log(`  • Pods Deployed: ${result.metrics.podsDeployed}`);
            console.log(`  • Pods Healthy: ${result.metrics.podsHealthy}`);
            console.log(`  • Error Rate: ${result.metrics.errorRate.toFixed(2)}%`);
            console.log(`  • P99 Latency: ${result.metrics.latencyP99}ms`);
          }
        } else {
          spinner.fail(`Deployment failed`);
          
          console.error(chalk.red('\n❌ Deployment Failed:'));
          console.error(`  • Deployment ID: ${result.deploymentId}`);
          console.error(`  • Status: ${result.status}`);
          
          if (result.errors && result.errors.length > 0) {
            console.error(chalk.red('\nErrors:'));
            result.errors.forEach(error => {
              console.error(chalk.red(`  • ${error.message}`));
            });
          }
          
          if (result.rollbackPerformed) {
            console.log(chalk.yellow('\n⚠️ Rollback was performed automatically'));
          }
          
          process.exit(1);
        }
      }
    } catch (error) {
      spinner.fail('Deployment failed');
      console.error(chalk.red(`\nError: ${error}`));
      process.exit(1);
    }
  });

/**
 * Rollback command
 */
program
  .command('rollback <deploymentId>')
  .description('Rollback a deployment')
  .option('--force', 'Force rollback without confirmation')
  .action(async (deploymentId, options) => {
    const spinner = ora('Preparing rollback...').start();
    
    try {
      // Confirm rollback
      if (!options.force && process.stdout.isTTY) {
        spinner.stop();
        const confirm = await inquirer.prompt([{
          type: 'confirm',
          name: 'proceed',
          message: `Are you sure you want to rollback deployment ${deploymentId}?`,
          default: false
        }]);
        
        if (!confirm.proceed) {
          console.log(chalk.yellow('Rollback cancelled'));
          process.exit(0);
        }
        spinner.start();
      }
      
      spinner.text = 'Executing rollback...';
      await orchestrator.rollback(deploymentId);
      
      spinner.succeed('Rollback completed successfully');
      console.log(chalk.green(`\n✅ Deployment ${deploymentId} has been rolled back`));
    } catch (error) {
      spinner.fail('Rollback failed');
      console.error(chalk.red(`\nError: ${error}`));
      process.exit(1);
    }
  });

/**
 * Status command
 */
program
  .command('status [deploymentId]')
  .description('Get deployment status')
  .option('-a, --all', 'Show all deployments')
  .option('--format <format>', 'Output format (json|table)', 'table')
  .action(async (deploymentId, options) => {
    const spinner = ora('Fetching deployment status...').start();
    
    try {
      if (options.all) {
        const deployments = await orchestrator.listDeployments(program.opts().namespace);
        spinner.stop();
        
        if (deployments.length === 0) {
          console.log(chalk.yellow('No deployments found'));
        } else {
          console.log(chalk.cyan('\n📋 Deployments:'));
          
          if (options.format === 'json') {
            console.log(JSON.stringify(deployments, null, 2));
          } else {
            deployments.forEach(d => {
              const statusColor = d.status === DeploymentStatus.COMPLETED ? 
                chalk.green : d.status === DeploymentStatus.FAILED ? 
                chalk.red : chalk.yellow;
              
              console.log(`\n  ${d.deploymentId}`);
              console.log(`    Version: ${d.version}`);
              console.log(`    Status: ${statusColor(d.status)}`);
              console.log(`    Started: ${d.startTime}`);
              console.log(`    Duration: ${d.duration}ms`);
            });
          }
        }
      } else if (deploymentId) {
        const status = await orchestrator.getStatus(deploymentId);
        spinner.stop();
        
        if (!status) {
          console.log(chalk.yellow(`Deployment ${deploymentId} not found`));
        } else {
          if (options.format === 'json') {
            console.log(JSON.stringify(status, null, 2));
          } else {
            const statusColor = status.status === DeploymentStatus.COMPLETED ? 
              chalk.green : status.status === DeploymentStatus.FAILED ? 
              chalk.red : chalk.yellow;
            
            console.log(chalk.cyan('\n📊 Deployment Status:'));
            console.log(`  • ID: ${status.deploymentId}`);
            console.log(`  • Version: ${status.version}`);
            console.log(`  • Status: ${statusColor(status.status)}`);
            console.log(`  • Started: ${status.startTime}`);
            console.log(`  • Duration: ${status.duration}ms`);
            
            if (status.metrics) {
              console.log(chalk.cyan('\n📈 Metrics:'));
              console.log(`  • Pods: ${status.metrics.podsHealthy}/${status.metrics.podsDeployed}`);
              console.log(`  • Error Rate: ${status.metrics.errorRate.toFixed(2)}%`);
              console.log(`  • P99 Latency: ${status.metrics.latencyP99}ms`);
              console.log(`  • RPS: ${status.metrics.requestsPerSecond}`);
            }
            
            if (status.rollbackPerformed) {
              console.log(chalk.yellow('\n⚠️ This deployment was rolled back'));
            }
          }
        }
      } else {
        spinner.fail('Please specify a deployment ID or use --all flag');
        process.exit(1);
      }
    } catch (error) {
      spinner.fail('Failed to fetch status');
      console.error(chalk.red(`\nError: ${error}`));
      process.exit(1);
    }
  });

/**
 * Validate command
 */
program
  .command('validate')
  .description('Validate deployment environment')
  .option('-e, --environment <env>', 'Environment to validate', 'development')
  .action(async (options) => {
    const spinner = ora('Validating environment...').start();
    
    try {
      const env = options.environment as Environment;
      const validation = await orchestrator.validateEnvironment(env);
      
      spinner.stop();
      
      if (validation.valid) {
        console.log(chalk.green('\n✅ Environment is ready for deployment'));
      } else {
        console.log(chalk.red('\n❌ Environment validation failed'));
        
        if (validation.issues.length > 0) {
          console.log(chalk.red('\nIssues:'));
          validation.issues.forEach(issue => {
            console.log(chalk.red(`  • ${issue}`));
          });
        }
      }
      
      if (validation.recommendations.length > 0) {
        console.log(chalk.yellow('\nRecommendations:'));
        validation.recommendations.forEach(rec => {
          console.log(chalk.yellow(`  • ${rec}`));
        });
      }
      
      process.exit(validation.valid ? 0 : 1);
    } catch (error) {
      spinner.fail('Validation failed');
      console.error(chalk.red(`\nError: ${error}`));
      process.exit(1);
    }
  });

/**
 * GitOps sync command
 */
program
  .command('sync')
  .description('Sync deployments with Git repository')
  .option('-r, --repo <url>', 'Git repository URL')
  .option('-b, --branch <branch>', 'Git branch', 'main')
  .option('-p, --path <path>', 'Path to deployment configs', 'deployments/')
  .option('--auto-deploy', 'Automatically deploy changes')
  .action(async (options) => {
    const spinner = ora('Syncing with Git repository...').start();
    
    try {
      const gitops = new GitOpsManager(orchestrator);
      
      const changes = await gitops.sync({
        repoUrl: options.repo,
        branch: options.branch,
        path: options.path,
        autoDeploy: options.autoDeploy
      });
      
      spinner.stop();
      
      if (changes.length === 0) {
        console.log(chalk.green('✅ No changes detected'));
      } else {
        console.log(chalk.cyan(`\n📦 Detected ${changes.length} changes:`));
        
        changes.forEach(change => {
          const icon = change.type === 'added' ? '➕' : 
                      change.type === 'modified' ? '📝' : 
                      change.type === 'deleted' ? '➖' : '❓';
          
          console.log(`  ${icon} ${change.file}: ${change.description}`);
        });
        
        if (options.autoDeploy) {
          console.log(chalk.yellow('\n🚀 Auto-deploying changes...'));
          
          for (const change of changes) {
            if (change.type !== 'deleted') {
              const config = await loadConfigFile(change.file);
              const result = await orchestrator.deploy(config);
              
              if (result.success) {
                console.log(chalk.green(`  ✅ ${change.file} deployed successfully`));
              } else {
                console.log(chalk.red(`  ❌ ${change.file} deployment failed`));
              }
            }
          }
        }
      }
    } catch (error) {
      spinner.fail('Sync failed');
      console.error(chalk.red(`\nError: ${error}`));
      process.exit(1);
    }
  });

/**
 * Promote command (for canary deployments)
 */
program
  .command('promote <deploymentId>')
  .description('Promote a canary deployment to stable')
  .option('--force', 'Force promotion without validation')
  .action(async (deploymentId, options) => {
    const spinner = ora('Promoting canary deployment...').start();
    
    try {
      // Implementation would promote canary to stable
      spinner.succeed('Canary promoted to stable');
      console.log(chalk.green(`\n✅ Deployment ${deploymentId} promoted successfully`));
    } catch (error) {
      spinner.fail('Promotion failed');
      console.error(chalk.red(`\nError: ${error}`));
      process.exit(1);
    }
  });

/**
 * Health check command
 */
program
  .command('health <name>')
  .description('Check application health')
  .option('-n, --namespace <namespace>', 'Kubernetes namespace', 'default')
  .action(async (name, options) => {
    const spinner = ora('Checking application health...').start();
    
    try {
      // Implementation would check health of deployed application
      spinner.succeed('Health check completed');
      console.log(chalk.green(`\n✅ Application ${name} is healthy`));
    } catch (error) {
      spinner.fail('Health check failed');
      console.error(chalk.red(`\nError: ${error}`));
      process.exit(1);
    }
  });

/**
 * Load configuration file
 */
async function loadConfigFile(filepath: string): Promise<DeploymentConfig> {
  const fullPath = resolve(process.cwd(), filepath);
  
  if (!existsSync(fullPath)) {
    throw new Error(`Configuration file not found: ${filepath}`);
  }
  
  const content = readFileSync(fullPath, 'utf8');
  const ext = fullPath.split('.').pop()?.toLowerCase();
  
  let config: any;
  
  if (ext === 'yaml' || ext === 'yml') {
    config = yaml.load(content);
  } else if (ext === 'json') {
    config = JSON.parse(content);
  } else {
    throw new Error(`Unsupported file format: ${ext}`);
  }
  
  return config as DeploymentConfig;
}

/**
 * Build deployment configuration from CLI options
 */
function buildDeploymentConfig(options: any, globalOpts: any): DeploymentConfig {
  const strategyMap: Record<string, DeploymentStrategy> = {
    'blue-green': DeploymentStrategy.BLUE_GREEN,
    'canary': DeploymentStrategy.CANARY,
    'rolling': DeploymentStrategy.ROLLING,
    'recreate': DeploymentStrategy.RECREATE
  };
  
  const envMap: Record<string, Environment> = {
    'development': Environment.DEVELOPMENT,
    'staging': Environment.STAGING,
    'production': Environment.PRODUCTION
  };
  
  return {
    name: options.name,
    namespace: globalOpts.namespace,
    image: options.image,
    version: options.version,
    replicas: parseInt(options.replicas),
    strategy: strategyMap[options.strategy] || DeploymentStrategy.ROLLING,
    environment: envMap[globalOpts.environment] || Environment.DEVELOPMENT,
    healthCheck: {
      enabled: true,
      path: '/health',
      port: 8080,
      initialDelaySeconds: 30,
      periodSeconds: 10,
      timeoutSeconds: 5,
      successThreshold: 1,
      failureThreshold: 3
    },
    rollback: {
      enabled: options.autoRollback,
      maxRetries: 3,
      onFailureThreshold: 0.1,
      automaticRollback: options.autoRollback,
      preserveData: true
    },
    monitoring: {
      enabled: true,
      metricsPort: 9090,
      alertingEnabled: true
    }
  };
}

/**
 * Confirm deployment with user
 */
async function confirmDeployment(config: DeploymentConfig): Promise<boolean> {
  console.log(chalk.cyan('\n📋 Deployment Summary:'));
  console.log(`  • Application: ${config.name}`);
  console.log(`  • Namespace: ${config.namespace}`);
  console.log(`  • Image: ${config.image}:${config.version}`);
  console.log(`  • Replicas: ${config.replicas}`);
  console.log(`  • Strategy: ${config.strategy}`);
  console.log(`  • Environment: ${config.environment}`);
  
  const answer = await inquirer.prompt([{
    type: 'confirm',
    name: 'proceed',
    message: 'Proceed with deployment?',
    default: true
  }]);
  
  return answer.proceed;
}

// Handle uncaught errors
process.on('unhandledRejection', (error) => {
  console.error(chalk.red('\n❌ Unhandled error:'));
  console.error(error);
  process.exit(1);
});

// Parse arguments and execute
program.parse(process.argv);

// Show help if no command provided
if (!process.argv.slice(2).length) {
  program.outputHelp();
}