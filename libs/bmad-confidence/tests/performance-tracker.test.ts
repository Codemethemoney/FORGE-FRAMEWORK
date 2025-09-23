/**
 * Tests for Performance Tracker
 */

import { PerformanceTracker } from '../src/history/performance-tracker';
import { ConfidenceScore } from '../src/types/confidence-types';

describe('PerformanceTracker', () => {
  let tracker: PerformanceTracker;

  beforeEach(() => {
    tracker = new PerformanceTracker({
      maxSnapshots: 100,
      trendWindow: 10,
    });
  });

  describe('recordPrediction', () => {
    it('should record a prediction', () => {
      tracker.recordPrediction('task-1', 'execution', 0.75);
      
      const snapshots = tracker.getSnapshots();
      expect(snapshots).toHaveLength(1);
      expect(snapshots[0].taskId).toBe('task-1');
      expect(snapshots[0].predicted).toBe(0.75);
    });

    it('should limit snapshots to maxSnapshots', () => {
      const smallTracker = new PerformanceTracker({ maxSnapshots: 5 });
      
      for (let i = 0; i < 10; i++) {
        smallTracker.recordPrediction(`task-${i}`, 'execution', 0.5);
      }
      
      const snapshots = smallTracker.getSnapshots();
      expect(snapshots).toHaveLength(5);
      expect(snapshots[0].taskId).toBe('task-5'); // Oldest should be removed
    });
  });

  describe('updateActual', () => {
    it('should update actual result and calculate error', () => {
      tracker.recordPrediction('task-1', 'execution', 0.75);
      tracker.updateActual('task-1', 0.8);
      
      const snapshots = tracker.getSnapshots();
      expect(snapshots[0].actual).toBe(0.8);
      expect(snapshots[0].error).toBeCloseTo(0.05, 2);
    });

    it('should not update non-existent task', () => {
      tracker.updateActual('non-existent', 0.8);
      const snapshots = tracker.getSnapshots();
      expect(snapshots).toHaveLength(0);
    });
  });

  describe('calculateMetrics', () => {
    beforeEach(() => {
      // Add test data
      const testData = [
        { predicted: 0.7, actual: 0.8 },
        { predicted: 0.6, actual: 0.5 },
        { predicted: 0.8, actual: 0.9 },
        { predicted: 0.4, actual: 0.3 },
        { predicted: 0.9, actual: 0.95 },
      ];
      
      testData.forEach((data, i) => {
        tracker.recordPrediction(`task-${i}`, 'execution', data.predicted);
        tracker.updateActual(`task-${i}`, data.actual);
      });
    });

    it('should calculate performance metrics', () => {
      const metrics = tracker.calculateMetrics();
      
      expect(metrics.accuracy).toBeGreaterThan(0);
      expect(metrics.precision).toBeGreaterThan(0);
      expect(metrics.recall).toBeGreaterThan(0);
      expect(metrics.f1Score).toBeGreaterThan(0);
      expect(metrics.mae).toBeGreaterThan(0);
      expect(metrics.mse).toBeGreaterThan(0);
    });

    it('should calculate metrics for specific task type', () => {
      tracker.recordPrediction('task-x', 'validation', 0.85);
      tracker.updateActual('task-x', 0.9);
      
      const metrics = tracker.calculateMetrics('validation');
      expect(metrics.mae).toBeCloseTo(0.05, 2);
    });

    it('should return default metrics for empty data', () => {
      const emptyTracker = new PerformanceTracker();
      const metrics = emptyTracker.calculateMetrics();
      
      expect(metrics.accuracy).toBe(0);
      expect(metrics.mse).toBe(1);
      expect(metrics.mae).toBe(0.5);
    });
  });

  describe('generateReport', () => {
    beforeEach(() => {
      // Add varied test data
      const now = Date.now();
      for (let i = 0; i < 20; i++) {
        const predicted = 0.5 + Math.random() * 0.4;
        const actual = predicted + (Math.random() - 0.5) * 0.2;
        
        tracker.recordPrediction(
          `task-${i}`,
          i % 2 === 0 ? 'execution' : 'validation',
          predicted
        );
        tracker.updateActual(`task-${i}`, Math.max(0, Math.min(1, actual)));
      }
    });

    it('should generate comprehensive report', () => {
      const report = tracker.generateReport();
      
      expect(report.totalPredictions).toBe(20);
      expect(report.metrics).toBeDefined();
      expect(report.byTaskType.size).toBeGreaterThan(0);
      expect(report.trends).toBeDefined();
      expect(report.issues).toBeDefined();
      expect(report.recommendations).toBeDefined();
    });

    it('should identify issues', () => {
      // Add some poor predictions
      for (let i = 0; i < 5; i++) {
        tracker.recordPrediction(`bad-${i}`, 'execution', 0.9);
        tracker.updateActual(`bad-${i}`, 0.3);
      }
      
      const report = tracker.generateReport();
      expect(report.issues.length).toBeGreaterThan(0);
    });

    it('should generate recommendations', () => {
      const report = tracker.generateReport();
      expect(report.recommendations).toBeInstanceOf(Array);
      expect(report.recommendations.length).toBeGreaterThan(0);
    });
  });

  describe('getTrend', () => {
    beforeEach(() => {
      // Add trending data
      const now = Date.now();
      for (let i = 0; i < 20; i++) {
        const predicted = 0.5 + i * 0.02; // Increasing trend
        tracker.recordPrediction(`task-${i}`, 'execution', predicted);
        tracker.updateActual(`task-${i}`, predicted + 0.05);
      }
    });

    it('should calculate accuracy trend', () => {
      const trend = tracker.getTrend('accuracy', 10);
      
      expect(trend.period).toBe('hourly');
      expect(trend.data).toBeDefined();
      expect(trend.statistics).toBeDefined();
      expect(trend.statistics.mean).toBeGreaterThan(0);
    });

    it('should calculate error trend', () => {
      const trend = tracker.getTrend('error', 10);
      
      expect(trend.statistics.mean).toBeGreaterThan(0);
      expect(trend.statistics.min).toBeGreaterThanOrEqual(0);
    });

    it('should calculate confidence trend', () => {
      const trend = tracker.getTrend('confidence', 10);
      
      expect(trend.statistics.mean).toBeGreaterThan(0.5);
      expect(trend.statistics.trend).toBeDefined();
    });
  });

  describe('cleanup', () => {
    it('should remove old snapshots', () => {
      const now = Date.now();
      const old = now - 40 * 24 * 60 * 60 * 1000; // 40 days ago
      
      // Add old data
      for (let i = 0; i < 5; i++) {
        tracker.recordPrediction(`old-${i}`, 'execution', 0.5);
      }
      
      // Manually set timestamp to old
      const snapshots = tracker.getSnapshots();
      snapshots.forEach(s => s.timestamp = old);
      
      // Add new data
      for (let i = 0; i < 5; i++) {
        tracker.recordPrediction(`new-${i}`, 'execution', 0.7);
      }
      
      const removed = tracker.cleanup();
      expect(removed).toBe(5);
      expect(tracker.getSnapshots()).toHaveLength(5);
    });
  });

  describe('getStatistics', () => {
    it('should return monitoring statistics', () => {
      for (let i = 0; i < 10; i++) {
        tracker.recordPrediction(`task-${i}`, 'execution', 0.5 + i * 0.05);
        if (i % 2 === 0) {
          tracker.updateActual(`task-${i}`, 0.6);
        }
      }
      
      const stats = tracker.getStatistics();
      
      expect(stats.uptime).toBeGreaterThan(0);
      expect(stats.tasksMonitored).toBe(10);
      expect(stats.samplesCollected).toBe(10);
    });
  });
});
