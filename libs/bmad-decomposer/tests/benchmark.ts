/**
 * Decomposition Engine Performance Benchmark
 * @module bmad-decomposer/tests/benchmark
 */

import { DecompositionEngine } from '../src/engine/decomposition-engine';
import {
  BMadTask,
  ComplexityLevel,
  TaskType,
  TaskStatus
} from '@forge/bmad-core';
import { v4 as uuidv4 } from 'uuid';

interface BenchmarkResult {
  testName: string;
  iterations: number;
  totalTime: number;
  avgTime: number;
  minTime: number;
  maxTime: number;
  tasksGenerated: number;
  memoryUsed: number;
  cacheHitRate: number;
}

class DecompositionBenchmark {
  private engine: DecompositionEngine;
  private results: BenchmarkResult[] = [];

  constructor() {
    this.engine = new DecompositionEngine({
      maxRecursionDepth: 10,
      enableCaching: true,
      cacheSize: 1000,
      enableValidation: true
    });
  }

  /**
   * Run all benchmarks
   */
  async runAll(): Promise<void> {
    console.log('🚀 Starting B-Mad Decomposition Engine Benchmarks\n');
    console.log('=' .repeat(80));

    await this.benchmarkSimpleDecomposition();
    await this.benchmarkComplexDecomposition();
    await this.benchmarkRecursiveDecomposition();
    await this.benchmarkParallelDecomposition();
    await this.benchmarkStrategyComparison();
    await this.benchmarkCachePerformance();
    await this.benchmarkMemoryUsage();

    this.printSummary();
  }

  /**
   * Benchmark simple task decomposition
   */
  private async benchmarkSimpleDecomposition(): Promise<void> {
    console.log('\n📊 Simple Decomposition Benchmark');
    console.log('-'.repeat(40));

    const iterations = 100;
    const times: number[] = [];
    let totalTasks = 0;

    for (let i = 0; i < iterations; i++) {
      const task = this.createSimpleTask();
      
      const start = performance.now();
      const result = await this.engine.decompose(task);
      const elapsed = performance.now() - start;
      
      times.push(elapsed);
      totalTasks += result.subtasks.length;
    }

    const result = this.calculateStats('Simple Decomposition', iterations, times, totalTasks);
    this.results.push(result);
    this.printResult(result);
  }

  /**
   * Benchmark complex task decomposition
   */
  private async benchmarkComplexDecomposition(): Promise<void> {
    console.log('\n📊 Complex Decomposition Benchmark');
    console.log('-'.repeat(40));

    const iterations = 50;
    const times: number[] = [];
    let totalTasks = 0;

    for (let i = 0; i < iterations; i++) {
      const task = this.createComplexTask();
      
      const start = performance.now();
      const result = await this.engine.decompose(task);
      const elapsed = performance.now() - start;
      
      times.push(elapsed);
      totalTasks += result.subtasks.length;
    }

    const result = this.calculateStats('Complex Decomposition', iterations, times, totalTasks);
    this.results.push(result);
    this.printResult(result);
  }

  /**
   * Benchmark deep recursive decomposition
   */
  private async benchmarkRecursiveDecomposition(): Promise<void> {
    console.log('\n📊 Recursive Decomposition Benchmark');
    console.log('-'.repeat(40));

    const iterations = 20;
    const times: number[] = [];
    let totalTasks = 0;

    for (let i = 0; i < iterations; i++) {
      const task = this.createRecursiveTask(5);
      
      const start = performance.now();
      const result = await this.engine.decompose(task);
      const elapsed = performance.now() - start;
      
      times.push(elapsed);
      totalTasks += result.subtasks.length;
    }

    const result = this.calculateStats('Recursive Decomposition', iterations, times, totalTasks);
    this.results.push(result);
    this.printResult(result);
  }

  /**
   * Benchmark parallel task decomposition
   */
  private async benchmarkParallelDecomposition(): Promise<void> {
    console.log('\n📊 Parallel Decomposition Benchmark');
    console.log('-'.repeat(40));

    const batchSize = 10;
    const iterations = 5;
    const times: number[] = [];
    let totalTasks = 0;

    for (let i = 0; i < iterations; i++) {
      const tasks = Array.from({ length: batchSize }, () => this.createComplexTask());
      
      const start = performance.now();
      const results = await Promise.all(
        tasks.map(task => this.engine.decompose(task))
      );
      const elapsed = performance.now() - start;
      
      times.push(elapsed / batchSize); // Average per task
      totalTasks += results.reduce((sum, r) => sum + r.subtasks.length, 0);
    }

    const result = this.calculateStats('Parallel Decomposition', iterations * batchSize, times, totalTasks);
    this.results.push(result);
    this.printResult(result);
  }

  /**
   * Benchmark different strategies
   */
  private async benchmarkStrategyComparison(): Promise<void> {
    console.log('\n📊 Strategy Comparison Benchmark');
    console.log('-'.repeat(40));

    const strategies = ['functional', 'temporal', 'data-driven', 'complexity-based', 'risk-based', 'domain-specific'];
    const iterations = 20;

    for (const strategy of strategies) {
      const times: number[] = [];
      let totalTasks = 0;

      for (let i = 0; i < iterations; i++) {
        const task = this.createTaskForStrategy(strategy);
        
        const start = performance.now();
        const result = await this.engine.decompose(task, strategy);
        const elapsed = performance.now() - start;
        
        times.push(elapsed);
        totalTasks += result.subtasks.length;
      }

      const result = this.calculateStats(`Strategy: ${strategy}`, iterations, times, totalTasks);
      console.log(`  ${strategy}: ${result.avgTime.toFixed(2)}ms avg, ${result.tasksGenerated} tasks`);
    }
  }

  /**
   * Benchmark cache performance
   */
  private async benchmarkCachePerformance(): Promise<void> {
    console.log('\n📊 Cache Performance Benchmark');
    console.log('-'.repeat(40));

    const task = this.createComplexTask();
    const iterations = 100;
    const times: number[] = [];

    // First run - no cache
    const coldStart = performance.now();
    await this.engine.decompose(task);
    const coldTime = performance.now() - coldStart;

    // Subsequent runs - with cache
    for (let i = 0; i < iterations; i++) {
      const start = performance.now();
      await this.engine.decompose(task);
      times.push(performance.now() - start);
    }

    const avgCachedTime = times.reduce((sum, t) => sum + t, 0) / times.length;
    const speedup = coldTime / avgCachedTime;

    console.log(`  Cold start: ${coldTime.toFixed(2)}ms`);
    console.log(`  Cached avg: ${avgCachedTime.toFixed(2)}ms`);
    console.log(`  Speedup: ${speedup.toFixed(2)}x`);
    console.log(`  Cache hit rate: ${(this.engine.getMetrics().cacheHitRate * 100).toFixed(1)}%`);
  }

  /**
   * Benchmark memory usage
   */
  private async benchmarkMemoryUsage(): Promise<void> {
    console.log('\n📊 Memory Usage Benchmark');
    console.log('-'.repeat(40));

    const initialMemory = process.memoryUsage().heapUsed / 1024 / 1024;
    const taskCounts = [10, 50, 100, 200];

    for (const count of taskCounts) {
      this.engine.reset(); // Clear cache
      
      const tasks = Array.from({ length: count }, () => this.createSimpleTask());
      
      for (const task of tasks) {
        await this.engine.decompose(task);
      }

      const currentMemory = process.memoryUsage().heapUsed / 1024 / 1024;
      const memoryUsed = currentMemory - initialMemory;

      console.log(`  ${count} tasks: ${memoryUsed.toFixed(2)}MB (${(memoryUsed / count).toFixed(2)}MB per task)`);
    }
  }

  /**
   * Create a simple task
   */
  private createSimpleTask(): BMadTask {
    return {
      id: uuidv4(),
      parentId: undefined,
      level: 0,
      type: TaskType.COMPOSITE,
      name: 'Simple Task',
      description: 'A simple task for benchmarking',
      complexity: ComplexityLevel.SIMPLE,
      dependencies: [],
      children: [],
      metadata: {
        createdAt: Date.now(),
        updatedAt: Date.now(),
        createdBy: 'benchmark',
        version: '1.0.0',
        tags: ['benchmark', 'simple'],
        priority: 5,
        estimatedDuration: 3600,
        resourceRequirements: {
          cpu: 1,
          memory: 512,
          disk: 1024,
          network: 10
        }
      },
      status: TaskStatus.PENDING,
      confidence: 0.9
    };
  }

  /**
   * Create a complex task
   */
  private createComplexTask(): BMadTask {
    return {
      ...this.createSimpleTask(),
      name: 'Complex Task',
      description: 'Build a distributed microservices architecture with real-time data processing, machine learning models, and blockchain integration',
      complexity: ComplexityLevel.VERY_COMPLEX,
      metadata: {
        ...this.createSimpleTask().metadata,
        estimatedDuration: 86400,
        tags: ['benchmark', 'complex', 'distributed', 'ml', 'blockchain']
      }
    };
  }

  /**
   * Create a recursive task
   */
  private createRecursiveTask(depth: number): BMadTask {
    const task = this.createComplexTask();
    task.name = `Recursive Task (depth ${depth})`;
    task.metadata.tags.push(`depth-${depth}`);
    return task;
  }

  /**
   * Create task optimized for specific strategy
   */
  private createTaskForStrategy(strategy: string): BMadTask {
    const base = this.createSimpleTask();

    switch (strategy) {
      case 'functional':
        base.description = 'Create update delete fetch process validate transform data';
        break;
      case 'temporal':
        base.metadata.estimatedDuration = 86400;
        base.description = 'Multi-phase project with planning, implementation, and deployment';
        break;
      case 'data-driven':
        base.description = 'ETL pipeline to process CSV data from database to API';
        break;
      case 'complexity-based':
        base.complexity = ComplexityLevel.VERY_COMPLEX;
        base.description = 'Distributed concurrent microservice with real-time processing';
        break;
      case 'risk-based':
        base.description = 'Migrate critical production database with sensitive customer PII data';
        break;
      case 'domain-specific':
        base.description = 'Build web app with React frontend and Node.js API';
        break;
    }

    return base;
  }

  /**
   * Calculate statistics
   */
  private calculateStats(
    testName: string,
    iterations: number,
    times: number[],
    totalTasks: number
  ): BenchmarkResult {
    const totalTime = times.reduce((sum, t) => sum + t, 0);
    const avgTime = totalTime / iterations;
    const minTime = Math.min(...times);
    const maxTime = Math.max(...times);
    const memoryUsed = process.memoryUsage().heapUsed / 1024 / 1024;
    const cacheHitRate = this.engine.getMetrics().cacheHitRate;

    return {
      testName,
      iterations,
      totalTime,
      avgTime,
      minTime,
      maxTime,
      tasksGenerated: totalTasks,
      memoryUsed,
      cacheHitRate
    };
  }

  /**
   * Print benchmark result
   */
  private printResult(result: BenchmarkResult): void {
    console.log(`  Iterations: ${result.iterations}`);
    console.log(`  Avg time: ${result.avgTime.toFixed(2)}ms`);
    console.log(`  Min time: ${result.minTime.toFixed(2)}ms`);
    console.log(`  Max time: ${result.maxTime.toFixed(2)}ms`);
    console.log(`  Tasks generated: ${result.tasksGenerated}`);
    console.log(`  Avg tasks/decomposition: ${(result.tasksGenerated / result.iterations).toFixed(1)}`);
    console.log(`  Memory used: ${result.memoryUsed.toFixed(2)}MB`);
    console.log(`  Cache hit rate: ${(result.cacheHitRate * 100).toFixed(1)}%`);
  }

  /**
   * Print summary of all benchmarks
   */
  private printSummary(): void {
    console.log('\n' + '='.repeat(80));
    console.log('📈 BENCHMARK SUMMARY');
    console.log('='.repeat(80));

    const table: any[][] = [
      ['Test', 'Iterations', 'Avg Time (ms)', 'Tasks/Decomp', 'Memory (MB)']
    ];

    for (const result of this.results) {
      table.push([
        result.testName,
        result.iterations,
        result.avgTime.toFixed(2),
        (result.tasksGenerated / result.iterations).toFixed(1),
        result.memoryUsed.toFixed(2)
      ]);
    }

    console.table(table);

    // Performance assessment
    const avgTime = this.results.reduce((sum, r) => sum + r.avgTime, 0) / this.results.length;
    const totalMemory = Math.max(...this.results.map(r => r.memoryUsed));

    console.log('\n🎯 Performance Assessment:');
    if (avgTime < 50) {
      console.log('  ✅ Excellent decomposition speed (<50ms average)');
    } else if (avgTime < 100) {
      console.log('  ✅ Good decomposition speed (<100ms average)');
    } else {
      console.log('  ⚠️  Decomposition speed needs optimization (>100ms average)');
    }

    if (totalMemory < 100) {
      console.log('  ✅ Excellent memory efficiency (<100MB)');
    } else if (totalMemory < 512) {
      console.log('  ✅ Acceptable memory usage (<512MB)');
    } else {
      console.log('  ⚠️  High memory usage (>512MB)');
    }

    console.log('\n✨ Benchmark complete!');
  }
}

// Run benchmarks
if (require.main === module) {
  const benchmark = new DecompositionBenchmark();
  benchmark.runAll().catch(console.error);
}

export { DecompositionBenchmark };
