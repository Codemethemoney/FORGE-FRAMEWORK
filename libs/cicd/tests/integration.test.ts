/**
 * @fileoverview Integration tests for CI/CD system
 * @module @forge/cicd/tests
 * @version 1.0.0
 */

import { describe, it, expect, beforeAll, afterAll, jest } from '@jest/globals';
import {
  PipelineOrchestrator,
  DeploymentOrchestrator,
  SecurityScanner,
  ArtifactManager,
  MetricsCollector,
  NotificationManager
} from '../src';
import {
  PipelineConfig,
  DeploymentConfig,
  PipelineStage,
  TriggerType,
  Environment,
  DeploymentStrategy,
  SecurityScanType
} from '../src/types';

describe('CI/CD Integration Tests', () => {
  let pipelineOrchestrator: PipelineOrchestrator;
  let deploymentOrchestrator: DeploymentOrchestrator;
  let securityScanner: SecurityScanner;
  let artifactManager: ArtifactManager;
  let metricsCollector: MetricsCollector;
  let notificationManager: NotificationManager;

  beforeAll(() => {
    pipelineOrchestrator = new PipelineOrchestrator();
    deploymentOrchestrator = new DeploymentOrchestrator();
    securityScanner = new SecurityScanner();
    artifactManager = new ArtifactManager({ basePath: './test-artifacts' });
    metricsCollector = new MetricsCollector();
    notificationManager = new NotificationManager();
  });

  afterAll(async () => {
    await pipelineOrchestrator.shutdown();
    await deploymentOrchestrator.shutdown();
    await artifactManager.shutdown();
    await metricsCollector.shutdown();
    await notificationManager.shutdown();
  });

  describe('Pipeline Orchestration', () => {
    it('should execute a complete pipeline', async () => {
      const config: PipelineConfig = {
        id: 'test-pipeline',
        name: 'Test Pipeline',
        trigger: TriggerType.MANUAL,
        stages: [
          PipelineStage.CHECKOUT,
          PipelineStage.BUILD,
          PipelineStage.TEST,
          PipelineStage.SCAN,
          PipelineStage.PACKAGE
        ],
        environment: {
          NODE_ENV: 'test'
        },
        timeout: 60000,
        retryPolicy: {
          maxRetries: 2,
          backoffMultiplier: 1.5,
          initialDelay: 1000
        }
      };

      await pipelineOrchestrator.registerPipeline(config);
      const context = await pipelineOrchestrator.executePipeline(
        'test-pipeline',
        TriggerType.MANUAL,
        'test-user'
      );

      expect(context.status).toBe('success');
      expect(context.stages.length).toBe(5);
      expect(context.pipelineId).toBe('test-pipeline');
    });

    it('should handle pipeline failure and retry', async () => {
      const config: PipelineConfig = {
        id: 'failing-pipeline',
        name: 'Failing Pipeline',
        trigger: TriggerType.MANUAL,
        stages: [PipelineStage.BUILD],
        environment: {
          FORCE_FAILURE: 'true'
        },
        retryPolicy: {
          maxRetries: 1,
          backoffMultiplier: 1,
          initialDelay: 100
        }
      };

      await pipelineOrchestrator.registerPipeline(config);
      
      await expect(
        pipelineOrchestrator.executePipeline(
          'failing-pipeline',
          TriggerType.MANUAL,
          'test-user'
        )
      ).rejects.toThrow();
    });

    it('should execute parallel stages', async () => {
      const config: PipelineConfig = {
        id: 'parallel-pipeline',
        name: 'Parallel Pipeline',
        trigger: TriggerType.MANUAL,
        stages: [
          PipelineStage.CHECKOUT,
          PipelineStage.BUILD
        ],
        parallel: [
          {
            name: 'parallel-group',
            stages: [PipelineStage.TEST, PipelineStage.SCAN]
          }
        ]
      };

      await pipelineOrchestrator.registerPipeline(config);
      const context = await pipelineOrchestrator.executePipeline(
        'parallel-pipeline',
        TriggerType.MANUAL,
        'test-user'
      );

      expect(context.status).toBe('success');
      // Verify parallel stages executed
      const testStage = context.stages.find(s => s.stage === PipelineStage.TEST);
      const scanStage = context.stages.find(s => s.stage === PipelineStage.SCAN);
      expect(testStage).toBeDefined();
      expect(scanStage).toBeDefined();
    });
  });

  describe('Deployment Orchestration', () => {
    it('should deploy with rolling strategy', async () => {
      const config: DeploymentConfig = {
        id: 'test-deployment',
        name: 'test-app',
        version: '1.0.0',
        strategy: DeploymentStrategy.ROLLING,
        environment: Environment.DEVELOPMENT,
        replicas: 3,
        target: {
          type: 'kubernetes',
          namespace: 'default'
        },
        healthCheck: {
          type: 'http',
          endpoint: 'localhost',
          port: 8080,
          path: '/health',
          interval: 5000,
          timeout: 2000
        }
      };

      const status = await deploymentOrchestrator.deploy(config);
      
      expect(status.status).toBe('success');
      expect(status.version).toBe('1.0.0');
      expect(status.environment).toBe(Environment.DEVELOPMENT);
    });

    it('should rollback deployment on failure', async () => {
      const config: DeploymentConfig = {
        id: 'rollback-test',
        name: 'test-app',
        version: '2.0.0',
        strategy: DeploymentStrategy.BLUE_GREEN,
        environment: Environment.STAGING,
        replicas: 2,
        target: {
          type: 'kubernetes',
          namespace: 'default'
        },
        rollback: {
          autoRollback: true,
          strategy: 'immediate'
        }
      };

      // Deploy v1.0.0 first
      await deploymentOrchestrator.deploy({
        ...config,
        version: '1.0.0',
        id: 'initial-deployment'
      });

      // Deploy v2.0.0 (simulated failure)
      config.healthCheck = {
        type: 'http',
        endpoint: 'invalid-endpoint',
        port: 8080,
        path: '/health'
      };

      await expect(deploymentOrchestrator.deploy(config)).rejects.toThrow();
      
      // Verify rollback occurred
      const deployments = deploymentOrchestrator.getDeployments(Environment.STAGING);
      const lastSuccessful = deployments.find(d => d.status === 'success');
      expect(lastSuccessful?.version).toBe('1.0.0');
    });

    it('should perform canary deployment', async () => {
      const config: DeploymentConfig = {
        id: 'canary-deployment',
        name: 'canary-app',
        version: '1.1.0',
        strategy: DeploymentStrategy.CANARY,
        environment: Environment.PRODUCTION,
        replicas: 10,
        target: {
          type: 'kubernetes',
          namespace: 'production'
        },
        canary: {
          initialPercentage: 10,
          incrementPercentage: 20,
          intervalMs: 1000,
          maxDuration: 10000,
          successThreshold: {
            errorRate: 1,
            latencyP99: 100,
            successRate: 99
          },
          autoPromote: true
        }
      };

      const status = await deploymentOrchestrator.deploy(config);
      
      expect(status.status).toBe('success');
      expect(status.metrics?.canaryPercentage).toBeDefined();
    });
  });

  describe('Security Scanning', () => {
    it('should run SAST scan', async () => {
      const result = await securityScanner.runScan(
        {
          type: SecurityScanType.SAST,
          enabled: true,
          threshold: {
            critical: 0,
            high: 5,
            medium: 10,
            low: 20
          }
        },
        './src'
      );

      expect(result).toBeDefined();
      expect(result.type).toBe(SecurityScanType.SAST);
      expect(result.summary).toBeDefined();
      expect(result.passed).toBeDefined();
    });

    it('should run SCA scan for dependencies', async () => {
      const result = await securityScanner.runScan(
        {
          type: SecurityScanType.SCA,
          enabled: true,
          tool: 'npm-audit'
        },
        '.'
      );

      expect(result).toBeDefined();
      expect(result.type).toBe(SecurityScanType.SCA);
      expect(result.vulnerabilities).toBeInstanceOf(Array);
    });

    it('should fail on threshold violation', async () => {
      await expect(
        securityScanner.runScan(
          {
            type: SecurityScanType.SECRET,
            enabled: true,
            threshold: {
              critical: 0,
              high: 0,
              medium: 0,
              low: 0,
              failOnViolation: true
            }
          },
          './test-data/with-secrets'
        )
      ).rejects.toThrow('vulnerabilities exceed threshold');
    });
  });

  describe('Artifact Management', () => {
    it('should store and retrieve artifacts', async () => {
      const testData = Buffer.from('test artifact content');
      
      const stored = await artifactManager.storeArtifact(
        {
          name: 'test-artifact.tar.gz',
          type: 'build',
          path: '/builds/test',
          compress: true
        },
        testData
      );

      expect(stored.id).toBeDefined();
      expect(stored.checksum).toBeDefined();

      const { artifact, data } = await artifactManager.retrieveArtifact(stored.id);
      
      expect(artifact.id).toBe(stored.id);
      expect(data.toString()).toBe(testData.toString());
    });

    it('should handle artifact compression', async () => {
      const largeData = Buffer.alloc(10000, 'test');
      
      const stored = await artifactManager.storeArtifact(
        {
          name: 'large-artifact.bin',
          type: 'build',
          path: '/builds/large',
          compress: true
        },
        largeData
      );

      expect(stored.size).toBeLessThan(largeData.length);
      expect(stored.metadata?.compressed).toBe(true);

      const { data } = await artifactManager.retrieveArtifact(stored.id);
      expect(data.length).toBe(largeData.length);
    });

    it('should cleanup expired artifacts', async () => {
      const expiredArtifact = await artifactManager.storeArtifact(
        {
          name: 'expired.txt',
          type: 'log',
          path: '/logs',
          retention: 0 // Expires immediately
        },
        Buffer.from('expired content')
      );

      const cleanupCount = await artifactManager.cleanup();
      expect(cleanupCount).toBeGreaterThan(0);

      await expect(
        artifactManager.retrieveArtifact(expiredArtifact.id)
      ).rejects.toThrow('expired');
    });
  });

  describe('Metrics Collection', () => {
    it('should record pipeline metrics', async () => {
      const context = {
        pipelineId: 'metrics-test',
        executionId: 'exec-123',
        status: 'success',
        trigger: TriggerType.PUSH,
        environment: Environment.DEVELOPMENT,
        startTime: new Date(Date.now() - 60000),
        endTime: new Date(),
        stages: [],
        artifacts: [],
        errors: [],
        metrics: {
          duration: 60000,
          stagesCompleted: 5,
          stagesFailed: 0
        }
      };

      await metricsCollector.recordPipelineMetrics(context as any);
      
      const metrics = await metricsCollector.getMetricsAsJSON();
      expect(metrics).toBeDefined();
      expect(metrics.length).toBeGreaterThan(0);
    });

    it('should record deployment metrics', async () => {
      const deployment = {
        deploymentId: 'deploy-123',
        status: 'success',
        environment: Environment.PRODUCTION,
        version: '1.0.0',
        startTime: new Date(Date.now() - 120000),
        endTime: new Date(),
        instances: [
          { id: 'i-1', status: 'running', health: 'healthy', version: '1.0.0', startTime: new Date() },
          { id: 'i-2', status: 'running', health: 'healthy', version: '1.0.0', startTime: new Date() }
        ],
        metrics: {
          deploymentTime: 120000,
          instancesDeployed: 2
        }
      };

      await metricsCollector.recordDeploymentMetrics(deployment as any);
      
      const metrics = await metricsCollector.getMetrics();
      expect(metrics).toContain('cicd_deployment_total');
      expect(metrics).toContain('cicd_deployment_duration_seconds');
    });
  });

  describe('End-to-End Workflow', () => {
    it('should execute complete CI/CD workflow', async () => {
      // 1. Register and execute pipeline
      const pipelineConfig: PipelineConfig = {
        id: 'e2e-pipeline',
        name: 'E2E Pipeline',
        trigger: TriggerType.PUSH,
        stages: [
          PipelineStage.CHECKOUT,
          PipelineStage.BUILD,
          PipelineStage.TEST,
          PipelineStage.SCAN,
          PipelineStage.PACKAGE,
          PipelineStage.DEPLOY
        ],
        environment: {
          NODE_ENV: 'production',
          BUILD_NUMBER: '42'
        }
      };

      await pipelineOrchestrator.registerPipeline(pipelineConfig);
      const pipelineContext = await pipelineOrchestrator.executePipeline(
        'e2e-pipeline',
        TriggerType.PUSH,
        'ci-system'
      );

      expect(pipelineContext.status).toBe('success');

      // 2. Store build artifact
      const buildArtifact = await artifactManager.storeArtifact(
        {
          name: `build-${pipelineContext.executionId}.tar.gz`,
          type: 'build',
          path: `/builds/${pipelineContext.executionId}`
        },
        Buffer.from('mock build output')
      );

      expect(buildArtifact.id).toBeDefined();

      // 3. Run security scan
      const scanResult = await securityScanner.runScan(
        {
          type: SecurityScanType.CONTAINER,
          enabled: true,
          threshold: {
            critical: 0,
            high: 2,
            medium: 5,
            low: 10
          }
        },
        `app:${pipelineContext.executionId}`
      );

      expect(scanResult.passed).toBe(true);

      // 4. Deploy application
      const deploymentConfig: DeploymentConfig = {
        id: `deploy-${pipelineContext.executionId}`,
        name: 'e2e-app',
        version: `1.0.${pipelineContext.executionId}`,
        strategy: DeploymentStrategy.BLUE_GREEN,
        environment: Environment.PRODUCTION,
        replicas: 3,
        target: {
          type: 'kubernetes',
          namespace: 'production',
          cluster: 'prod-cluster'
        },
        artifacts: [buildArtifact.id],
        healthCheck: {
          type: 'http',
          endpoint: 'app.example.com',
          port: 443,
          path: '/health',
          interval: 10000
        },
        rollback: {
          autoRollback: true,
          strategy: 'immediate'
        }
      };

      const deploymentStatus = await deploymentOrchestrator.deploy(deploymentConfig);
      
      expect(deploymentStatus.status).toBe('success');
      expect(deploymentStatus.version).toBe(`1.0.${pipelineContext.executionId}`);

      // 5. Record metrics
      await metricsCollector.recordPipelineMetrics(pipelineContext as any);
      await metricsCollector.recordDeploymentMetrics(deploymentStatus);
      await metricsCollector.recordSecurityMetrics(
        SecurityScanType.CONTAINER,
        {
          critical: scanResult.summary.critical,
          high: scanResult.summary.high,
          medium: scanResult.summary.medium,
          low: scanResult.summary.low
        },
        scanResult.duration
      );

      // 6. Verify complete workflow
      const allMetrics = await metricsCollector.getMetrics();
      expect(allMetrics).toContain('cicd_pipeline_total');
      expect(allMetrics).toContain('cicd_deployment_total');
      expect(allMetrics).toContain('cicd_security_scan_total');
    });
  });
});
