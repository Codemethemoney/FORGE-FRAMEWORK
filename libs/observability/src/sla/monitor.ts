/**
 * @fileoverview SLA monitoring and alerting system
 * @module @forge/observability/sla
 */

import { EventEmitter } from 'events';

export interface SLATarget {
  name: string;
  metric: string;
  target: number;
  window: number; // in milliseconds
  calculationType: 'availability' | 'latency' | 'error_rate' | 'throughput';
  thresholds: {
    critical: number;
    warning: number;
    info: number;
  };
}

export interface SLAReport {
  target: SLATarget;
  current: number;
  status: 'healthy' | 'warning' | 'critical' | 'breached';
  timestamp: Date;
  violations: number;
  window: {
    start: Date;
    end: Date;
  };
}

export interface AlertChannel {
  name: string;
  type: 'email' | 'slack' | 'pagerduty' | 'webhook';
  config: Record<string, any>;
  send(alert: Alert): Promise<void>;
}

export interface Alert {
  id: string;
  severity: 'info' | 'warning' | 'critical';
  title: string;
  description: string;
  metric: string;
  value: number;
  threshold: number;
  timestamp: Date;
  labels?: Record<string, string>;
  runbook?: string;
}

export class SLAMonitor extends EventEmitter {
  private targets: Map<string, SLATarget> = new Map();
  private reports: Map<string, SLAReport[]> = new Map();
  private channels: Map<string, AlertChannel> = new Map();
  private monitorInterval: NodeJS.Timeout | null = null;
  private metricsProvider: any;

  constructor(private config: {
    targets: SLATarget[];
    checkInterval?: number;
    reportingInterval?: number;
    metricsProvider: any;
  }) {
    super();
    this.metricsProvider = config.metricsProvider;
    this.initialize();
  }

  /**
   * Initialize SLA monitoring
   */
  private initialize(): void {
    // Register SLA targets
    for (const target of this.config.targets) {
      this.targets.set(target.name, target);
      this.reports.set(target.name, []);
    }

    // Start monitoring
    this.startMonitoring();
  }

  /**
   * Start monitoring loop
   */
  private startMonitoring(): void {
    const interval = this.config.checkInterval || 60000; // 1 minute default

    this.monitorInterval = setInterval(async () => {
      await this.checkSLAs();
    }, interval);
  }

  /**
   * Check all SLA targets
   */
  private async checkSLAs(): Promise<void> {
    for (const [name, target] of this.targets) {
      try {
        const report = await this.evaluateSLA(target);
        
        // Store report
        const reports = this.reports.get(name) || [];
        reports.push(report);
        
        // Keep only last 100 reports
        if (reports.length > 100) {
          reports.shift();
        }
        this.reports.set(name, reports);

        // Check for violations
        if (report.status !== 'healthy') {
          await this.handleViolation(target, report);
        }

        this.emit('sla:checked', report);
      } catch (error) {
        this.emit('sla:error', { target, error });
      }
    }
  }

  /**
   * Evaluate SLA target
   */
  private async evaluateSLA(target: SLATarget): Promise<SLAReport> {
    const endTime = Date.now();
    const startTime = endTime - target.window;

    // Get metric value from provider
    const value = await this.metricsProvider.getMetricValue(
      target.metric,
      startTime,
      endTime,
      target.calculationType
    );

    // Determine status
    let status: SLAReport['status'] = 'healthy';
    if (value > target.thresholds.critical) {
      status = 'breached';
    } else if (value > target.thresholds.warning) {
      status = 'critical';
    } else if (value > target.thresholds.info) {
      status = 'warning';
    }

    // Count violations
    const violations = this.countViolations(target.name, target.window);

    return {
      target,
      current: value,
      status,
      timestamp: new Date(),
      violations,
      window: {
        start: new Date(startTime),
        end: new Date(endTime)
      }
    };
  }

  /**
   * Count violations in window
   */
  private countViolations(targetName: string, window: number): number {
    const reports = this.reports.get(targetName) || [];
    const cutoff = Date.now() - window;
    
    return reports.filter(r => 
      r.timestamp.getTime() > cutoff && 
      r.status !== 'healthy'
    ).length;
  }

  /**
   * Handle SLA violation
   */
  private async handleViolation(target: SLATarget, report: SLAReport): Promise<void> {
    const alert: Alert = {
      id: `sla-${target.name}-${Date.now()}`,
      severity: this.mapStatusToSeverity(report.status),
      title: `SLA Violation: ${target.name}`,
      description: `${target.name} is ${report.status}. Current value: ${report.current}, Target: ${target.target}`,
      metric: target.metric,
      value: report.current,
      threshold: target.target,
      timestamp: new Date(),
      runbook: this.getRunbook(target.name)
    };

    // Send alerts to all channels
    await this.sendAlert(alert);

    this.emit('sla:violation', { target, report, alert });
  }

  /**
   * Map status to severity
   */
  private mapStatusToSeverity(status: SLAReport['status']): Alert['severity'] {
    switch (status) {
      case 'breached':
        return 'critical';
      case 'critical':
        return 'critical';
      case 'warning':
        return 'warning';
      default:
        return 'info';
    }
  }

  /**
   * Get runbook for target
   */
  private getRunbook(targetName: string): string {
    const runbooks: Record<string, string> = {
      'tcode-latency': 'https://docs.forge.io/runbooks/tcode-latency',
      'agent-availability': 'https://docs.forge.io/runbooks/agent-availability',
      'contract-validation': 'https://docs.forge.io/runbooks/contract-validation'
    };
    return runbooks[targetName] || 'https://docs.forge.io/runbooks/general';
  }

  /**
   * Send alert to all configured channels
   */
  private async sendAlert(alert: Alert): Promise<void> {
    const promises = Array.from(this.channels.values()).map(channel =>
      channel.send(alert).catch(error => {
        this.emit('alert:error', { channel: channel.name, error });
      })
    );
    await Promise.allSettled(promises);
  }

  /**
   * Register alert channel
   */
  registerChannel(channel: AlertChannel): void {
    this.channels.set(channel.name, channel);
  }

  /**
   * Get SLA report
   */
  getSLAReport(targetName?: string): SLAReport[] {
    if (targetName) {
      return this.reports.get(targetName) || [];
    }
    
    // Return all reports
    const allReports: SLAReport[] = [];
    for (const reports of this.reports.values()) {
      allReports.push(...reports);
    }
    return allReports;
  }

  /**
   * Get current SLA status
   */
  getCurrentStatus(): Map<string, SLAReport> {
    const status = new Map<string, SLAReport>();
    
    for (const [name, reports] of this.reports) {
      if (reports.length > 0) {
        status.set(name, reports[reports.length - 1]);
      }
    }
    
    return status;
  }

  /**
   * Calculate SLA percentage for period
   */
  calculateSLAPercentage(
    targetName: string,
    startTime: Date,
    endTime: Date
  ): number {
    const reports = this.reports.get(targetName) || [];
    const periodReports = reports.filter(r =>
      r.timestamp >= startTime && r.timestamp <= endTime
    );

    if (periodReports.length === 0) {
      return 100;
    }

    const healthyCount = periodReports.filter(r => r.status === 'healthy').length;
    return (healthyCount / periodReports.length) * 100;
  }

  /**
   * Shutdown SLA monitor
   */
  shutdown(): void {
    if (this.monitorInterval) {
      clearInterval(this.monitorInterval);
      this.monitorInterval = null;
    }
    this.removeAllListeners();
  }
}

/**
 * Slack alert channel implementation
 */
export class SlackAlertChannel implements AlertChannel {
  name = 'slack';
  type = 'slack' as const;

  constructor(public config: {
    webhookUrl: string;
    channel?: string;
    username?: string;
  }) {}

  async send(alert: Alert): Promise<void> {
    const color = this.getColorForSeverity(alert.severity);
    
    const payload = {
      channel: this.config.channel,
      username: this.config.username || 'FORGE Alerts',
      attachments: [{
        color,
        title: alert.title,
        text: alert.description,
        fields: [
          {
            title: 'Metric',
            value: alert.metric,
            short: true
          },
          {
            title: 'Value',
            value: alert.value.toString(),
            short: true
          },
          {
            title: 'Threshold',
            value: alert.threshold.toString(),
            short: true
          },
          {
            title: 'Severity',
            value: alert.severity,
            short: true
          }
        ],
        footer: 'FORGE Observability',
        ts: Math.floor(alert.timestamp.getTime() / 1000)
      }]
    };

    if (alert.runbook) {
      payload.attachments[0].fields.push({
        title: 'Runbook',
        value: `<${alert.runbook}|View Runbook>`,
        short: false
      });
    }

    const response = await fetch(this.config.webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      throw new Error(`Slack alert failed: ${response.statusText}`);
    }
  }

  private getColorForSeverity(severity: Alert['severity']): string {
    switch (severity) {
      case 'critical':
        return 'danger';
      case 'warning':
        return 'warning';
      default:
        return 'good';
    }
  }
}

/**
 * Email alert channel implementation
 */
export class EmailAlertChannel implements AlertChannel {
  name = 'email';
  type = 'email' as const;

  constructor(public config: {
    smtp: {
      host: string;
      port: number;
      secure: boolean;
      auth: {
        user: string;
        pass: string;
      };
    };
    from: string;
    to: string[];
  }) {}

  async send(alert: Alert): Promise<void> {
    const nodemailer = require('nodemailer');
    
    const transporter = nodemailer.createTransporter(this.config.smtp);
    
    const mailOptions = {
      from: this.config.from,
      to: this.config.to.join(','),
      subject: `[${alert.severity.toUpperCase()}] ${alert.title}`,
      html: this.formatEmailBody(alert)
    };

    await transporter.sendMail(mailOptions);
  }

  private formatEmailBody(alert: Alert): string {
    return `
      <h2>${alert.title}</h2>
      <p><strong>Severity:</strong> ${alert.severity}</p>
      <p><strong>Description:</strong> ${alert.description}</p>
      <table border="1" cellpadding="5">
        <tr><td>Metric</td><td>${alert.metric}</td></tr>
        <tr><td>Current Value</td><td>${alert.value}</td></tr>
        <tr><td>Threshold</td><td>${alert.threshold}</td></tr>
        <tr><td>Timestamp</td><td>${alert.timestamp.toISOString()}</td></tr>
      </table>
      ${alert.runbook ? `<p><a href="${alert.runbook}">View Runbook</a></p>` : ''}
    `;
  }
}

/**
 * PagerDuty alert channel implementation
 */
export class PagerDutyAlertChannel implements AlertChannel {
  name = 'pagerduty';
  type = 'pagerduty' as const;

  constructor(public config: {
    integrationKey: string;
    serviceId?: string;
  }) {}

  async send(alert: Alert): Promise<void> {
    const payload = {
      routing_key: this.config.integrationKey,
      event_action: 'trigger',
      dedup_key: alert.id,
      payload: {
        summary: alert.title,
        source: 'FORGE Observability',
        severity: this.mapSeverity(alert.severity),
        timestamp: alert.timestamp.toISOString(),
        custom_details: {
          description: alert.description,
          metric: alert.metric,
          value: alert.value,
          threshold: alert.threshold,
          runbook: alert.runbook
        }
      }
    };

    const response = await fetch('https://events.pagerduty.com/v2/enqueue', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      throw new Error(`PagerDuty alert failed: ${response.statusText}`);
    }
  }

  private mapSeverity(severity: Alert['severity']): string {
    switch (severity) {
      case 'critical':
        return 'critical';
      case 'warning':
        return 'warning';
      default:
        return 'info';
    }
  }
}

/**
 * Webhook alert channel implementation
 */
export class WebhookAlertChannel implements AlertChannel {
  name = 'webhook';
  type = 'webhook' as const;

  constructor(public config: {
    url: string;
    headers?: Record<string, string>;
    method?: 'POST' | 'PUT';
  }) {}

  async send(alert: Alert): Promise<void> {
    const response = await fetch(this.config.url, {
      method: this.config.method || 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...this.config.headers
      },
      body: JSON.stringify(alert)
    });

    if (!response.ok) {
      throw new Error(`Webhook alert failed: ${response.statusText}`);
    }
  }
}
