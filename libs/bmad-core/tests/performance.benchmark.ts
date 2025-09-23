/**
 * B-Mad Core Performance Benchmarks
 * @module bmad-core/tests
 * @description Performance validation for B-Mad Core Framework
 */

import { BMadCore, TaskType, ComplexityLevel, TaskStatus } from '../src';

/**
 * Performance benchmark runner
 */
class PerformanceBenchmark {
  private bmad: BMadCore;
  private results: Map<string, number[]> = new Map();

  constructor() {
    this.bmad = BMadCore.getInstance();
  }

  async setup(): Promise<void> {
    await this.bmad.initialize({
      recursion: {
        maxDepth: 10,
        maxBreadth: 100,
        timeoutMs: 60000,
        memoryLimitMB: 500
      }
    });
  }

  async teardown(): Promise<void> {
    await this.bmad.shutdown();
  }

  /**
   * Benchmark task creation
   */
  async benchmarkTaskCreation(iterations: number = 1000): Promise<void> {
    console.log(`\nBenchmarking task creation (${iterations} iterations)...`);
    const times: number[] = [];

    for (let i = 0; i < iterations; i++) {
      const start = performance.now();
      
      await this.bmad.createTask({
        name: `Benchmark Task ${i}`,
        description: `Performance test task ${i}`,
        type: TaskType.ATOMIC,
        complexity: ComplexityLevel.SIMPLE
      });
      
      const duration = performance.now() - start;
      times.push(duration);
    }

    this.results.set('task_creation', times);
    this.printStats('Task Creation', times, 10);
  }

  /**
   * Benchmark state transitions
   */
  async benchmarkStateTransitions(iterations: number = 500): Promise<void> {
    console.log(`\nBenchmarking state transitions (${iterations} iterations)...`);
    const times: number[] = [];

    // Create tasks first
    const tasks = [];
    for (let i = 0; i < iterations; i++) {
      const task = await this.bmad.createTask({
        name: `Transition Task ${i}`,
        description: `State transition test ${i}`
      });
      tasks.push(task);
    }

    // Benchmark transitions
    for (const task of tasks) {
      const start = performance.now();
      
      await this.bmad.transitionTask(task.id, TaskStatus.DECOMPOSING);
      
      const duration = performance.now() - start;
      times.push(duration);
    }

    this.results.set('state_transition', times);
    this.printStats('State Transition', times, 5);
  }

  /**
   * Benchmark event propagation
   */
  async benchmarkEventPropagation(iterations: number = 1000): Promise<void> {
    console.log(`\nBenchmarking event propagation (${iterations} iterations)...`);
    const times: number[] = [];
    let eventReceived = false;

    // Subscribe to events
    this.bmad.events.subscribe('test.event' as any, () => {
      eventReceived = true;
    });

    for (let i = 0; i < iterations; i++) {
      eventReceived = false;
      const start = performance.now();
      
      this.bmad.events.emitEvent(
        'test.event' as any,
        'Benchmark',
        { iteration: i }
      );
      
      // Wait for event to be received
      while (!eventReceived) {
        await new Promise(resolve => setImmediate(resolve));
      }
      
      const duration = performance.now() - start;
      times.push(duration);
    }

    this.results.set('event_propagation', times);
    this.printStats('Event Propagation', times, 2);
  }

  /**
   * Benchmark concurrent operations
   */
  async benchmarkConcurrentOperations(concurrency: number = 100): Promise<void> {
    console.log(`\nBenchmarking concurrent operations (${concurrency} concurrent tasks)...`);
    
    const start = performance.now();
    
    const promises = [];
    for (let i = 0; i < concurrency; i++) {
      promises.push(
        this.bmad.createTask({
          name: `Concurrent Task ${i}`,
          description: `Concurrent test ${i}`
        })
      );
    }
    
    await Promise.all(promises);
    
    const duration = performance.now() - start;
    const avgPerTask = duration / concurrency;
    
    console.log(`Total time: ${duration.toFixed(2)}ms`);
    console.log(`Average per task: ${avgPerTask.toFixed(2)}ms`);
    console.log(`Throughput: ${(concurrency / (duration / 1000)).toFixed(2)} tasks/second`);
  }

  /**
   * Benchmark memory usage
   */
  async benchmarkMemoryUsage(): Promise<void> {
    console.log('\nBenchmarking memory usage...');
    
    const initialMemory = process.memoryUsage().heapUsed / 1024 / 1024;
    console.log(`Initial memory: ${initialMemory.toFixed(2)}MB`);
    
    // Create many tasks
    const taskCount = 10000;
    console.log(`Creating ${taskCount} tasks...`);
    
    for (let i = 0; i < taskCount; i++) {
      await this.bmad.createTask({
        name: `Memory Task ${i}`,
        description: `Memory test ${i}`
      });
    }
    
    const finalMemory = process.memoryUsage().heapUsed / 1024 / 1024;
    const memoryIncrease = finalMemory - initialMemory;
    
    console.log(`Final memory: ${finalMemory.toFixed(2)}MB`);
    console.log(`Memory increase: ${memoryIncrease.toFixed(2)}MB`);
    console.log(`Memory per task: ${((memoryIncrease * 1024) / taskCount).toFixed(2)}KB`);
    
    // Check against threshold
    if (finalMemory < 50) {
      console.log('✅ Memory usage under 50MB threshold');
    } else {
      console.log('❌ Memory usage exceeds 50MB threshold');
    }
  }

  /**
   * Benchmark recursion depth
   */
  async benchmarkRecursionDepth(): Promise<void> {
    console.log('\nBenchmarking recursion depth...');
    
    let currentTask = await this.bmad.createTask({
      name: 'Root Task',
      description: 'Recursion test root'
    });
    
    let depth = 0;
    const maxDepth = 10;
    
    try {
      for (depth = 1; depth <= maxDepth; depth++) {
        const start = performance.now();
        
        currentTask = await this.bmad.createTask({
          name: `Level ${depth} Task`,
          description: `Recursion level ${depth}`,
          parentId: currentTask.id
        });
        
        const duration = performance.now() - start;
        console.log(`Level ${depth}: ${duration.toFixed(2)}ms`);
      }
      
      console.log(`✅ Successfully created ${depth - 1} levels of recursion`);
    } catch (error) {
      console.log(`❌ Failed at depth ${depth}: ${error}`);
    }
  }

  /**
   * Run all benchmarks
   */
  async runAll(): Promise<void> {
    console.log('='.repeat(60));
    console.log('B-Mad Core Performance Benchmarks');
    console.log('='.repeat(60));
    
    await this.setup();
    
    try {
      await this.benchmarkTaskCreation(1000);
      await this.benchmarkStateTransitions(500);
      await this.benchmarkEventPropagation(1000);
      await this.benchmarkConcurrentOperations(100);
      await this.benchmarkMemoryUsage();
      await this.benchmarkRecursionDepth();
      
      this.printSummary();
    } finally {
      await this.teardown();
    }
  }

  /**
   * Print statistics for benchmark
   */
  private printStats(name: string, times: number[], threshold: number): void {
    times.sort((a, b) => a - b);
    
    const min = times[0];
    const max = times[times.length - 1];
    const avg = times.reduce((a, b) => a + b, 0) / times.length;
    const p50 = times[Math.floor(times.length * 0.5)];
    const p95 = times[Math.floor(times.length * 0.95)];
    const p99 = times[Math.floor(times.length * 0.99)];
    
    console.log(`\n${name} Results:`);
    console.log(`  Min: ${min.toFixed(3)}ms`);
    console.log(`  Max: ${max.toFixed(3)}ms`);
    console.log(`  Avg: ${avg.toFixed(3)}ms`);
    console.log(`  P50: ${p50.toFixed(3)}ms`);
    console.log(`  P95: ${p95.toFixed(3)}ms`);
    console.log(`  P99: ${p99.toFixed(3)}ms`);
    
    // Check against threshold
    if (p99 < threshold) {
      console.log(`  ✅ P99 < ${threshold}ms threshold`);
    } else {
      console.log(`  ❌ P99 > ${threshold}ms threshold`);
    }
  }

  /**
   * Print overall summary
   */
  private printSummary(): void {
    console.log('\n' + '='.repeat(60));
    console.log('Performance Summary');
    console.log('='.repeat(60));
    
    const thresholds = new Map([
      ['task_creation', 10],
      ['state_transition', 5],
      ['event_propagation', 2]
    ]);
    
    let allPassed = true;
    
    for (const [metric, threshold] of thresholds) {
      const times = this.results.get(metric);
      if (times) {
        const p99 = times.sort((a, b) => a - b)[Math.floor(times.length * 0.99)];
        const passed = p99 < threshold;
        allPassed = allPassed && passed;
        
        console.log(`${metric}: ${passed ? '✅' : '❌'} P99=${p99.toFixed(3)}ms (threshold=${threshold}ms)`);
      }
    }
    
    console.log('\n' + (allPassed ? '✅ All performance requirements met!' : '❌ Some performance requirements not met'));
  }
}

// Run benchmarks if executed directly
if (require.main === module) {
  const benchmark = new PerformanceBenchmark();
  benchmark.runAll().catch(console.error);
}

export { PerformanceBenchmark };