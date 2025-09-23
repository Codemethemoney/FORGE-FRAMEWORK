/**
 * Alert Manager for B-Mad Confidence System
 * Manages and coordinates alerts from monitoring
 */

import { EventEmitter } from 'eventemitter3';
import { ConfidenceScore } from '../types/confidence-types';
import {
  MonitoringAlert,
  AlertType,
  AlertSeverity,
} from './confidence-monitor';

export interface AlertRule {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  condition: AlertCondition;
  action: AlertAction;
  cooldown?: number; // ms between alerts
  maxAlerts?: number; // Max alerts per time window
  timeWindow?: number; // Time window for max alerts
}

export interface AlertCondition {
  type: 'threshold' | 'pattern' | 'composite' | 'custom';
  metric: string;
  operator: 'lt' | 'lte' | 'gt' | 'gte' | 'eq' | 'neq' | 'contains' | 'matches';
  value: any;
  duration?: number; // How long condition must be true
  customEvaluator?: (data: any) => boolean;
}

export interface AlertAction {
  type: 'notify' | 'escalate' | 'remediate' | 'custom';
  target?: string;
  template?: string;
  metadata?: Record<string, any>;
  customHandler?: (alert: MonitoringAlert) => void;
}

export interface AlertSubscription {
  id: string;
  subscriber: string;
  filter?: {
    types?: AlertType[];
    severities?: AlertSeverity[];
    rules?: string[];
  };
  handler: (alert: MonitoringAlert) => void;
}

export interface AlertStatistics {
  total: number;
  byType: Map<AlertType, number>;
  bySeverity: Map<AlertSeverity, number>;
  byRule: Map<string, number>;
  activeCount: number;
  acknowledgedCount: number;
  averageResponseTime: number;
  falsePositiveRate: number;
}

export class AlertManager extends EventEmitter {
  private rules: Map<string, AlertRule>;
  private subscriptions: Map<string, AlertSubscription>;
  private alertHistory: MonitoringAlert[];
  private ruleHistory: Map<string, {
    lastTriggered: number;
    triggerCount: number;
    windowStart: number;
  }>;
  private alertQueue: MonitoringAlert[];
  private processing: boolean;
  private maxHistorySize: number;
  private falsePositives: Set<string>;
  
  constructor(config?: {
    maxHistorySize?: number;
    processInterval?: number;
  }) {
    super();
    
    this.rules = new Map();
    this.subscriptions = new Map();
    this.alertHistory = [];
    this.ruleHistory = new Map();
    this.alertQueue = [];
    this.processing = false;
    this.maxHistorySize = config?.maxHistorySize || 10000;
    this.falsePositives = new Set();
    
    // Initialize default rules
    this.initializeDefaultRules();
    
    // Start processing queue
    if (config?.processInterval) {
      setInterval(() => this.processQueue(), config.processInterval);
    }
  }

  /**
   * Process an alert
   */
  processAlert(alert: MonitoringAlert): void {
    // Add to history
    this.alertHistory.push(alert);
    this.limitHistorySize();
    
    // Find matching rules
    const matchingRules = this.findMatchingRules(alert);
    
    // Execute rule actions
    for (const rule of matchingRules) {
      if (this.shouldTriggerRule(rule)) {
        this.executeRuleAction(rule, alert);
        this.updateRuleHistory(rule);
      }
    }
    
    // Notify subscribers
    this.notifySubscribers(alert);
    
    // Emit event
    this.emit('alert:processed', {
      alert,
      rules: matchingRules.map(r => r.id),
    });
  }

  /**
   * Add an alert rule
   */
  addRule(rule: AlertRule): void {
    this.rules.set(rule.id, rule);
    this.ruleHistory.set(rule.id, {
      lastTriggered: 0,
      triggerCount: 0,
      windowStart: Date.now(),
    });
    
    this.emit('rule:added', rule);
  }

  /**
   * Remove an alert rule
   */
  removeRule(ruleId: string): boolean {
    const rule = this.rules.get(ruleId);
    if (rule) {
      this.rules.delete(ruleId);
      this.ruleHistory.delete(ruleId);
      this.emit('rule:removed', rule);
      return true;
    }
    return false;
  }

  /**
   * Update an alert rule
   */
  updateRule(ruleId: string, updates: Partial<AlertRule>): boolean {
    const rule = this.rules.get(ruleId);
    if (rule) {
      const updated = { ...rule, ...updates };
      this.rules.set(ruleId, updated);
      this.emit('rule:updated', updated);
      return true;
    }
    return false;
  }

  /**
   * Subscribe to alerts
   */
  subscribe(subscription: AlertSubscription): string {
    const id = subscription.id || this.generateSubscriptionId();
    this.subscriptions.set(id, { ...subscription, id });
    this.emit('subscription:added', subscription);
    return id;
  }

  /**
   * Unsubscribe from alerts
   */
  unsubscribe(subscriptionId: string): boolean {
    const subscription = this.subscriptions.get(subscriptionId);
    if (subscription) {
      this.subscriptions.delete(subscriptionId);
      this.emit('subscription:removed', subscription);
      return true;
    }
    return false;
  }

  /**
   * Mark alert as false positive
   */
  markFalsePositive(alertId: string): void {
    this.falsePositives.add(alertId);
    
    // Update statistics
    const alert = this.alertHistory.find(a => a.id === alertId);
    if (alert) {
      this.emit('alert:false_positive', alert);
    }
  }

  /**
   * Get alert statistics
   */
  getStatistics(
    filter?: {
      startTime?: number;
      endTime?: number;
      ruleId?: string;
    }
  ): AlertStatistics {
    let alerts = [...this.alertHistory];
    
    // Apply filters
    if (filter) {
      if (filter.startTime) {
        alerts = alerts.filter(a => a.timestamp >= filter.startTime!);
      }
      if (filter.endTime) {
        alerts = alerts.filter(a => a.timestamp <= filter.endTime!);
      }
    }
    
    // Calculate statistics
    const byType = new Map<AlertType, number>();
    const bySeverity = new Map<AlertSeverity, number>();
    const byRule = new Map<string, number>();
    
    let totalResponseTime = 0;
    let responseCount = 0;
    let activeCount = 0;
    let acknowledgedCount = 0;
    
    for (const alert of alerts) {
      // Count by type
      byType.set(alert.type, (byType.get(alert.type) || 0) + 1);
      
      // Count by severity
      bySeverity.set(alert.severity, (bySeverity.get(alert.severity) || 0) + 1);
      
      // Count active/acknowledged
      if (alert.acknowledged) {
        acknowledgedCount++;
      } else {
        activeCount++;
      }
    }
    
    // Calculate false positive rate
    const falsePositiveCount = alerts.filter(a => this.falsePositives.has(a.id)).length;
    const falsePositiveRate = alerts.length > 0 ? falsePositiveCount / alerts.length : 0;
    
    // Calculate average response time (simplified)
    const avgResponseTime = responseCount > 0 ? totalResponseTime / responseCount : 0;
    
    return {
      total: alerts.length,
      byType,
      bySeverity,
      byRule,
      activeCount,
      acknowledgedCount,
      averageResponseTime: avgResponseTime,
      falsePositiveRate,
    };
  }

  /**
   * Get alert history
   */
  getHistory(
    filter?: {
      limit?: number;
      type?: AlertType;
      severity?: AlertSeverity;
      acknowledged?: boolean;
    }
  ): MonitoringAlert[] {
    let alerts = [...this.alertHistory];
    
    // Apply filters
    if (filter) {
      if (filter.type) {
        alerts = alerts.filter(a => a.type === filter.type);
      }
      if (filter.severity) {
        alerts = alerts.filter(a => a.severity === filter.severity);
      }
      if (filter.acknowledged !== undefined) {
        alerts = alerts.filter(a => a.acknowledged === filter.acknowledged);
      }
      if (filter.limit) {
        alerts = alerts.slice(-filter.limit);
      }
    }
    
    return alerts.sort((a, b) => b.timestamp - a.timestamp);
  }

  /**
   * Get active rules
   */
  getRules(enabled?: boolean): AlertRule[] {
    const rules = Array.from(this.rules.values());
    
    if (enabled !== undefined) {
      return rules.filter(r => r.enabled === enabled);
    }
    
    return rules;
  }

  /**
   * Test a rule against sample data
   */
  testRule(
    ruleId: string,
    testData: any
  ): {
    matches: boolean;
    reason?: string;
  } {
    const rule = this.rules.get(ruleId);
    if (!rule) {
      return { matches: false, reason: 'Rule not found' };
    }
    
    const matches = this.evaluateCondition(rule.condition, testData);
    
    return {
      matches,
      reason: matches ? 'Condition met' : 'Condition not met',
    };
  }

  /**
   * Clear alert history
   */
  clearHistory(olderThan?: number): number {
    const originalSize = this.alertHistory.length;
    
    if (olderThan) {
      this.alertHistory = this.alertHistory.filter(
        a => a.timestamp >= olderThan
      );
    } else {
      this.alertHistory = [];
    }
    
    const removed = originalSize - this.alertHistory.length;
    
    if (removed > 0) {
      this.emit('history:cleared', { removed });
    }
    
    return removed;
  }

  /**
   * Export configuration
   */
  export(): {
    rules: AlertRule[];
    subscriptions: AlertSubscription[];
    statistics: AlertStatistics;
  } {
    return {
      rules: Array.from(this.rules.values()),
      subscriptions: Array.from(this.subscriptions.values()).map(s => ({
        ...s,
        handler: undefined, // Don't export functions
      })) as AlertSubscription[],
      statistics: this.getStatistics(),
    };
  }

  /**
   * Import configuration
   */
  import(data: {
    rules?: AlertRule[];
    subscriptions?: Omit<AlertSubscription, 'handler'>[];
  }): void {
    if (data.rules) {
      for (const rule of data.rules) {
        this.addRule(rule);
      }
    }
    
    this.emit('config:imported', {
      rules: data.rules?.length || 0,
      subscriptions: data.subscriptions?.length || 0,
    });
  }

  // Private helper methods

  private initializeDefaultRules(): void {
    // Critical low confidence rule
    this.addRule({
      id: 'critical_low_confidence',
      name: 'Critical Low Confidence',
      description: 'Alert when confidence drops below critical threshold',
      enabled: true,
      condition: {
        type: 'threshold',
        metric: 'confidence',
        operator: 'lt',
        value: 0.2,
      },
      action: {
        type: 'escalate',
        target: 'system',
      },
    });
    
    // High error rate rule
    this.addRule({
      id: 'high_error_rate',
      name: 'High Error Rate',
      description: 'Alert when error rate exceeds threshold',
      enabled: true,
      condition: {
        type: 'threshold',
        metric: 'error',
        operator: 'gt',
        value: 0.4,
      },
      action: {
        type: 'notify',
        target: 'monitoring',
      },
      cooldown: 60000, // 1 minute
    });
    
    // System health rule
    this.addRule({
      id: 'system_health',
      name: 'System Health Check',
      description: 'Alert on system health issues',
      enabled: true,
      condition: {
        type: 'pattern',
        metric: 'health',
        operator: 'lt',
        value: 50,
        duration: 300000, // 5 minutes
      },
      action: {
        type: 'escalate',
        target: 'admin',
      },
      maxAlerts: 3,
      timeWindow: 3600000, // 1 hour
    });
  }

  private findMatchingRules(alert: MonitoringAlert): AlertRule[] {
    const matching: AlertRule[] = [];
    
    for (const rule of this.rules.values()) {
      if (!rule.enabled) continue;
      
      // Check if rule condition matches alert
      const conditionData = {
        type: alert.type,
        severity: alert.severity,
        value: alert.value,
        threshold: alert.threshold,
        taskId: alert.taskId,
      };
      
      if (this.evaluateCondition(rule.condition, conditionData)) {
        matching.push(rule);
      }
    }
    
    return matching;
  }

  private evaluateCondition(condition: AlertCondition, data: any): boolean {
    switch (condition.type) {
      case 'threshold':
        return this.evaluateThreshold(condition, data);
      
      case 'pattern':
        return this.evaluatePattern(condition, data);
      
      case 'composite':
        return this.evaluateComposite(condition, data);
      
      case 'custom':
        return condition.customEvaluator ? condition.customEvaluator(data) : false;
      
      default:
        return false;
    }
  }

  private evaluateThreshold(condition: AlertCondition, data: any): boolean {
    const value = data[condition.metric] ?? data.value;
    const threshold = condition.value;
    
    switch (condition.operator) {
      case 'lt':
        return value < threshold;
      case 'lte':
        return value <= threshold;
      case 'gt':
        return value > threshold;
      case 'gte':
        return value >= threshold;
      case 'eq':
        return value === threshold;
      case 'neq':
        return value !== threshold;
      default:
        return false;
    }
  }

  private evaluatePattern(condition: AlertCondition, data: any): boolean {
    // Simplified pattern matching
    const value = data[condition.metric] ?? data.value;
    
    if (condition.operator === 'contains') {
      return String(value).includes(String(condition.value));
    }
    
    if (condition.operator === 'matches') {
      const regex = new RegExp(String(condition.value));
      return regex.test(String(value));
    }
    
    return this.evaluateThreshold(condition, data);
  }

  private evaluateComposite(condition: AlertCondition, data: any): boolean {
    // For composite conditions, would need sub-conditions
    // Simplified for now
    return this.evaluateThreshold(condition, data);
  }

  private shouldTriggerRule(rule: AlertRule): boolean {
    const history = this.ruleHistory.get(rule.id);
    if (!history) return true;
    
    const now = Date.now();
    
    // Check cooldown
    if (rule.cooldown && now - history.lastTriggered < rule.cooldown) {
      return false;
    }
    
    // Check max alerts per time window
    if (rule.maxAlerts && rule.timeWindow) {
      if (now - history.windowStart > rule.timeWindow) {
        // Reset window
        history.windowStart = now;
        history.triggerCount = 0;
      }
      
      if (history.triggerCount >= rule.maxAlerts) {
        return false;
      }
    }
    
    return true;
  }

  private executeRuleAction(rule: AlertRule, alert: MonitoringAlert): void {
    switch (rule.action.type) {
      case 'notify':
        this.executeNotify(rule, alert);
        break;
      
      case 'escalate':
        this.executeEscalate(rule, alert);
        break;
      
      case 'remediate':
        this.executeRemediate(rule, alert);
        break;
      
      case 'custom':
        if (rule.action.customHandler) {
          rule.action.customHandler(alert);
        }
        break;
    }
    
    this.emit('rule:executed', {
      rule: rule.id,
      alert: alert.id,
      action: rule.action.type,
    });
  }

  private executeNotify(rule: AlertRule, alert: MonitoringAlert): void {
    this.emit('notification', {
      target: rule.action.target,
      alert,
      template: rule.action.template,
      metadata: rule.action.metadata,
    });
  }

  private executeEscalate(rule: AlertRule, alert: MonitoringAlert): void {
    // Upgrade severity
    const severityOrder = ['info', 'warning', 'error', 'critical'];
    const currentIndex = severityOrder.indexOf(alert.severity);
    
    if (currentIndex < severityOrder.length - 1) {
      alert.severity = severityOrder[currentIndex + 1] as AlertSeverity;
    }
    
    this.emit('escalation', {
      target: rule.action.target,
      alert,
      originalSeverity: severityOrder[currentIndex],
      newSeverity: alert.severity,
    });
  }

  private executeRemediate(rule: AlertRule, alert: MonitoringAlert): void {
    this.emit('remediation', {
      alert,
      action: rule.action.metadata?.action || 'default',
      target: rule.action.target,
    });
  }

  private updateRuleHistory(rule: AlertRule): void {
    const history = this.ruleHistory.get(rule.id);
    if (history) {
      history.lastTriggered = Date.now();
      history.triggerCount++;
    }
  }

  private notifySubscribers(alert: MonitoringAlert): void {
    for (const subscription of this.subscriptions.values()) {
      if (this.matchesSubscriptionFilter(alert, subscription.filter)) {
        try {
          subscription.handler(alert);
        } catch (error) {
          console.error(`Subscription ${subscription.id} handler error:`, error);
        }
      }
    }
  }

  private matchesSubscriptionFilter(
    alert: MonitoringAlert,
    filter?: AlertSubscription['filter']
  ): boolean {
    if (!filter) return true;
    
    if (filter.types && !filter.types.includes(alert.type)) {
      return false;
    }
    
    if (filter.severities && !filter.severities.includes(alert.severity)) {
      return false;
    }
    
    return true;
  }

  private processQueue(): void {
    if (this.processing || this.alertQueue.length === 0) {
      return;
    }
    
    this.processing = true;
    
    while (this.alertQueue.length > 0) {
      const alert = this.alertQueue.shift();
      if (alert) {
        this.processAlert(alert);
      }
    }
    
    this.processing = false;
  }

  private limitHistorySize(): void {
    if (this.alertHistory.length > this.maxHistorySize) {
      this.alertHistory = this.alertHistory.slice(-this.maxHistorySize);
    }
  }

  private generateSubscriptionId(): string {
    return `sub_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}
