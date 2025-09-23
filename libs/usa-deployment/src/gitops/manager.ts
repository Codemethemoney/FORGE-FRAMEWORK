/**
 * GitOps Manager
 * 
 * Manages GitOps workflows for continuous deployment
 * 
 * @module usa-deployment/gitops/manager
 * @version 1.0.0
 */

import { EventEmitter } from 'events';
import { Octokit } from '@octokit/rest';
import * as yaml from 'js-yaml';
import { createLogger } from '../utils/logger';
import { DeploymentOrchestrator, DeploymentConfig } from '../orchestrator';

export interface GitOpsConfig {
  repoUrl: string;
  branch: string;
  path: string;
  autoDeploy: boolean;
  webhookSecret?: string;
  pollingInterval?: number;
}

export interface GitChange {
  type: 'added' | 'modified' | 'deleted';
  file: string;
  description: string;
  sha: string;
}

export interface SyncResult {
  changes: GitChange[];
  deployments: DeploymentResult[];
}

interface DeploymentResult {
  file: string;
  success: boolean;
  deploymentId?: string;
  error?: string;
}

/**
 * GitOps Manager for continuous deployment
 */
export class GitOpsManager extends EventEmitter {
  private logger = createLogger('GitOpsManager');
  private orchestrator: DeploymentOrchestrator;
  private github: Octokit;
  private config?: GitOpsConfig;
  private lastSync?: Date;
  private syncInterval?: NodeJS.Timer;
  
  constructor(orchestrator: DeploymentOrchestrator) {
    super();
    this.orchestrator = orchestrator;
    this.github = new Octokit({
      auth: process.env.GITHUB_TOKEN
    });
  }
  
  /**
   * Initialize GitOps with configuration
   */
  async initialize(config: GitOpsConfig): Promise<void> {
    this.config = config;
    this.logger.info(`Initializing GitOps for ${config.repoUrl}`);
    
    // Parse repository information
    const { owner, repo } = this.parseRepoUrl(config.repoUrl);
    
    // Verify repository access
    await this.github.repos.get({ owner, repo });
    
    // Set up polling if configured
    if (config.pollingInterval) {
      this.startPolling(config.pollingInterval);
    }
    
    this.emit('initialized', { config });
  }
  
  /**
   * Sync with Git repository
   */
  async sync(config?: GitOpsConfig): Promise<GitChange[]> {
    const syncConfig = config || this.config;
    if (!syncConfig) {
      throw new Error('GitOps configuration not provided');
    }
    
    this.logger.info('Starting GitOps sync');
    const startTime = Date.now();
    
    try {
      const { owner, repo } = this.parseRepoUrl(syncConfig.repoUrl);
      
      // Get latest commit on branch
      const { data: branch } = await this.github.repos.getBranch({
        owner,
        repo,
        branch: syncConfig.branch
      });
      
      const latestCommit = branch.commit.sha;
      
      // Get changes since last sync
      const changes = await this.getChanges(
        owner,
        repo,
        syncConfig.branch,
        syncConfig.path,
        this.lastSync
      );
      
      // Process changes if auto-deploy is enabled
      const deploymentResults: DeploymentResult[] = [];
      
      if (syncConfig.autoDeploy && changes.length > 0) {
        this.logger.info(`Auto-deploying ${changes.length} changes`);
        
        for (const change of changes) {
          if (change.type !== 'deleted') {
            try {
              const config = await this.fetchConfig(
                owner,
                repo,
                syncConfig.branch,
                change.file
              );
              
              const result = await this.orchestrator.deploy(config);
              
              deploymentResults.push({
                file: change.file,
                success: result.success,
                deploymentId: result.deploymentId,
                error: result.errors?.[0]?.message
              });
              
              this.emit('deployment:completed', {
                change,
                result
              });
            } catch (error) {
              deploymentResults.push({
                file: change.file,
                success: false,
                error: error instanceof Error ? error.message : 'Unknown error'
              });
              
              this.emit('deployment:failed', {
                change,
                error
              });
            }
          }
        }
      }
      
      // Update last sync time
      this.lastSync = new Date();
      
      const duration = Date.now() - startTime;
      this.logger.info(`GitOps sync completed in ${duration}ms`);
      
      this.emit('sync:completed', {
        changes,
        deployments: deploymentResults,
        duration
      });
      
      return changes;
    } catch (error) {
      this.logger.error(`GitOps sync failed: ${error}`);
      this.emit('sync:failed', { error });
      throw error;
    }
  }
  
  /**
   * Start polling for changes
   */
  private startPolling(intervalMs: number): void {
    this.logger.info(`Starting GitOps polling (interval: ${intervalMs}ms)`);
    
    this.syncInterval = setInterval(async () => {
      try {
        await this.sync();
      } catch (error) {
        this.logger.error(`Polling sync failed: ${error}`);
      }
    }, intervalMs);
  }
  
  /**
   * Stop polling
   */
  stopPolling(): void {
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
      this.syncInterval = undefined;
      this.logger.info('GitOps polling stopped');
    }
  }
  
  /**
   * Get changes since last sync
   */
  private async getChanges(
    owner: string,
    repo: string,
    branch: string,
    path: string,
    since?: Date
  ): Promise<GitChange[]> {
    const changes: GitChange[] = [];
    
    // Get commits since last sync
    const { data: commits } = await this.github.repos.listCommits({
      owner,
      repo,
      sha: branch,
      path,
      since: since?.toISOString()
    });
    
    // Process each commit to find changes
    for (const commit of commits) {
      const { data: commitDetail } = await this.github.repos.getCommit({
        owner,
        repo,
        ref: commit.sha
      });
      
      for (const file of commitDetail.files || []) {
        if (file.filename.startsWith(path)) {
          changes.push({
            type: file.status === 'added' ? 'added' :
                  file.status === 'removed' ? 'deleted' : 'modified',
            file: file.filename,
            description: commit.commit.message,
            sha: commit.sha
          });
        }
      }
    }
    
    return changes;
  }
  
  /**
   * Fetch deployment configuration from repository
   */
  private async fetchConfig(
    owner: string,
    repo: string,
    branch: string,
    path: string
  ): Promise<DeploymentConfig> {
    const { data: file } = await this.github.repos.getContent({
      owner,
      repo,
      path,
      ref: branch
    });
    
    if ('content' in file && file.content) {
      const content = Buffer.from(file.content, 'base64').toString();
      
      if (path.endsWith('.yaml') || path.endsWith('.yml')) {
        return yaml.load(content) as DeploymentConfig;
      } else if (path.endsWith('.json')) {
        return JSON.parse(content);
      } else {
        throw new Error(`Unsupported file format: ${path}`);
      }
    } else {
      throw new Error(`Unable to fetch content for ${path}`);
    }
  }
  
  /**
   * Parse repository URL
   */
  private parseRepoUrl(url: string): { owner: string; repo: string } {
    const match = url.match(/github\.com[:/]([^/]+)\/([^/.]+)/);
    if (!match) {
      throw new Error(`Invalid GitHub repository URL: ${url}`);
    }
    
    return {
      owner: match[1],
      repo: match[2]
    };
  }
  
  /**
   * Handle webhook from GitHub
   */
  async handleWebhook(payload: any, signature: string): Promise<void> {
    if (!this.config?.webhookSecret) {
      throw new Error('Webhook secret not configured');
    }
    
    // Verify webhook signature
    const crypto = require('crypto');
    const expectedSignature = `sha256=${crypto
      .createHmac('sha256', this.config.webhookSecret)
      .update(JSON.stringify(payload))
      .digest('hex')}`;
    
    if (signature !== expectedSignature) {
      throw new Error('Invalid webhook signature');
    }
    
    // Handle push event
    if (payload.ref === `refs/heads/${this.config.branch}`) {
      this.logger.info('Webhook received: triggering sync');
      await this.sync();
    }
  }
  
  /**
   * Create deployment pull request
   */
  async createDeploymentPR(
    config: DeploymentConfig,
    message: string
  ): Promise<number> {
    if (!this.config) {
      throw new Error('GitOps not configured');
    }
    
    const { owner, repo } = this.parseRepoUrl(this.config.repoUrl);
    
    // Create a new branch
    const branchName = `deploy/${config.name}-${config.version}-${Date.now()}`;
    const { data: ref } = await this.github.git.getRef({
      owner,
      repo,
      ref: `heads/${this.config.branch}`
    });
    
    await this.github.git.createRef({
      owner,
      repo,
      ref: `refs/heads/${branchName}`,
      sha: ref.object.sha
    });
    
    // Create deployment file
    const filePath = `${this.config.path}/${config.name}.yaml`;
    const content = Buffer.from(yaml.dump(config)).toString('base64');
    
    await this.github.repos.createOrUpdateFileContents({
      owner,
      repo,
      path: filePath,
      message,
      content,
      branch: branchName
    });
    
    // Create pull request
    const { data: pr } = await this.github.pulls.create({
      owner,
      repo,
      title: `Deploy ${config.name} v${config.version}`,
      body: `## Deployment Configuration\n\n${message}\n\n### Details\n- Application: ${config.name}\n- Version: ${config.version}\n- Environment: ${config.environment}\n- Strategy: ${config.strategy}`,
      head: branchName,
      base: this.config.branch
    });
    
    this.logger.info(`Created deployment PR #${pr.number}`);
    return pr.number;
  }
  
  /**
   * Approve and merge deployment PR
   */
  async mergeDeploymentPR(prNumber: number): Promise<void> {
    if (!this.config) {
      throw new Error('GitOps not configured');
    }
    
    const { owner, repo } = this.parseRepoUrl(this.config.repoUrl);
    
    // Approve PR
    await this.github.pulls.createReview({
      owner,
      repo,
      pull_number: prNumber,
      event: 'APPROVE'
    });
    
    // Merge PR
    await this.github.pulls.merge({
      owner,
      repo,
      pull_number: prNumber,
      merge_method: 'squash'
    });
    
    this.logger.info(`Merged deployment PR #${prNumber}`);
  }
}

export default GitOpsManager;