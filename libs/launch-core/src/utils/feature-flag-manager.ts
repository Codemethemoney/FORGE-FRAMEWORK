/**
 * Feature Flag Manager
 * Manages feature flags during deployment
 */

import { FeatureFlag } from '../types';

export interface GradualEnablementConfig {
  startPercentage: number;
  endPercentage: number;
  incrementPercentage: number;
  incrementInterval: number;
}

export class FeatureFlagManager {
  private flags: Map<string, FeatureFlag> = new Map();

  constructor(features: FeatureFlag[]) {
    features.forEach(flag => {
      this.flags.set(flag.id, flag);
    });
  }

  async createOrUpdate(flag: FeatureFlag): Promise<void> {
    this.flags.set(flag.id, flag);
    console.log(`Feature flag ${flag.id} updated: ${flag.enabled ? 'enabled' : 'disabled'} at ${flag.percentage}%`);
  }

  async enableGradually(config: GradualEnablementConfig): Promise<void> {
    console.log('Starting gradual feature enablement');
    
    let currentPercentage = config.startPercentage;
    
    while (currentPercentage < config.endPercentage) {
      // Update all flags to current percentage
      for (const flag of this.flags.values()) {
        flag.percentage = currentPercentage;
        await this.createOrUpdate(flag);
      }
      
      // Wait before next increment
      await new Promise(resolve => setTimeout(resolve, config.incrementInterval));
      
      // Increment percentage
      currentPercentage = Math.min(
        currentPercentage + config.incrementPercentage,
        config.endPercentage
      );
    }
    
    // Set to final percentage
    for (const flag of this.flags.values()) {
      flag.percentage = config.endPercentage;
      flag.enabled = true;
      await this.createOrUpdate(flag);
    }
    
    console.log('Feature enablement completed');
  }

  async disable(flagId: string): Promise<void> {
    const flag = this.flags.get(flagId);
    if (flag) {
      flag.enabled = false;
      flag.percentage = 0;
      await this.createOrUpdate(flag);
    }
  }

  async disableAll(): Promise<void> {
    for (const flag of this.flags.values()) {
      await this.disable(flag.id);
    }
  }

  getFlag(flagId: string): FeatureFlag | undefined {
    return this.flags.get(flagId);
  }

  getAllFlags(): FeatureFlag[] {
    return Array.from(this.flags.values());
  }
}