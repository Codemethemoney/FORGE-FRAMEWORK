#!/usr/bin/env node

/**
 * @fileoverview CLI for US-A Contract rollback operations
 * @module @forge/usa-rollback/cli
 * @version 1.0.0
 */

import { Command } from 'commander';
import * as chalk from 'chalk';
import * as ora from 'ora';
import * as fs from 'fs-extra';
import * as path from 'path';
import * as yaml from 'yaml';
import { table } from 'table';
import {
  RollbackOrchestrator,
  RollbackRequest,
  RollbackTrigger,
  RollbackStrategy,
  RollbackConfig,
  SnapshotType
} from './index';

const program = new Command();

// Default configuration
const DEFAULT_CONFIG: RollbackConfig = {
  enabled: true,
  autoRollback: false,
  maxSnapshots: 50,
  snapshotInterval: 3600000, // 1 hour
  retentionDays: 30,
  compressionEnabled: true,
  encryptionEnabled: false,
  storageLocation: '/var/forge/rollback',
  gitIntegration: true,
  healthCheckInterval: 30000,
  healthCheckTimeout: 5000,
  notificationChannels: [],
  strategies: [],
  validation: {
    preRollback: [],
    postRollback: [],
    timeout: 30000,
    parallel: true,
    failFast: false
  }
};

// Load configuration
async function loadConfig(): Promise<RollbackConfig> {
  const configPath = path.join(process.cwd(), '.forge', 'rollback.config.yaml');
  
  if (await fs.pathExists(configPath)) {
    const configContent = await fs.readFile(configPath, 'utf-8');
    const config = yaml.parse(configContent);
    return { ...DEFAULT_CONFIG, ...config };
  }
  
  return DEFAULT_CONFIG;
}

// Initialize orchestrator
async function getOrchestrator(): Promise<RollbackOrchestrator> {
  const config = await loadConfig();
  return new RollbackOrchestrator({ config });
}

program
  .name('forge-rollback')
  .description('US-A Contract Rollback Management System')
  .version('1.0.0');

/**
 * Execute rollback command
 */
program
  .command('execute <contractId> <targetVersion>')
  .description('Execute a rollback operation')
  .option('-t, --trigger <trigger>', 'Rollback trigger type', 'MANUAL')
  .option('-s, --strategy <strategy>', 'Rollback strategy', 'IMMEDIATE')
  .option('-r, --reason <reason>', 'Reason for rollback', 'Manual rollback')
  .option('-f, --force', 'Force rollback without validation')
  .option('-d, --dry-run', 'Perform dry run only')
  .option('--skip-validation', 'Skip validation checks')
  .action(async (contractId, targetVersion, options) => {
    const spinner = ora('Initializing rollback...').start();
    
    try {
      const orchestrator = await getOrchestrator();
      
      const request: RollbackRequest = {
        contractId,
        targetVersion,
        trigger: options.trigger as RollbackTrigger,
        strategy: options.strategy as RollbackStrategy,
        reason: options.reason,
        requestedBy: process.env.USER || 'cli',
        force: options.force,
        dryRun: options.dryRun,
        skipValidation: options.skipValidation
      };
      
      if (options.dryRun) {
        spinner.text = 'Performing dry run...';
        const comparison = await orchestrator.dryRun(request);
        spinner.succeed('Dry run completed');
        
        console.log(chalk.cyan('\nState Comparison:'));
        console.log(chalk.gray('Differences:'), comparison.differences.length);
        console.log(chalk.gray('Compatible:'), comparison.compatibility ? '✅' : '❌');
        console.log(chalk.gray('Migration Required:'), comparison.migrationRequired ? 'Yes' : 'No');
        
        if (comparison.risks.length > 0) {
          console.log(chalk.yellow('\n⚠️  Risks Identified:'));
          for (const risk of comparison.risks) {
            console.log(chalk.yellow(`  - ${risk.type}: ${risk.description}`));
          }
        }
      } else {
        spinner.text = 'Executing rollback...';
        const operation = await orchestrator.executeRollback(request);
        spinner.succeed('Rollback completed');
        
        console.log(chalk.green('\n✅ Rollback Operation Successful'));
        console.log(chalk.gray('Operation ID:'), operation.id);
        console.log(chalk.gray('Status:'), operation.status);
        console.log(chalk.gray('Duration:'), `${operation.duration}ms`);
        console.log(chalk.gray('Success Rate:'), `${operation.metrics.successRate}%`);
      }
    } catch (error) {
      spinner.fail('Rollback failed');
      console.error(chalk.red('Error:'), error);
      process.exit(1);
    }
  });

/**
 * Create snapshot command
 */
program
  .command('snapshot <contractId>')
  .description('Create a snapshot of contract state')
  .option('-t, --type <type>', 'Snapshot type', 'FULL')
  .option('-r, --reason <reason>', 'Reason for snapshot')
  .option('--tags <tags...>', 'Tags for snapshot')
  .action(async (contractId, options) => {
    const spinner = ora('Creating snapshot...').start();
    
    try {
      const orchestrator = await getOrchestrator();
      const state = await loadContractState(contractId);
      
      const snapshot = await orchestrator.snapshotManager.createSnapshot(
        state,
        options.type as SnapshotType,
        {
          reason: options.reason || 'Manual snapshot',
          tags: options.tags || []
        }
      );
      
      spinner.succeed('Snapshot created');
      
      console.log(chalk.green('\n✅ Snapshot Created Successfully'));
      console.log(chalk.gray('Snapshot ID:'), snapshot.id);
      console.log(chalk.gray('Contract:'), snapshot.contractId);
      console.log(chalk.gray('Version:'), snapshot.version);
      console.log(chalk.gray('Type:'), snapshot.type);
      console.log(chalk.gray('Size:'), `${snapshot.size} bytes`);
      console.log(chalk.gray('Hash:'), snapshot.hash);
    } catch (error) {
      spinner.fail('Snapshot creation failed');
      console.error(chalk.red('Error:'), error);
      process.exit(1);
    }
  });

/**
 * List snapshots command
 */
program
  .command('list-snapshots [contractId]')
  .description('List available snapshots')
  .option('-l, --limit <limit>', 'Limit results', '10')
  .action(async (contractId, options) => {
    const spinner = ora('Loading snapshots...').start();
    
    try {
      const orchestrator = await getOrchestrator();
      const snapshots = await orchestrator.snapshotManager.listSnapshots(
        contractId,
        parseInt(options.limit)
      );
      
      spinner.succeed('Snapshots loaded');
      
      if (snapshots.length === 0) {
        console.log(chalk.yellow('\nNo snapshots found'));
        return;
      }
      
      const tableData = [
        ['ID', 'Contract', 'Version', 'Type', 'Size', 'Created'],
        ...snapshots.map(s => [
          s.id.substring(0, 12) + '...',
          s.contractId,
          s.version,
          s.type,
          formatBytes(s.size),
          new Date(s.timestamp).toLocaleString()
        ])
      ];
      
      console.log(chalk.cyan('\nAvailable Snapshots:'));
      console.log(table(tableData));
    } catch (error) {
      spinner.fail('Failed to load snapshots');
      console.error(chalk.red('Error:'), error);
      process.exit(1);
    }
  });

/**
 * Verify recovery command
 */
program
  .command('verify <contractId> <version>')
  .description('Verify recovery after rollback')
  .action(async (contractId, version) => {
    const spinner = ora('Verifying recovery...').start();
    
    try {
      const orchestrator = await getOrchestrator();
      const verification = await orchestrator.recoveryVerifier.verifyRecovery(
        contractId,
        version
      );
      
      if (verification.passed) {
        spinner.succeed('Recovery verified successfully');
      } else {
        spinner.fail('Recovery verification failed');
      }
      
      console.log(chalk.cyan('\nRecovery Verification Report:'));
      console.log(chalk.gray('Contract:'), contractId);
      console.log(chalk.gray('Version:'), version);
      console.log(chalk.gray('Score:'), `${verification.score}%`);
      console.log(chalk.gray('Status:'), verification.passed ? '✅ PASSED' : '❌ FAILED');
      
      console.log(chalk.cyan('\nCheck Results:'));
      for (const check of verification.checks) {
        const status = check.passed ? chalk.green('✅') : chalk.red('❌');
        console.log(`${status} ${check.name}: ${check.message}`);
      }
    } catch (error) {
      spinner.fail('Verification failed');
      console.error(chalk.red('Error:'), error);
      process.exit(1);
    }
  });

/**
 * Monitor command
 */
program
  .command('monitor <contractId>')
  .description('Start automated monitoring for a contract')
  .option('--health <endpoint>', 'Health check endpoint')
  .option('--metrics <endpoint>', 'Metrics endpoint')
  .option('--error-threshold <value>', 'Error rate threshold', '5')
  .option('--response-time <value>', 'Response time threshold (ms)', '1000')
  .option('--target-version <version>', 'Target version for rollback')
  .action(async (contractId, options) => {
    const spinner = ora('Setting up monitoring...').start();
    
    try {
      const orchestrator = await getOrchestrator();
      
      await orchestrator.setupAutomatedRollback(contractId, {
        contractId,
        healthEndpoint: options.health,
        metricsEndpoint: options.metrics,
        errorThreshold: parseFloat(options.errorThreshold),
        responseTimeThreshold: parseInt(options.responseTime),
        targetVersion: options.targetVersion
      });
      
      spinner.succeed('Monitoring configured');
      
      console.log(chalk.green('\n✅ Automated Monitoring Configured'));
      console.log(chalk.gray('Contract:'), contractId);
      console.log(chalk.gray('Health Endpoint:'), options.health || 'Not configured');
      console.log(chalk.gray('Metrics Endpoint:'), options.metrics || 'Not configured');
      console.log(chalk.gray('Error Threshold:'), `${options.errorThreshold}%`);
      console.log(chalk.gray('Response Time:'), `${options.responseTime}ms`);
      
      console.log(chalk.cyan('\n📊 Monitoring is now active'));
      console.log(chalk.gray('Rollback will be triggered automatically if thresholds are exceeded'));
    } catch (error) {
      spinner.fail('Failed to configure monitoring');
      console.error(chalk.red('Error:'), error);
      process.exit(1);
    }
  });

/**
 * Status command
 */
program
  .command('status [operationId]')
  .description('Get rollback operation status')
  .action(async (operationId) => {
    const spinner = ora('Loading status...').start();
    
    try {
      const orchestrator = await getOrchestrator();
      
      if (operationId) {
        const operation = await orchestrator.getOperationStatus(operationId);
        
        if (!operation) {
          spinner.fail('Operation not found');
          return;
        }
        
        spinner.succeed('Status loaded');
        
        console.log(chalk.cyan('\nOperation Status:'));
        console.log(chalk.gray('ID:'), operation.id);
        console.log(chalk.gray('Contract:'), operation.request.contractId);
        console.log(chalk.gray('Target Version:'), operation.request.targetVersion);
        console.log(chalk.gray('Status:'), operation.status);
        console.log(chalk.gray('Duration:'), `${operation.duration}ms`);
        
        if (operation.steps.length > 0) {
          console.log(chalk.cyan('\nSteps:'));
          for (const step of operation.steps) {
            const status = step.status === 'COMPLETED' 
              ? chalk.green('✅') 
              : step.status === 'FAILED' 
              ? chalk.red('❌') 
              : chalk.yellow('⏳');
            console.log(`${status} ${step.name}`);
          }
        }
      } else {
        const operations = await orchestrator.listOperations(undefined, 5);
        spinner.succeed('Operations loaded');
        
        if (operations.length === 0) {
          console.log(chalk.yellow('\nNo operations found'));
          return;
        }
        
        const tableData = [
          ['ID', 'Contract', 'Status', 'Started', 'Duration'],
          ...operations.map(op => [
            op.id.substring(0, 12) + '...',
            op.request.contractId,
            op.status,
            new Date(op.startTime).toLocaleString(),
            op.duration ? `${op.duration}ms` : 'In progress'
          ])
        ];
        
        console.log(chalk.cyan('\nRecent Operations:'));
        console.log(table(tableData));
      }
    } catch (error) {
      spinner.fail('Failed to load status');
      console.error(chalk.red('Error:'), error);
      process.exit(1);
    }
  });

/**
 * Cleanup command
 */
program
  .command('cleanup')
  .description('Clean up old snapshots and backups')
  .option('--max-age <days>', 'Maximum age in days', '30')
  .action(async (options) => {
    const spinner = ora('Cleaning up...').start();
    
    try {
      const orchestrator = await getOrchestrator();
      const maxAge = parseInt(options.maxAge) * 24 * 60 * 60 * 1000;
      
      const snapshotCount = await orchestrator.snapshotManager.cleanupSnapshots();
      const backupCount = await orchestrator.stateBackup.cleanupOldBackups(maxAge);
      
      spinner.succeed('Cleanup completed');
      
      console.log(chalk.green('\n✅ Cleanup Successful'));
      console.log(chalk.gray('Snapshots deleted:'), snapshotCount);
      console.log(chalk.gray('Backups deleted:'), backupCount);
    } catch (error) {
      spinner.fail('Cleanup failed');
      console.error(chalk.red('Error:'), error);
      process.exit(1);
    }
  });

/**
 * Config command
 */
program
  .command('config')
  .description('Show or edit rollback configuration')
  .option('-e, --edit', 'Edit configuration')
  .action(async (options) => {
    try {
      const configPath = path.join(process.cwd(), '.forge', 'rollback.config.yaml');
      
      if (options.edit) {
        // Create default config if it doesn't exist
        if (!(await fs.pathExists(configPath))) {
          await fs.ensureDir(path.dirname(configPath));
          await fs.writeFile(configPath, yaml.stringify(DEFAULT_CONFIG));
          console.log(chalk.green('✅ Configuration file created'));
        }
        
        console.log(chalk.cyan('Edit configuration at:'), configPath);
      } else {
        const config = await loadConfig();
        console.log(chalk.cyan('Current Configuration:'));
        console.log(yaml.stringify(config));
      }
    } catch (error) {
      console.error(chalk.red('Error:'), error);
      process.exit(1);
    }
  });

// Helper functions
async function loadContractState(contractId: string): Promise<any> {
  // Mock implementation - would load actual contract state
  return {
    contract: {
      id: contractId,
      version: '1.0.0',
      name: `Contract ${contractId}`
    },
    version: '1.0.0',
    hash: 'mock-hash',
    timestamp: Date.now(),
    dependencies: {},
    configuration: {},
    metrics: {},
    status: 'active'
  };
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

// Parse arguments
program.parse(process.argv);

// Show help if no arguments
if (!process.argv.slice(2).length) {
  program.outputHelp();
}
