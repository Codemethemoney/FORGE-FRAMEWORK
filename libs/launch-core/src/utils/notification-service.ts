/**
 * Notification Service
 * Handles notifications across different channels
 */

import { NotificationConfig } from '../types';

export class NotificationService {
  private config?: NotificationConfig;

  constructor(config?: NotificationConfig) {
    this.config = config;
  }

  async notify(event: string, data: any): Promise<void> {
    if (!this.config) return;

    // Send to all configured channels
    const notifications = [];

    if (this.config.slack) {
      notifications.push(this.sendSlackNotification(event, data));
    }

    if (this.config.email) {
      notifications.push(this.sendEmailNotification(event, data));
    }

    if (this.config.pagerduty && this.isCriticalEvent(event)) {
      notifications.push(this.sendPagerDutyAlert(event, data));
    }

    await Promise.all(notifications);
  }

  private async sendSlackNotification(event: string, data: any): Promise<void> {
    if (!this.config?.slack) return;

    const color = this.getEventColor(event);
    const title = this.formatEventTitle(event);

    const payload = {
      channel: this.config.slack.channel,
      attachments: [{
        color,
        title,
        fields: this.formatDataFields(data),
        timestamp: Math.floor(Date.now() / 1000),
      }],
    };

    try {
      await fetch(this.config.slack.webhook, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    } catch (error) {
      console.error('Failed to send Slack notification:', error);
    }
  }

  private async sendEmailNotification(event: string, data: any): Promise<void> {
    if (!this.config?.email) return;

    const subject = this.formatEventTitle(event);
    const body = this.formatEmailBody(event, data);

    // In a real implementation, this would use an email service
    console.log(`Email notification: ${subject}`);
    console.log(`Recipients: ${this.config.email.recipients.join(', ')}`);
    console.log(`Body: ${body}`);
  }

  private async sendPagerDutyAlert(event: string, data: any): Promise<void> {
    if (!this.config?.pagerduty) return;

    const severity = this.getEventSeverity(event);
    
    const payload = {
      routing_key: this.config.pagerduty.serviceKey,
      event_action: 'trigger',
      payload: {
        summary: this.formatEventTitle(event),
        severity,
        source: 'forge-launch',
        custom_details: data,
      },
    };

    try {
      await fetch('https://events.pagerduty.com/v2/enqueue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    } catch (error) {
      console.error('Failed to send PagerDuty alert:', error);
    }
  }

  private isCriticalEvent(event: string): boolean {
    const criticalEvents = [
      'launch:failed',
      'rollback:failed',
      'critical:error',
      'emergency:rollback',
      'threshold:breached',
    ];
    return criticalEvents.includes(event);
  }

  private getEventColor(event: string): string {
    if (event.includes('completed') || event.includes('success')) return 'good';
    if (event.includes('failed') || event.includes('error')) return 'danger';
    if (event.includes('warning') || event.includes('degradation')) return 'warning';
    return '#808080';
  }

  private getEventSeverity(event: string): string {
    if (event.includes('critical') || event.includes('emergency')) return 'critical';
    if (event.includes('failed') || event.includes('error')) return 'error';
    if (event.includes('warning')) return 'warning';
    return 'info';
  }

  private formatEventTitle(event: string): string {
    return event
      .split(':')
      .map(part => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' - ');
  }

  private formatDataFields(data: any): any[] {
    const fields = [];
    
    for (const [key, value] of Object.entries(data)) {
      if (typeof value !== 'object') {
        fields.push({
          title: this.formatFieldTitle(key),
          value: String(value),
          short: true,
        });
      }
    }

    return fields;
  }

  private formatFieldTitle(key: string): string {
    return key
      .replace(/([A-Z])/g, ' $1')
      .replace(/_/g, ' ')
      .split(' ')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ')
      .trim();
  }

  private formatEmailBody(event: string, data: any): string {
    let body = `<h2>${this.formatEventTitle(event)}</h2>`;
    body += '<table border="1" cellpadding="5">';

    for (const [key, value] of Object.entries(data)) {
      if (typeof value !== 'object') {
        body += `<tr><td><strong>${this.formatFieldTitle(key)}</strong></td>`;
        body += `<td>${value}</td></tr>`;
      }
    }

    body += '</table>';
    body += `<p><em>Timestamp: ${new Date().toISOString()}</em></p>`;
    
    return body;
  }
}