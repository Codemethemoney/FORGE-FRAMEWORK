/**
 * @fileoverview Main observability manager that integrates all components
 * @module @forge/observability
 */

import { EventEmitter } from 'events';
import { 
  MetricsCollectorBase, 
  SystemMetricsCollector, 
  ForgeMetricsCollector 
} from './metrics/collector';
import { PrometheusExporter, createPrometheusEndpoint } from './metrics/prometheus';
import { DistributedTracing } from './tracing/distributed';
import { StructuredLogger, LogLevel } from './logging/structured';
import { 
  SLAMonitor, 
  SlackAlertChannel, 
  EmailAlertChannel,
  PagerDutyAlertChannel,
  WebhookAlertChannel
} from './sla/monitor';

export interface ObservabilityConfig {
  serviceName: string;
  environment: string;
  metrics?: {
    enabled: boolean;
    prometheus?: {
      port: number;
      path: string;
    };
    collectors?: string[];
  };
  tracing?: {
    enabled: boolean;
    samplingRatio: number;
    jaeger?: {
      endpoint: string;
    };
    otlp?: {
      endpoint: string;
    };
  };
  logging?: {
    enabled: boolean;
    level: LogLevel;
    elasticsearch?: {
      endpoint: string;
      index: string;
    };
  };
  sla?: {
    enabled: boolean;
    targets: Array<{
      name: string;
      metric: string;
      target: number;
      window: number;
      calculationType: 'availability' | 'latency' | 'error_rate' | 'throughput';
    }>;
  };
  alerting?: {
    slack?: {
      webhookUrl: string;
      channel: string;
    };
    email?: {
      smtp: {
        host: string;
        port: number;
        auth: {
          user: string;
          pass: string;
        };
      };
      from: string;
      to: string[];
    };
    pagerduty?: {
      integrationKey: string;
    };
    webhooks?: Array<{
      name: string;
      url: string;
      headers?: Record<string, string>;
    }>;
  };
}

export interface HealthCheckResult {
  service: string;
  status: 'healthy' | 'degraded' | 'unhealthy';
  checks: Array<{
    name: string;
    status: 'pass' | 'fail';
    duration?: number;
    message?: string;
  }>;
  timestamp: Date;
}

export class ObservabilityManager extends EventEmitter {
  private config: ObservabilityConfig;
  private metricsCollectors: Map<string, MetricsCollectorBase> = new Map();
  private prometheusExporter?: PrometheusExporter;
  private tracing?: DistributedTracing;
  private logger?: StructuredLogger;
  private slaMonitor?: SLAMonitor;
  private healthChecks: Map<string, () => Promise<HealthCheckResult>> = new Map();
  private initialized = false;

  constructor(config: ObservabilityConfig) {
    super();
    this.config = config;
  }

  /**
   * Initialize all observability components
   */
  async initialize(): Promise<void> {
    if (this.initialized) {
      return;
    }

    // Initialize metrics
    if (this.config.metrics?.enabled) {
      await this.initializeMetrics();
    }

    // Initialize tracing
    if (this.config.tracing?.enabled) {
      await this.initializeTracing();
    }

    // Initialize logging
    if (this.config.logging?.enabled) {
      await this.initializeLogging();
    }

    // Initialize SLA monitoring
    if (this.config.sla?.enabled) {
      await this.initializeSLA();
    }

    // Initialize alerting
    if (this.config.alerting) {
      await this.initializeAlerting();
    }

    this.initialized = true;
    this.emit('initialized');
  }

  /**
   * Initialize metrics collection
   */
  private async initializeMetrics(): Promise<void> {
    // Create Prometheus exporter
    this.prometheusExporter = new PrometheusExporter({
      prefix: 'forge',
      defaultLabels: {
        service: this.config.serviceName,
        environment: this.config.environment
      },
      includeDefaultMetrics: true
    });

    // Create collectors
    const systemCollector = new SystemMetricsCollector();
    const forgeCollector = new ForgeMetricsCollector();
    
    this.metricsCollectors.set('system', systemCollector);
    this.metricsCollectors.set('forge', forgeCollector);

    // Register metrics with Prometheus
    for (const collector of this.metricsCollectors.values()) {
      const configs = collector.getMetricConfig();
      for (const config of configs) {
        this.prometheusExporter.registerMetric(
          config.name,
          config.type,
          config.description,
          config.labels
        );
      }
    }

    // Set up metric export
    for (const collector of this.metricsCollectors.values()) {
      collector.on('flush', async () => {
        const metrics = await collector.collect();
        const metricsMap = new Map<string, any[]>();
        
        for (const [name, value] of metrics) {
          metricsMap.set(name, [value]);
        }
        
        await this.prometheusExporter.export(metricsMap);
      });
    }

    // Create Prometheus endpoint
    if (this.config.metrics.prometheus) {
      createPrometheusEndpoint(this.prometheusExporter, {
        port: this.config.metrics.prometheus.port,
        path: this.config.metrics.prometheus.path
      });
    }
  }

  /**
   * Initialize distributed tracing
   */
  private async initializeTracing(): Promise<void> {
    this.tracing = new DistributedTracing({
      serviceName: this.config.serviceName,
      environment: this.config.environment,
      samplingRatio: this.config.tracing?.samplingRatio || 0.1,
      exporters: {
        console: this.config.environment === 'development',
        jaeger: this.config.tracing?.jaeger,
        otlp: this.config.tracing?.otlp
      }
    });
  }

  /**
   * Initialize structured logging
   */
  private async initializeLogging(): Promise<void> {
    this.logger = new StructuredLogger({
      level: this.config.logging?.level || LogLevel.INFO,
      service: this.config.serviceName,
      structured: true,
      correlation: true,
      exporters: {
        console: {
          enabled: true,
          pretty: this.config.environment === 'development'
        },
        elasticsearch: this.config.logging?.elasticsearch
      }
    });

    // Integrate with tracing if enabled
    if (this.tracing) {
      const { createTracedLogger } = await import('./logging/structured');
      this.logger = createTracedLogger(
        this.logger,
        () => this.tracing?.getTraceContext() || null
      );
    }
  }

  /**
   * Initialize SLA monitoring
   */
  private async initializeSLA(): Promise<void> {
    if (!this.config.sla?.targets) {
      return;
    }

    const targets = this.config.sla.targets.map(t => ({
      ...t,
      thresholds: {
        critical: t.target * 1.5,
        warning: t.target * 1.2,
        info: t.target * 1.1
      }
    }));

    this.slaMonitor = new SLAMonitor({
      targets,
      checkInterval: 60000, // 1 minute
      reportingInterval: 300000, // 5 minutes
      metricsProvider: {
        getMetricValue: async (metric, startTime, endTime, type) => {
          // Get metric value from collectors
          for (const collector of this.metricsCollectors.values()) {
            const metrics = await collector.collect();
            if (metrics.has(metric)) {
              return metrics.get(metric)!.value;
            }
          }
          return 0;
        }
      }
    });

    // Log SLA violations
    this.slaMonitor.on('sla:violation', ({ target, report, alert }) => {
      this.logger?.error(`SLA Violation: ${target.name}`, {
        target: target.name,
        current: report.current,
        threshold: target.target,
        status: report.status
      });
    });
  }

  /**
   * Initialize alerting channels
   */
  private async initializeAlerting(): Promise<void> {
    if (!this.slaMonitor) {
      return;
    }

    // Slack channel
    if (this.config.alerting?.slack) {
      const slackChannel = new SlackAlertChannel(this.config.alerting.slack);
      this.slaMonitor.registerChannel(slackChannel);
    }

    // Email channel
    if (this.config.alerting?.email) {
      const emailChannel = new EmailAlertChannel(this.config.alerting.email);
      this.slaMonitor.registerChannel(emailChannel);
    }

    // PagerDuty channel
    if (this.config.alerting?.pagerduty) {
      const pagerDutyChannel = new PagerDutyAlertChannel(this.config.alerting.pagerduty);
      this.slaMonitor.registerChannel(pagerDutyChannel);
    }

    // Webhook channels
    if (this.config.alerting?.webhooks) {
      for (const webhookConfig of this.config.alerting.webhooks) {
        const webhookChannel = new WebhookAlertChannel({
          url: webhookConfig.url,
          headers: webhookConfig.headers
        });
        this.slaMonitor.registerChannel(webhookChannel);
      }
    }
  }

  /**
   * Get metrics collector
   */
  get metrics(): MetricsCollectorBase {
    return this.metricsCollectors.get('forge') || new ForgeMetricsCollector();
  }

  /**
   * Get tracing instance
   */
  get tracing(): DistributedTracing | undefined {
    return this.tracing;
  }

  /**
   * Get logger instance
   */
  get logging(): StructuredLogger | undefined {
    return this.logger;
  }

  /**
   * Get SLA monitor
   */
  get sla(): SLAMonitor | undefined {
    return this.slaMonitor;
  }

  /**
   * Register health check
   */
  registerHealthCheck(name: string, check: () => Promise<HealthCheckResult>): void {
    this.healthChecks.set(name, check);
  }

  /**
   * Get health status
   */
  async getHealth(): Promise<HealthCheckResult[]> {
    const results: HealthCheckResult[] = [];
    
    for (const [name, check] of this.healthChecks) {
      try {
        const result = await check();
        results.push(result);
      } catch (error) {
        results.push({
          service: name,
          status: 'unhealthy',
          checks: [{
            name: 'health-check',
            status: 'fail',
            message: (error as Error).message
          }],
          timestamp: new Date()
        });
      }
    }
    
    return results;
  }

  /**
   * Shutdown observability
   */
  async shutdown(): Promise<void> {
    // Shutdown collectors
    for (const collector of this.metricsCollectors.values()) {
      collector.shutdown();
    }

    // Shutdown tracing
    if (this.tracing) {
      await this.tracing.shutdown();
    }

    // Flush logs
    if (this.logger) {
      await this.logger.flush();
    }

    // Shutdown SLA monitor
    if (this.slaMonitor) {
      this.slaMonitor.shutdown();
    }

    this.initialized = false;
    this.emit('shutdown');
  }
}

/**
 * Create and initialize observability manager
 */
export async function createObservabilityManager(
  config: ObservabilityConfig
): Promise<ObservabilityManager> {
  const manager = new ObservabilityManager(config);
  await manager.initialize();
  return manager;
}
