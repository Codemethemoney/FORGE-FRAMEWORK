import { EventEmitter } from 'events';
import fetch from 'node-fetch';
import crypto from 'crypto';
import { 
  WebhookConfig, 
  NotificationConfig,
  PRValidationResult,
  DeploymentGateResult,
  SlackConfig,
  TeamsConfig,
  EmailConfig,
  DiscordConfig
} from './types';

export interface WebhookNotifierOptions {
  config: NotificationConfig;
  webhooks?: WebhookConfig[];
  retryAttempts?: number;
  retryDelay?: number;
}

export class WebhookNotifier extends EventEmitter {
  private config: NotificationConfig;
  private webhooks: WebhookConfig[];
  private retryAttempts: number;
  private retryDelay: number;

  constructor(options: WebhookNotifierOptions) {
    super();
    
    this.config = options.config;
    this.webhooks = options.webhooks || [];
    this.retryAttempts = options.retryAttempts || 3;
    this.retryDelay = options.retryDelay || 1000;
  }

  /**
   * Send notification for PR validation
   */
  async notifyPRValidation(result: PRValidationResult): Promise<void> {
    const event = result.passed ? 'pr_validated' : 'pr_failed';
    
    // Send to configured webhooks
    await this.sendWebhooks(event, result);

    // Send to chat platforms
    if (this.config.slack) {
      await this.sendSlackNotification(this.formatPRSlackMessage(result));
    }
    
    if (this.config.teams) {
      await this.sendTeamsNotification(this.formatPRTeamsMessage(result));
    }
    
    if (this.config.discord) {
      await this.sendDiscordNotification(this.formatPRDiscordMessage(result));
    }
    
    if (this.config.email) {
      await this.sendEmailNotification(
        `PR #${result.prNumber} Validation ${result.passed ? 'Passed' : 'Failed'}`,
        this.formatPREmailBody(result)
      );
    }
  }

  /**
   * Send notification for deployment gate
   */
  async notifyDeploymentGate(result: DeploymentGateResult): Promise<void> {
    const event = result.passed ? 'deployment_ready' : 'deployment_blocked';
    
    // Send to configured webhooks
    await this.sendWebhooks(event, result);

    // Send to chat platforms
    if (this.config.slack) {
      await this.sendSlackNotification(this.formatDeploymentSlackMessage(result));
    }
    
    if (this.config.teams) {
      await this.sendTeamsNotification(this.formatDeploymentTeamsMessage(result));
    }
    
    if (this.config.discord) {
      await this.sendDiscordNotification(this.formatDeploymentDiscordMessage(result));
    }
    
    if (this.config.email) {
      await this.sendEmailNotification(
        `Deployment to ${result.environment} ${result.passed ? 'Ready' : 'Blocked'}`,
        this.formatDeploymentEmailBody(result)
      );
    }
  }

  /**
   * Send webhooks
   */
  private async sendWebhooks(event: string, data: any): Promise<void> {
    const relevantWebhooks = this.webhooks.filter(w => 
      w.events.includes(event as any)
    );

    for (const webhook of relevantWebhooks) {
      await this.sendWebhook(webhook, event, data);
    }
  }

  /**
   * Send individual webhook
   */
  private async sendWebhook(
    webhook: WebhookConfig, 
    event: string, 
    data: any
  ): Promise<void> {
    const payload = JSON.stringify({
      event,
      timestamp: new Date().toISOString(),
      data
    });

    const headers: any = {
      'Content-Type': 'application/json',
      ...webhook.headers
    };

    // Add signature if secret is configured
    if (webhook.secret) {
      const signature = this.generateSignature(payload, webhook.secret);
      headers['X-Webhook-Signature'] = signature;
    }

    let attempt = 0;
    while (attempt < this.retryAttempts) {
      try {
        const response = await fetch(webhook.url, {
          method: 'POST',
          headers,
          body: payload
        });

        if (response.ok) {
          this.emit('webhook:success', { url: webhook.url, event });
          return;
        }

        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      } catch (error) {
        attempt++;
        this.emit('webhook:error', { url: webhook.url, event, error, attempt });
        
        if (attempt < this.retryAttempts) {
          await this.delay(this.retryDelay * attempt);
        } else {
          throw error;
        }
      }
    }
  }

  /**
   * Send Slack notification
   */
  private async sendSlackNotification(message: any): Promise<void> {
    if (!this.config.slack) return;

    try {
      const response = await fetch(this.config.slack.webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(message)
      });

      if (!response.ok) {
        throw new Error(`Slack API error: ${response.statusText}`);
      }

      this.emit('slack:sent', message);
    } catch (error) {
      this.emit('slack:error', error);
      throw error;
    }
  }

  /**
   * Send Teams notification
   */
  private async sendTeamsNotification(message: any): Promise<void> {
    if (!this.config.teams) return;

    try {
      const response = await fetch(this.config.teams.webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(message)
      });

      if (!response.ok) {
        throw new Error(`Teams API error: ${response.statusText}`);
      }

      this.emit('teams:sent', message);
    } catch (error) {
      this.emit('teams:error', error);
      throw error;
    }
  }

  /**
   * Send Discord notification
   */
  private async sendDiscordNotification(message: any): Promise<void> {
    if (!this.config.discord) return;

    try {
      const response = await fetch(this.config.discord.webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(message)
      });

      if (!response.ok) {
        throw new Error(`Discord API error: ${response.statusText}`);
      }

      this.emit('discord:sent', message);
    } catch (error) {
      this.emit('discord:error', error);
      throw error;
    }
  }

  /**
   * Send email notification
   */
  private async sendEmailNotification(
    subject: string, 
    body: string
  ): Promise<void> {
    if (!this.config.email) return;

    // This would use nodemailer or similar
    // Mock implementation for now
    this.emit('email:sent', { subject, body, recipients: this.config.email.recipients });
  }

  /**
   * Format PR Slack message
   */
  private formatPRSlackMessage(result: PRValidationResult): any {
    const color = result.passed ? 'good' : 'danger';
    const emoji = result.passed ? ':white_check_mark:' : ':x:';
    
    const message = {
      channel: this.config.slack?.channel,
      username: 'FORGE CI',
      icon_emoji: ':robot_face:',
      attachments: [{
        color,
        title: `${emoji} PR #${result.prNumber} Validation ${result.passed ? 'Passed' : 'Failed'}`,
        title_link: `https://github.com/org/repo/pull/${result.prNumber}`,
        fields: [
          {
            title: 'Branch',
            value: result.branch,
            short: true
          },
          {
            title: 'Contract',
            value: result.contractId,
            short: true
          },
          {
            title: 'Files Changed',
            value: result.filesChanged.length.toString(),
            short: true
          },
          {
            title: 'Violations',
            value: result.violations.length.toString(),
            short: true
          },
          {
            title: 'Can Merge',
            value: result.canMerge ? 'Yes' : 'No',
            short: true
          }
        ],
        footer: 'FORGE CI',
        ts: Math.floor(result.timestamp.getTime() / 1000)
      }]
    };

    // Add violations if any
    if (result.violations.length > 0) {
      const criticalViolations = result.violations.filter(v => v.severity === 'critical');
      if (criticalViolations.length > 0) {
        message.attachments[0].fields.push({
          title: ':rotating_light: Critical Violations',
          value: criticalViolations.map(v => `• ${v.message}`).join('\n'),
          short: false
        });
      }
    }

    // Add mentions if configured
    if (!result.passed && this.config.slack?.mentions) {
      message.text = this.config.slack.mentions.map(m => `<@${m}>`).join(' ');
    }

    return message;
  }

  /**
   * Format PR Teams message
   */
  private formatPRTeamsMessage(result: PRValidationResult): any {
    const color = result.passed ? '00FF00' : 'FF0000';
    const status = result.passed ? 'Passed ✅' : 'Failed ❌';
    
    return {
      '@type': 'MessageCard',
      '@context': 'http://schema.org/extensions',
      themeColor: color,
      summary: `PR #${result.prNumber} Validation ${status}`,
      sections: [{
        activityTitle: `PR #${result.prNumber} Validation ${status}`,
        activitySubtitle: `Branch: ${result.branch}`,
        facts: [
          { name: 'Contract', value: result.contractId },
          { name: 'Files Changed', value: result.filesChanged.length.toString() },
          { name: 'Violations', value: result.violations.length.toString() },
          { name: 'Can Merge', value: result.canMerge ? 'Yes ✅' : 'No ❌' }
        ],
        markdown: true
      }],
      potentialAction: [{
        '@type': 'OpenUri',
        name: 'View PR',
        targets: [{
          os: 'default',
          uri: `https://github.com/org/repo/pull/${result.prNumber}`
        }]
      }]
    };
  }

  /**
   * Format PR Discord message
   */
  private formatPRDiscordMessage(result: PRValidationResult): any {
    const color = result.passed ? 0x00ff00 : 0xff0000;
    
    const embed = {
      title: `PR #${result.prNumber} Validation ${result.passed ? 'Passed' : 'Failed'}`,
      color,
      url: `https://github.com/org/repo/pull/${result.prNumber}`,
      fields: [
        { name: 'Branch', value: result.branch, inline: true },
        { name: 'Contract', value: result.contractId, inline: true },
        { name: 'Files Changed', value: result.filesChanged.length.toString(), inline: true },
        { name: 'Violations', value: result.violations.length.toString(), inline: true },
        { name: 'Can Merge', value: result.canMerge ? 'Yes ✅' : 'No ❌', inline: true }
      ],
      timestamp: result.timestamp.toISOString(),
      footer: {
        text: 'FORGE CI'
      }
    };

    const message: any = {
      embeds: [embed]
    };

    // Add role mentions if configured
    if (!result.passed && this.config.discord?.roleIds) {
      message.content = this.config.discord.roleIds.map(id => `<@&${id}>`).join(' ');
    }

    return message;
  }

  /**
   * Format PR email body
   */
  private formatPREmailBody(result: PRValidationResult): string {
    let body = `<h2>PR #${result.prNumber} Validation ${result.passed ? 'Passed' : 'Failed'}</h2>`;
    
    body += '<h3>Summary</h3>';
    body += '<ul>';
    body += `<li><strong>Branch:</strong> ${result.branch}</li>`;
    body += `<li><strong>Contract:</strong> ${result.contractId}</li>`;
    body += `<li><strong>Files Changed:</strong> ${result.filesChanged.length}</li>`;
    body += `<li><strong>Violations:</strong> ${result.violations.length}</li>`;
    body += `<li><strong>Can Merge:</strong> ${result.canMerge ? 'Yes' : 'No'}</li>`;
    body += '</ul>';

    if (result.violations.length > 0) {
      body += '<h3>Violations</h3>';
      body += '<ul>';
      result.violations.forEach(v => {
        body += `<li><strong>[${v.severity}]</strong> ${v.message}`;
        if (v.file) body += ` in <code>${v.file}</code>`;
        body += '</li>';
      });
      body += '</ul>';
    }

    if (result.suggestions.length > 0) {
      body += '<h3>Suggestions</h3>';
      body += '<ul>';
      result.suggestions.forEach(s => {
        body += `<li>${s}</li>`;
      });
      body += '</ul>';
    }

    return body;
  }

  /**
   * Format deployment Slack message
   */
  private formatDeploymentSlackMessage(result: DeploymentGateResult): any {
    const color = result.passed ? 'good' : 'danger';
    const emoji = result.passed ? ':rocket:' : ':no_entry:';
    
    const message = {
      channel: this.config.slack?.channel,
      username: 'FORGE Deployment',
      icon_emoji: ':rocket:',
      attachments: [{
        color,
        title: `${emoji} Deployment to ${result.environment} ${result.passed ? 'Ready' : 'Blocked'}`,
        fields: [
          {
            title: 'Environment',
            value: result.environment,
            short: true
          },
          {
            title: 'Status',
            value: result.passed ? 'Ready' : 'Blocked',
            short: true
          },
          {
            title: 'Checks Passed',
            value: `${result.checks.filter(c => c.status === 'passed').length}/${result.checks.length}`,
            short: true
          },
          {
            title: 'Can Deploy',
            value: result.canDeploy ? 'Yes' : 'No',
            short: true
          }
        ],
        footer: 'FORGE Deployment Gate',
        ts: Math.floor(Date.now() / 1000)
      }]
    };

    // Add block reason if blocked
    if (result.blockReason) {
      message.attachments[0].fields.push({
        title: ':warning: Block Reason',
        value: result.blockReason,
        short: false
      });
    }

    // Add failed checks
    const failedChecks = result.checks.filter(c => c.status === 'failed');
    if (failedChecks.length > 0) {
      message.attachments[0].fields.push({
        title: ':x: Failed Checks',
        value: failedChecks.map(c => `• ${c.name}: ${c.message}`).join('\n'),
        short: false
      });
    }

    return message;
  }

  /**
   * Format deployment Teams message
   */
  private formatDeploymentTeamsMessage(result: DeploymentGateResult): any {
    const color = result.passed ? '00FF00' : 'FF0000';
    const status = result.passed ? 'Ready 🚀' : 'Blocked 🚫';
    
    return {
      '@type': 'MessageCard',
      '@context': 'http://schema.org/extensions',
      themeColor: color,
      summary: `Deployment to ${result.environment} ${status}`,
      sections: [{
        activityTitle: `Deployment Gate: ${result.environment}`,
        activitySubtitle: status,
        facts: [
          { name: 'Environment', value: result.environment },
          { name: 'Checks Passed', value: `${result.checks.filter(c => c.status === 'passed').length}/${result.checks.length}` },
          { name: 'Can Deploy', value: result.canDeploy ? 'Yes ✅' : 'No ❌' }
        ],
        markdown: true
      }]
    };
  }

  /**
   * Format deployment Discord message
   */
  private formatDeploymentDiscordMessage(result: DeploymentGateResult): any {
    const color = result.passed ? 0x00ff00 : 0xff0000;
    
    return {
      embeds: [{
        title: `Deployment to ${result.environment}`,
        description: result.passed ? '🚀 Ready to deploy!' : '🚫 Deployment blocked',
        color,
        fields: [
          { name: 'Environment', value: result.environment, inline: true },
          { name: 'Status', value: result.passed ? 'Ready' : 'Blocked', inline: true },
          { name: 'Checks', value: `${result.checks.filter(c => c.status === 'passed').length}/${result.checks.length} passed`, inline: true }
        ],
        timestamp: new Date().toISOString(),
        footer: {
          text: 'FORGE Deployment Gate'
        }
      }]
    };
  }

  /**
   * Format deployment email body
   */
  private formatDeploymentEmailBody(result: DeploymentGateResult): string {
    let body = `<h2>Deployment to ${result.environment}</h2>`;
    body += `<p><strong>Status:</strong> ${result.passed ? 'Ready ✅' : 'Blocked ❌'}</p>`;
    
    body += '<h3>Checks</h3>';
    body += '<table border="1" cellpadding="5">';
    body += '<tr><th>Check</th><th>Status</th><th>Message</th></tr>';
    
    result.checks.forEach(check => {
      const icon = check.status === 'passed' ? '✅' : '❌';
      body += `<tr>`;
      body += `<td>${check.name}</td>`;
      body += `<td>${icon} ${check.status}</td>`;
      body += `<td>${check.message || '-'}</td>`;
      body += `</tr>`;
    });
    
    body += '</table>';

    if (result.blockReason) {
      body += `<h3>Block Reason</h3>`;
      body += `<p>${result.blockReason}</p>`;
    }

    return body;
  }

  /**
   * Generate webhook signature
   */
  private generateSignature(payload: string, secret: string): string {
    return crypto
      .createHmac('sha256', secret)
      .update(payload)
      .digest('hex');
  }

  /**
   * Delay helper
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
