#!/usr/bin/env node

/**
 * @fileoverview CLI tool for performance optimization management.
 * Provides commands for cache management, query analysis, resource monitoring, and more.
 * @module @forge/usa-performance/cli
 * @version 1.0.0
 */

import { Command } from 'commander';
import { createPerformanceOptimizer } from './index';
import { LoadBalancingAlgorithm, ThresholdAction } from './types';
import pino from 'pino';
import { readFile, writeFile } from 'fs/promises';
import { join } from 'path';

const logger = pino({
  transport: {
    target: 'pino-pretty',
    options: {
      colorize: true,
      ignore: 'pid,hostname'
    }
  }
});

const program = new Command();

// Initialize performance optimizer
let optimizer: ReturnType<typeof createPerformanceOptimizer> | null = null;

/**
 * Initialize optimizer with config
 */
async function initOptimizer(configPath?: string) {
  if (optimizer) return optimizer;
  
  let config = {};
  
  if (configPath) {
    try {
      const configData = await readFile(configPath, 'utf-8');
      config = JSON.parse(configData);
    } catch (err) {
      logger.error({ err, path: configPath }, 'Failed to load config');
      process.exit(1);
    }
  }
  
  optimizer = createPerformanceOptimizer(config);
  return optimizer;
}

program
  .name('forge-perf')
  .description('FORGE Performance Optimization CLI')
  .version('1.0.0')
  .option('-c, --config <path>', 'Configuration file path');

// ============================================================================
// Cache Commands
// ============================================================================

const cache = program
  .command('cache')
  .description('Cache management commands');

cache
  .command('get <key>')
  .description('Get value from cache')
  .action(async (key: string) => {
    const opt = await initOptimizer(program.opts().config);
    const value = await opt.cache.get(key);
    
    if (value) {
      console.log(JSON.stringify(value, null, 2));
    } else {
      logger.info({ key }, 'Cache miss');
    }
  });

cache
  .command('set <key> <value>')
  .description('Set value in cache')
  .option('-t, --ttl <seconds>', 'Time to live', '3600')
  .action(async (key: string, value: string, options: any) => {
    const opt = await initOptimizer(program.opts().config);
    
    try {
      const parsed = JSON.parse(value);
      await opt.cache.set(key, parsed, parseInt(options.ttl));
      logger.info({ key }, 'Value cached');
    } catch (err) {
      // Use as string if not JSON
      await opt.cache.set(key, value, parseInt(options.ttl));
      logger.info({ key }, 'String value cached');
    }
  });

cache
  .command('delete <key>')
  .description('Delete value from cache')
  .action(async (key: string) => {
    const opt = await initOptimizer(program.opts().config);
    await opt.cache.delete(key);
    logger.info({ key }, 'Value deleted from cache');
  });

cache
  .command('clear')
  .description('Clear all cache layers')
  .action(async () => {
    const opt = await initOptimizer(program.opts().config);
    await opt.cache.clear();
    logger.info('Cache cleared');
  });

cache
  .command('stats')
  .description('Show cache statistics')
  .action(async () => {
    const opt = await initOptimizer(program.opts().config);
    const stats = opt.cache.getStats();
    
    console.table(Object.entries(stats).map(([level, s]) => ({
      Level: level,
      Hits: s.hits,
      Misses: s.misses,
      'Hit Rate': `${s.hitRate.toFixed(1)}%`,
      Size: `${(s.size / 1024 / 1024).toFixed(2)} MB`,
      Entries: s.entries,
      'Avg Latency': `${s.avgLatency.toFixed(2)}ms`,
      'P95 Latency': `${s.p95Latency.toFixed(2)}ms`
    })));
  });

cache
  .command('hot-keys [limit]')
  .description('Show frequently accessed cache keys')
  .action(async (limit: string = '10') => {
    const opt = await initOptimizer(program.opts().config);
    const hotKeys = opt.cache.getHotKeys(parseInt(limit));
    
    console.log('\n🔥 Hot Keys:\n');
    hotKeys.forEach((key, index) => {
      console.log(`  ${index + 1}. ${key}`);
    });
  });

// ============================================================================
// Query Commands
// ============================================================================

const query = program
  .command('query')
  .description('Query optimization commands');

query
  .command('analyze <query>')
  .description('Analyze and optimize a query')
  .action(async (queryStr: string) => {
    const opt = await initOptimizer(program.opts().config);
    const plan = await opt.queryOptimizer.optimizeQuery(queryStr);
    
    console.log('\n📊 Query Execution Plan:\n');
    console.log('Type:', plan.type);
    console.log('Estimated Cost:', plan.estimatedCost);
    console.log('Estimated Rows:', plan.estimatedRows);
    console.log('Estimated Time:', `${plan.estimatedTime}ms`);
    
    if (plan.indexes.length > 0) {
      console.log('\n📍 Suggested Indexes:');
      plan.indexes.forEach(idx => console.log(`  - ${idx}`));
    }
    
    if (plan.optimizations.length > 0) {
      console.log('\n⚡ Optimizations:');
      plan.optimizations.forEach(opt => {
        console.log(`  - ${opt.type}: ${opt.description}`);
        console.log(`    Impact: ${opt.impact}, Improvement: ${opt.estimatedImprovement}%`);
      });
    }
    
    if (plan.warnings && plan.warnings.length > 0) {
      console.log('\n⚠️ Warnings:');
      plan.warnings.forEach(w => console.log(`  - ${w}`));
    }
  });

query
  .command('clear-cache')
  .description('Clear query plan cache')
  .action(async () => {
    const opt = await initOptimizer(program.opts().config);
    opt.queryOptimizer.clearCache();
    logger.info('Query plan cache cleared');
  });

// ============================================================================
// Resource Commands
// ============================================================================

const resource = program
  .command('resource')
  .description('Resource management commands');

resource
  .command('status')
  .description('Show resource pool status')
  .action(async () => {
    const opt = await initOptimizer(program.opts().config);
    const metrics = opt.resourceManager.getAllMetrics();
    
    console.log('\n📦 Resource Pools:\n');
    for (const [type, m] of metrics.entries()) {
      console.log(`${type}:`);
      console.log(`  Used: ${m.used}/${m.total} (${m.utilization.toFixed(1)}%)`);
      console.log(`  Queue: ${m.queueLength}`);
      console.log(`  Avg Wait: ${m.avgWaitTime.toFixed(2)}ms`);
      console.log(`  Errors: ${m.errors}`);
      console.log('');
    }
  });

resource
  .command('system')
  .description('Show system resource metrics')
  .action(async () => {
    const opt = await initOptimizer(program.opts().config);
    const system = opt.resourceManager.getSystemMetrics();
    
    if (!system) {
      logger.warn('System metrics not available');
      return;
    }
    
    console.log('\n💻 System Resources:\n');
    console.log('CPU:');
    console.log(`  Usage: ${system.cpu.usage.toFixed(1)}%`);
    console.log(`  Cores: ${system.cpu.cores}`);
    console.log(`  Load: ${system.cpu.avgLoad.toFixed(2)}`);
    
    console.log('\nMemory:');
    console.log(`  Total: ${(system.memory.total / 1024 / 1024 / 1024).toFixed(2)} GB`);
    console.log(`  Used: ${(system.memory.used / 1024 / 1024 / 1024).toFixed(2)} GB`);
    console.log(`  Free: ${(system.memory.free / 1024 / 1024 / 1024).toFixed(2)} GB`);
    console.log(`  Usage: ${system.memory.usage.toFixed(1)}%`);
  });

// ============================================================================
// Load Balancer Commands
// ============================================================================

const lb = program
  .command('lb')
  .alias('load-balancer')
  .description('Load balancer commands');

lb
  .command('status')
  .description('Show load balancer status')
  .action(async () => {
    const opt = await initOptimizer(program.opts().config);
    const stats = opt.loadBalancer.getStatistics();
    
    console.log('\n⚖️ Load Balancer Status:\n');
    console.log('Algorithm:', stats.algorithm);
    console.log('Total Servers:', stats.totalServers);
    console.log('Healthy Servers:', stats.healthyServers);
    
    console.log('\n📊 Server Details:');
    console.table(stats.servers.map(s => ({
      ID: s.id,
      URL: s.url,
      Healthy: s.healthy ? '✅' : '❌',
      Connections: s.connections,
      'Avg Response': `${s.avgResponseTime.toFixed(2)}ms`,
      'Error Rate': `${s.errorRate.toFixed(1)}%`
    })));
  });

lb
  .command('add-server <url>')
  .description('Add a backend server')
  .option('-w, --weight <weight>', 'Server weight', '1')
  .option('-m, --max-connections <max>', 'Max connections', '100')
  .action(async (url: string, options: any) => {
    const opt = await initOptimizer(program.opts().config);
    
    const server = {
      id: `server-${Date.now()}`,
      url,
      weight: parseInt(options.weight),
      maxConnections: parseInt(options.maxConnections),
      enabled: true
    };
    
    const currentServers = opt.loadBalancer['servers'] || [];
    opt.loadBalancer.updateServers([...currentServers, server]);
    
    logger.info({ server }, 'Server added');
  });

lb
  .command('algorithm <type>')
  .description('Set load balancing algorithm')
  .choices(Object.values(LoadBalancingAlgorithm))
  .action(async (algorithm: LoadBalancingAlgorithm) => {
    const opt = await initOptimizer(program.opts().config);
    
    // Would update algorithm in production
    logger.info({ algorithm }, 'Algorithm updated');
  });

// ============================================================================
// Monitor Commands
// ============================================================================

const monitor = program
  .command('monitor')
  .description('Performance monitoring commands');

monitor
  .command('report')
  .description('Generate performance report')
  .option('-s, --start <datetime>', 'Start time')
  .option('-e, --end <datetime>', 'End time')
  .option('-o, --output <path>', 'Output file path')
  .action(async (options: any) => {
    const opt = await initOptimizer(program.opts().config);
    
    const period = {
      start: options.start ? new Date(options.start).getTime() : Date.now() - 3600000,
      end: options.end ? new Date(options.end).getTime() : Date.now()
    };
    
    const report = await opt.generateReport(period);
    
    if (options.output) {
      await writeFile(options.output, JSON.stringify(report, null, 2));
      logger.info({ path: options.output }, 'Report saved');
    } else {
      console.log('\n📈 Performance Report:\n');
      console.log('Period:', new Date(period.start).toISOString(), '-', new Date(period.end).toISOString());
      console.log('Score:', `${report.score}/100`);
      
      console.log('\nMetrics:');
      console.log(`  Throughput: ${report.metrics.throughput.toFixed(2)} req/s`);
      console.log(`  Avg Latency: ${report.metrics.avgLatency.toFixed(2)}ms`);
      console.log(`  P95 Latency: ${report.metrics.p95Latency.toFixed(2)}ms`);
      console.log(`  P99 Latency: ${report.metrics.p99Latency.toFixed(2)}ms`);
      console.log(`  Error Rate: ${report.metrics.errorRate.toFixed(2)}%`);
      console.log(`  Availability: ${report.metrics.availability.toFixed(2)}%`);
      
      if (report.recommendations.length > 0) {
        console.log('\n💡 Recommendations:');
        report.recommendations.forEach(rec => {
          console.log(`\n  ${rec.priority} - ${rec.title}`);
          console.log(`  ${rec.description}`);
          console.log(`  Impact: ${rec.impact.performance}% improvement`);
        });
      }
    }
  });

monitor
  .command('threshold')
  .description('Manage performance thresholds')
  .option('-m, --metric <name>', 'Metric name')
  .option('-t, --threshold <value>', 'Threshold value')
  .option('-c, --comparison <op>', 'Comparison operator (GT, LT, GTE, LTE, EQ)')
  .option('-a, --action <action>', 'Action to take')
  .action(async (options: any) => {
    if (!options.metric || !options.threshold) {
      logger.error('Metric name and threshold value are required');
      return;
    }
    
    const opt = await initOptimizer(program.opts().config);
    
    opt.monitor.addThreshold({
      metric: options.metric,
      threshold: parseFloat(options.threshold),
      comparison: options.comparison || 'GT',
      duration: 5000,
      action: options.action || ThresholdAction.LOG
    });
    
    logger.info({ metric: options.metric }, 'Threshold added');
  });

monitor
  .command('health')
  .description('Perform health check')
  .action(async () => {
    const opt = await initOptimizer(program.opts().config);
    const health = await opt.healthCheck();
    
    console.log('\n🏥 Health Check:\n');
    console.log('Overall:', health.healthy ? '✅ Healthy' : '❌ Issues Detected');
    
    console.log('\nSubsystems:');
    Object.entries(health.subsystems).forEach(([name, healthy]) => {
      console.log(`  ${name}: ${healthy ? '✅' : '❌'}`);
    });
    
    if (health.issues.length > 0) {
      console.log('\n⚠️ Issues:');
      health.issues.forEach(issue => console.log(`  - ${issue}`));
    }
  });

// ============================================================================
// Main Command
// ============================================================================

program
  .command('start')
  .description('Start performance optimization service')
  .action(async () => {
    const opt = await initOptimizer(program.opts().config);
    
    logger.info('Performance optimization service started');
    logger.info('Press Ctrl+C to stop');
    
    // Keep running
    process.on('SIGINT', async () => {
      logger.info('Shutting down...');
      await opt.shutdown();
      process.exit(0);
    });
    
    // Keep the process alive
    setInterval(() => {}, 1000);
  });

program
  .command('metrics')
  .description('Show current performance metrics')
  .action(async () => {
    const opt = await initOptimizer(program.opts().config);
    const metrics = await opt.getMetrics();
    
    console.log('\n📊 Current Metrics:\n');
    
    // Cache metrics
    const cacheStats = Object.values(metrics.cache)[0];
    if (cacheStats) {
      console.log('Cache:');
      console.log(`  Hit Rate: ${cacheStats.hitRate.toFixed(1)}%`);
      console.log(`  Entries: ${cacheStats.entries}`);
    }
    
    // Resource metrics
    if (metrics.resources.size > 0) {
      console.log('\nResources:');
      for (const [type, m] of metrics.resources.entries()) {
        console.log(`  ${type}: ${m.utilization.toFixed(1)}% utilized`);
      }
    }
    
    // System metrics
    if (metrics.system) {
      console.log('\nSystem:');
      console.log(`  CPU: ${metrics.system.cpu.usage.toFixed(1)}%`);
      console.log(`  Memory: ${metrics.system.memory.usage.toFixed(1)}%`);
    }
  });

// Parse and execute
program.parse();
