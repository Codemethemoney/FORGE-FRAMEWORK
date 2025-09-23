/**
 * @fileoverview Version control integration for rollback operations
 * @module @forge/usa-rollback/version-control
 * @version 1.0.0
 */

import { simpleGit, SimpleGit, LogResult, DefaultLogFields } from 'simple-git';
import * as path from 'path';
import * as fs from 'fs-extra';
import { USAContract } from '@forge/usa-contracts';
import { ContractState, Snapshot } from './types';

/**
 * Git integration options
 */
export interface GitIntegrationOptions {
  repoPath?: string;
  remote?: string;
  branch?: string;
  author?: string;
  email?: string;
  logger?: any;
}

/**
 * Git commit info
 */
export interface GitCommitInfo {
  hash: string;
  date: Date;
  message: string;
  author: string;
  email: string;
  files: string[];
}

/**
 * Git tag info
 */
export interface GitTagInfo {
  name: string;
  commit: string;
  date: Date;
  message: string;
}

/**
 * Manages version control integration for rollback operations
 */
export class VersionControl {
  private readonly git: SimpleGit;
  private readonly repoPath: string;
  private readonly remote: string;
  private readonly branch: string;
  private readonly author: string;
  private readonly email: string;
  private readonly logger: any;

  constructor(options: GitIntegrationOptions = {}) {
    this.repoPath = options.repoPath || process.cwd();
    this.remote = options.remote || 'origin';
    this.branch = options.branch || 'main';
    this.author = options.author || 'FORGE Rollback System';
    this.email = options.email || 'rollback@forge-framework.io';
    this.logger = options.logger || console;
    
    this.git = simpleGit(this.repoPath);
    this.configure();
  }

  /**
   * Configure Git
   */
  private async configure(): Promise<void> {
    try {
      await this.git.addConfig('user.name', this.author, false);
      await this.git.addConfig('user.email', this.email, false);
    } catch (error) {
      this.logger.warn('Failed to configure Git:', error);
    }
  }

  /**
   * Create a rollback commit
   */
  public async createRollbackCommit(
    contractId: string,
    targetVersion: string,
    files: string[]
  ): Promise<GitCommitInfo> {
    try {
      // Add files
      await this.git.add(files);
      
      // Create commit message
      const message = `rollback: ${contractId} to version ${targetVersion}

Contract: ${contractId}
Target Version: ${targetVersion}
Timestamp: ${new Date().toISOString()}
Type: Automated Rollback`;
      
      // Commit
      await this.git.commit(message);
      
      // Get commit info
      const log = await this.git.log({ maxCount: 1 });
      const latest = log.latest;
      
      if (!latest) {
        throw new Error('Failed to get latest commit');
      }
      
      return {
        hash: latest.hash,
        date: new Date(latest.date),
        message: latest.message,
        author: latest.author_name,
        email: latest.author_email,
        files
      };
    } catch (error) {
      this.logger.error('Failed to create rollback commit:', error);
      throw error;
    }
  }

  /**
   * Tag a version
   */
  public async tagVersion(
    version: string,
    message: string
  ): Promise<GitTagInfo> {
    try {
      const tagName = `v${version}`;
      
      // Create annotated tag
      await this.git.addAnnotatedTag(tagName, message);
      
      // Get tag info
      const tags = await this.git.tags(['--points-at', 'HEAD']);
      const tagInfo = await this.git.show([tagName]);
      
      return {
        name: tagName,
        commit: 'HEAD',
        date: new Date(),
        message
      };
    } catch (error) {
      this.logger.error(`Failed to tag version ${version}:`, error);
      throw error;
    }
  }

  /**
   * Get version history for a contract
   */
  public async getVersionHistory(
    contractId: string,
    limit: number = 10
  ): Promise<GitCommitInfo[]> {
    try {
      const contractPath = this.getContractPath(contractId);
      const log = await this.git.log({
        file: contractPath,
        maxCount: limit
      });
      
      return log.all.map(commit => ({
        hash: commit.hash,
        date: new Date(commit.date),
        message: commit.message,
        author: commit.author_name,
        email: commit.author_email,
        files: []
      }));
    } catch (error) {
      this.logger.error(`Failed to get version history for ${contractId}:`, error);
      return [];
    }
  }

  /**
   * Checkout specific version
   */
  public async checkoutVersion(
    version: string
  ): Promise<void> {
    try {
      await this.git.checkout(version);
      this.logger.info(`Checked out version: ${version}`);
    } catch (error) {
      this.logger.error(`Failed to checkout version ${version}:`, error);
      throw error;
    }
  }

  /**
   * Create a rollback branch
   */
  public async createRollbackBranch(
    contractId: string,
    targetVersion: string
  ): Promise<string> {
    try {
      const branchName = `rollback/${contractId}/${targetVersion}/${Date.now()}`;
      
      // Create and checkout new branch
      await this.git.checkoutBranch(branchName, 'HEAD');
      
      this.logger.info(`Created rollback branch: ${branchName}`);
      return branchName;
    } catch (error) {
      this.logger.error('Failed to create rollback branch:', error);
      throw error;
    }
  }

  /**
   * Merge rollback branch
   */
  public async mergeRollbackBranch(
    branchName: string,
    deleteAfterMerge: boolean = true
  ): Promise<void> {
    try {
      // Checkout main branch
      await this.git.checkout(this.branch);
      
      // Merge rollback branch
      await this.git.merge([branchName, '--no-ff']);
      
      // Delete branch if requested
      if (deleteAfterMerge) {
        await this.git.deleteLocalBranch(branchName);
      }
      
      this.logger.info(`Merged rollback branch: ${branchName}`);
    } catch (error) {
      this.logger.error(`Failed to merge rollback branch ${branchName}:`, error);
      throw error;
    }
  }

  /**
   * Stash current changes
   */
  public async stashChanges(message: string): Promise<void> {
    try {
      await this.git.stash(['push', '-m', message]);
      this.logger.info(`Stashed changes: ${message}`);
    } catch (error) {
      this.logger.error('Failed to stash changes:', error);
      throw error;
    }
  }

  /**
   * Apply stashed changes
   */
  public async applyStash(stashRef?: string): Promise<void> {
    try {
      if (stashRef) {
        await this.git.stash(['apply', stashRef]);
      } else {
        await this.git.stash(['pop']);
      }
      this.logger.info('Applied stashed changes');
    } catch (error) {
      this.logger.error('Failed to apply stash:', error);
      throw error;
    }
  }

  /**
   * Get file diff between versions
   */
  public async getDiff(
    fromVersion: string,
    toVersion: string,
    file?: string
  ): Promise<string> {
    try {
      const args = [fromVersion, toVersion];
      if (file) {
        args.push('--', file);
      }
      
      const diff = await this.git.diff(args);
      return diff;
    } catch (error) {
      this.logger.error(`Failed to get diff between ${fromVersion} and ${toVersion}:`, error);
      return '';
    }
  }

  /**
   * Revert to specific commit
   */
  public async revertToCommit(
    commitHash: string,
    createBackup: boolean = true
  ): Promise<void> {
    try {
      if (createBackup) {
        // Create backup branch
        const backupBranch = `backup/${Date.now()}`;
        await this.git.checkoutBranch(backupBranch, 'HEAD');
        await this.git.checkout(this.branch);
      }
      
      // Revert to commit
      await this.git.revert(commitHash);
      
      this.logger.info(`Reverted to commit: ${commitHash}`);
    } catch (error) {
      this.logger.error(`Failed to revert to commit ${commitHash}:`, error);
      throw error;
    }
  }

  /**
   * Push changes to remote
   */
  public async pushChanges(
    force: boolean = false
  ): Promise<void> {
    try {
      const args = [this.remote, this.branch];
      if (force) {
        args.push('--force-with-lease');
      }
      
      await this.git.push(args);
      this.logger.info('Pushed changes to remote');
    } catch (error) {
      this.logger.error('Failed to push changes:', error);
      throw error;
    }
  }

  /**
   * Pull changes from remote
   */
  public async pullChanges(): Promise<void> {
    try {
      await this.git.pull(this.remote, this.branch);
      this.logger.info('Pulled changes from remote');
    } catch (error) {
      this.logger.error('Failed to pull changes:', error);
      throw error;
    }
  }

  /**
   * Create snapshot commit
   */
  public async createSnapshotCommit(
    snapshot: Snapshot
  ): Promise<GitCommitInfo> {
    const message = `snapshot: ${snapshot.contractId}@${snapshot.version}

Snapshot ID: ${snapshot.id}
Contract: ${snapshot.contractId}
Version: ${snapshot.version}
Type: ${snapshot.type}
Hash: ${snapshot.hash}
Timestamp: ${new Date(snapshot.timestamp).toISOString()}`;
    
    // Add snapshot metadata to repository
    const snapshotFile = path.join(
      this.repoPath,
      '.forge',
      'snapshots',
      `${snapshot.id}.json`
    );
    
    await fs.ensureDir(path.dirname(snapshotFile));
    await fs.writeJson(snapshotFile, snapshot, { spaces: 2 });
    
    return this.createRollbackCommit(
      snapshot.contractId,
      snapshot.version,
      [snapshotFile]
    );
  }

  /**
   * Get contract file path
   */
  private getContractPath(contractId: string): string {
    return path.join(
      this.repoPath,
      'contracts',
      `${contractId}.contract.yaml`
    );
  }

  /**
   * Check if repository is clean
   */
  public async isClean(): Promise<boolean> {
    try {
      const status = await this.git.status();
      return status.isClean();
    } catch (error) {
      this.logger.error('Failed to check repository status:', error);
      return false;
    }
  }

  /**
   * Get current branch
   */
  public async getCurrentBranch(): Promise<string> {
    try {
      const branch = await this.git.branch();
      return branch.current;
    } catch (error) {
      this.logger.error('Failed to get current branch:', error);
      return '';
    }
  }

  /**
   * Get commit message for hash
   */
  public async getCommitMessage(hash: string): Promise<string> {
    try {
      const log = await this.git.log({ from: hash, to: hash });
      return log.latest?.message || '';
    } catch (error) {
      this.logger.error(`Failed to get commit message for ${hash}:`, error);
      return '';
    }
  }

  /**
   * Archive repository state
   */
  public async archiveState(
    outputPath: string,
    ref: string = 'HEAD'
  ): Promise<void> {
    try {
      await this.git.raw([
        'archive',
        '--format=tar.gz',
        '--output=' + outputPath,
        ref
      ]);
      
      this.logger.info(`Archived repository state to: ${outputPath}`);
    } catch (error) {
      this.logger.error('Failed to archive repository state:', error);
      throw error;
    }
  }
}
