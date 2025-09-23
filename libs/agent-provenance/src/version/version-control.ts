/**
 * @fileoverview Version control integration for provenance tracking
 * @module @forge/agent-provenance/version
 * @description Integrates with Git, GitHub, and GitLab for version tracking
 */

import { v4 as uuidv4 } from 'uuid';
import simpleGit, { SimpleGit, LogResult, DiffResult } from 'simple-git';
import { Octokit } from '@octokit/rest';
import { TCode, TCodeHash } from '@forge/tcode-core';
import {
  VersionControlInfo,
  FileChange,
  Actor,
  ActorType,
  ProvenanceEntry,
  ProvenanceType,
  ProvenanceStatus
} from '../types';
import { VersionControlError, NetworkError } from '../errors';

/**
 * Version control configuration
 */
export interface VersionControlConfig {
  system: 'git' | 'github' | 'gitlab';
  repository: string;
  branch?: string;
  remote?: string;
  authentication?: {
    type: 'token' | 'ssh' | 'basic';
    token?: string;
    username?: string;
    password?: string;
    sshKey?: string;
  };
  webhooks?: {
    enabled: boolean;
    url?: string;
    secret?: string;
    events?: string[];
  };
  autoTrack?: boolean;
  trackingInterval?: number;
}

/**
 * Commit analysis result
 */
export interface CommitAnalysis {
  commit: VersionControlInfo;
  complexity: number;
  risk: 'low' | 'medium' | 'high';
  category: string;
  issues: string[];
  suggestions: string[];
}

/**
 * Pull request information
 */
export interface PullRequestInfo {
  id: string;
  number: number;
  title: string;
  description: string;
  author: Actor;
  reviewers: Actor[];
  status: 'open' | 'closed' | 'merged';
  createdAt: Date;
  mergedAt?: Date;
  commits: VersionControlInfo[];
  comments: number;
  approved: boolean;
  checks: {
    name: string;
    status: 'pending' | 'success' | 'failure';
    conclusion?: string;
  }[];
}

/**
 * Version control integration implementation
 */
export class VersionControlIntegration {
  private git?: SimpleGit;
  private github?: Octokit;
  private config: VersionControlConfig;
  private tcode: TCode;
  private trackingTimer?: NodeJS.Timer;
  private lastCommit?: string;
  private commitCache: Map<string, VersionControlInfo> = new Map();

  constructor(config: VersionControlConfig) {
    this.config = config;
    this.tcode = new TCode();
    
    // Initialize based on system
    this.initialize();

    // Start auto-tracking if enabled
    if (config.autoTrack) {
      this.startAutoTracking();
    }
  }

  /**
   * Initialize version control system
   */
  private async initialize(): Promise<void> {
    switch (this.config.system) {
      case 'git':
        this.initializeGit();
        break;
      case 'github':
        await this.initializeGitHub();
        break;
      case 'gitlab':
        await this.initializeGitLab();
        break;
      default:
        throw new VersionControlError(
          `Unsupported version control system: ${this.config.system}`,
          this.config.system,
          'initialize'
        );
    }
  }

  /**
   * Initialize Git
   */
  private initializeGit(): void {
    this.git = simpleGit(this.config.repository);

    // Configure authentication if provided
    if (this.config.authentication) {
      if (this.config.authentication.type === 'basic') {
        // Set up basic auth
        const remote = this.config.remote ?? 'origin';
        const { username, password } = this.config.authentication;
        if (username && password) {
          const authUrl = `https://${username}:${password}@${this.config.repository}`;
          this.git.remote(['set-url', remote, authUrl]);
        }
      }
      // SSH and token auth are handled by system git config
    }
  }

  /**
   * Initialize GitHub integration
   */
  private async initializeGitHub(): Promise<void> {
    if (!this.config.authentication?.token) {
      throw new VersionControlError(
        'GitHub token required for GitHub integration',
        'github',
        'initialize'
      );
    }

    this.github = new Octokit({
      auth: this.config.authentication.token
    });

    // Also initialize git for local operations
    this.initializeGit();
  }

  /**
   * Initialize GitLab integration
   */
  private async initializeGitLab(): Promise<void> {
    // GitLab integration would be implemented similarly
    throw new VersionControlError(
      'GitLab integration not yet implemented',
      'gitlab',
      'initialize'
    );
  }

  /**
   * Get current commit information
   */
  async getCurrentCommit(): Promise<VersionControlInfo> {
    if (!this.git) {
      throw new VersionControlError(
        'Git not initialized',
        this.config.system,
        'getCurrentCommit'
      );
    }

    const log = await this.git.log({ maxCount: 1 });
    if (!log.latest) {
      throw new VersionControlError(
        'No commits found',
        this.config.system,
        'getCurrentCommit'
      );
    }

    return await this.convertGitCommit(log.latest);
  }

  /**
   * Get commit history
   */
  async getCommitHistory(
    limit = 100,
    since?: Date,
    until?: Date
  ): Promise<VersionControlInfo[]> {
    if (!this.git) {
      throw new VersionControlError(
        'Git not initialized',
        this.config.system,
        'getCommitHistory'
      );
    }

    const options: any = { maxCount: limit };
    if (since) {
      options.from = since.toISOString();
    }
    if (until) {
      options.to = until.toISOString();
    }

    const log = await this.git.log(options);
    const commits: VersionControlInfo[] = [];

    for (const commit of log.all) {
      commits.push(await this.convertGitCommit(commit));
    }

    return commits;
  }

  /**
   * Get file changes for a commit
   */
  async getCommitChanges(commitHash: string): Promise<FileChange[]> {
    if (!this.git) {
      throw new VersionControlError(
        'Git not initialized',
        this.config.system,
        'getCommitChanges'
      );
    }

    const diff = await this.git.diff([`${commitHash}^`, commitHash]);
    return this.parseDiff(diff);
  }

  /**
   * Track a commit as provenance
   */
  async trackCommit(commitHash: string): Promise<ProvenanceEntry> {
    const commit = await this.getCommitInfo(commitHash);
    
    const entry: ProvenanceEntry = {
      id: uuidv4(),
      type: ProvenanceType.CODE_MODIFICATION,
      timestamp: commit.timestamp,
      actor: commit.author,
      action: 'COMMIT',
      description: commit.message,
      hash: await this.tcode.hash(JSON.stringify(commit)),
      metadata: {
        commitHash: commit.commit,
        branch: commit.branch,
        repository: commit.repository,
        filesChanged: commit.files.length,
        additions: commit.stats.additions,
        deletions: commit.stats.deletions
      },
      tags: ['vcs', 'commit', commit.branch],
      version: '1.0',
      status: ProvenanceStatus.SUCCESS,
      evidence: {
        artifacts: await this.createCommitArtifacts(commit)
      }
    };

    return entry;
  }

  /**
   * Track a pull request
   */
  async trackPullRequest(prNumber: number): Promise<ProvenanceEntry> {
    if (!this.github) {
      throw new VersionControlError(
        'GitHub integration required for pull request tracking',
        'github',
        'trackPullRequest'
      );
    }

    const [owner, repo] = this.parseRepository();
    const { data: pr } = await this.github.pulls.get({
      owner,
      repo,
      pull_number: prNumber
    });

    const prInfo: PullRequestInfo = {
      id: pr.id.toString(),
      number: pr.number,
      title: pr.title,
      description: pr.body ?? '',
      author: {
        id: pr.user?.id.toString() ?? 'unknown',
        type: ActorType.USER,
        name: pr.user?.login ?? 'unknown',
        metadata: { avatar: pr.user?.avatar_url }
      },
      reviewers: [], // Would need to fetch separately
      status: pr.state as any,
      createdAt: new Date(pr.created_at),
      mergedAt: pr.merged_at ? new Date(pr.merged_at) : undefined,
      commits: [], // Would need to fetch separately
      comments: pr.comments,
      approved: pr.merged ?? false,
      checks: [] // Would need to fetch separately
    };

    const entry: ProvenanceEntry = {
      id: uuidv4(),
      type: ProvenanceType.CODE_MODIFICATION,
      timestamp: prInfo.createdAt,
      actor: prInfo.author,
      action: 'PULL_REQUEST',
      description: prInfo.title,
      hash: await this.tcode.hash(JSON.stringify(prInfo)),
      metadata: {
        pullRequestId: prInfo.id,
        pullRequestNumber: prInfo.number,
        repository: this.config.repository,
        status: prInfo.status,
        approved: prInfo.approved
      },
      tags: ['vcs', 'pull-request', prInfo.status],
      version: '1.0',
      status: prInfo.status === 'merged' 
        ? ProvenanceStatus.SUCCESS 
        : prInfo.status === 'closed'
        ? ProvenanceStatus.CANCELLED
        : ProvenanceStatus.IN_PROGRESS
    };

    return entry;
  }

  /**
   * Analyze commit for risk and complexity
   */
  async analyzeCommit(commitHash: string): Promise<CommitAnalysis> {
    const commit = await this.getCommitInfo(commitHash);
    const changes = await this.getCommitChanges(commitHash);

    // Calculate complexity based on changes
    let complexity = 0;
    let risk: CommitAnalysis['risk'] = 'low';
    const issues: string[] = [];
    const suggestions: string[] = [];

    // Analyze file changes
    for (const change of changes) {
      // Increase complexity based on file type and changes
      const weight = this.getFileWeight(change.path);
      complexity += weight * (change.additions + change.deletions);

      // Check for risky patterns
      if (this.isRiskyFile(change.path)) {
        issues.push(`High-risk file modified: ${change.path}`);
        risk = 'high';
      }

      // Large changes
      if (change.additions + change.deletions > 500) {
        issues.push(`Large change in ${change.path}: ${change.additions + change.deletions} lines`);
        suggestions.push('Consider breaking into smaller commits');
      }
    }

    // Analyze commit message
    const category = this.categorizeCommit(commit.message);
    
    if (commit.message.length < 10) {
      issues.push('Commit message too short');
      suggestions.push('Use descriptive commit messages');
    }

    if (!this.hasConventionalFormat(commit.message)) {
      suggestions.push('Consider using conventional commit format');
    }

    // Determine overall risk
    if (complexity > 1000) {
      risk = 'high';
    } else if (complexity > 300) {
      risk = 'medium';
    }

    return {
      commit,
      complexity,
      risk,
      category,
      issues,
      suggestions
    };
  }

  /**
   * Get blame information for a file
   */
  async getBlame(filePath: string): Promise<Array<{
    line: number;
    content: string;
    commit: string;
    author: Actor;
    timestamp: Date;
  }>> {
    if (!this.git) {
      throw new VersionControlError(
        'Git not initialized',
        this.config.system,
        'getBlame'
      );
    }

    const blameResult = await this.git.raw(['blame', '--line-porcelain', filePath]);
    return this.parseBlame(blameResult);
  }

  /**
   * Get branch information
   */
  async getBranches(): Promise<Array<{
    name: string;
    current: boolean;
    commit: string;
    remote?: string;
  }>> {
    if (!this.git) {
      throw new VersionControlError(
        'Git not initialized',
        this.config.system,
        'getBranches'
      );
    }

    const branches = await this.git.branch(['-a', '-v']);
    const result = [];

    for (const [name, branch] of Object.entries(branches.branches)) {
      result.push({
        name,
        current: branch.current,
        commit: branch.commit,
        remote: branch.name.startsWith('remotes/') ? branch.name : undefined
      });
    }

    return result;
  }

  /**
   * Get tag information
   */
  async getTags(): Promise<Array<{
    name: string;
    commit: string;
    message?: string;
    tagger?: Actor;
    date?: Date;
  }>> {
    if (!this.git) {
      throw new VersionControlError(
        'Git not initialized',
        this.config.system,
        'getTags'
      );
    }

    const tags = await this.git.tags(['--format=%(refname:short)|%(objectname)|%(taggername)|%(taggeremail)|%(taggerdate:iso)|%(subject)']);
    return this.parseTags(tags.all);
  }

  /**
   * Create webhook handler
   */
  createWebhookHandler(): (payload: any) => Promise<ProvenanceEntry> {
    return async (payload: any): Promise<ProvenanceEntry> => {
      // Validate webhook secret if configured
      if (this.config.webhooks?.secret) {
        // Implement HMAC validation
      }

      // Handle different webhook events
      let entry: ProvenanceEntry;

      switch (payload.action || payload.event) {
        case 'push':
          entry = await this.handlePushWebhook(payload);
          break;
        case 'pull_request':
          entry = await this.handlePullRequestWebhook(payload);
          break;
        case 'release':
          entry = await this.handleReleaseWebhook(payload);
          break;
        default:
          throw new VersionControlError(
            `Unsupported webhook event: ${payload.action || payload.event}`,
            this.config.system,
            'webhook'
          );
      }

      return entry;
    };
  }

  /**
   * Export version control history
   */
  async exportHistory(
    format: 'json' | 'csv' | 'timeline',
    options?: {
      since?: Date;
      until?: Date;
      limit?: number;
      branches?: string[];
    }
  ): Promise<string> {
    const history = await this.getCommitHistory(
      options?.limit ?? 1000,
      options?.since,
      options?.until
    );

    switch (format) {
      case 'json':
        return JSON.stringify(history, null, 2);
      case 'csv':
        return this.exportToCSV(history);
      case 'timeline':
        return this.exportToTimeline(history);
      default:
        throw new VersionControlError(
          `Unsupported export format: ${format}`,
          this.config.system,
          'export'
        );
    }
  }

  /**
   * Private: Start auto-tracking
   */
  private startAutoTracking(): void {
    const interval = this.config.trackingInterval ?? 60000; // 1 minute default

    this.trackingTimer = setInterval(async () => {
      try {
        await this.checkForNewCommits();
      } catch (error) {
        console.error('Auto-tracking error:', error);
      }
    }, interval);
  }

  /**
   * Private: Check for new commits
   */
  private async checkForNewCommits(): Promise<void> {
    if (!this.git) return;

    const current = await this.getCurrentCommit();
    if (current.commit !== this.lastCommit) {
      // New commit detected
      this.lastCommit = current.commit;
      
      // Trigger tracking (would emit event in real implementation)
      await this.trackCommit(current.commit);
    }
  }

  /**
   * Private: Get commit info
   */
  private async getCommitInfo(commitHash: string): Promise<VersionControlInfo> {
    // Check cache first
    if (this.commitCache.has(commitHash)) {
      return this.commitCache.get(commitHash)!;
    }

    if (!this.git) {
      throw new VersionControlError(
        'Git not initialized',
        this.config.system,
        'getCommitInfo'
      );
    }

    const log = await this.git.log({
      from: commitHash,
      to: commitHash,
      maxCount: 1
    });

    if (!log.latest) {
      throw new VersionControlError(
        `Commit not found: ${commitHash}`,
        this.config.system,
        'getCommitInfo'
      );
    }

    const info = await this.convertGitCommit(log.latest);
    
    // Cache the result
    this.commitCache.set(commitHash, info);
    
    return info;
  }

  /**
   * Private: Convert git commit to VersionControlInfo
   */
  private async convertGitCommit(commit: any): Promise<VersionControlInfo> {
    const changes = await this.getCommitChanges(commit.hash);
    
    return {
      system: 'git',
      repository: this.config.repository,
      branch: this.config.branch ?? 'main',
      commit: commit.hash,
      author: {
        id: commit.author_email,
        type: ActorType.USER,
        name: commit.author_name,
        email: commit.author_email
      },
      message: commit.message,
      timestamp: new Date(commit.date),
      files: changes,
      stats: {
        additions: changes.reduce((sum, c) => sum + c.additions, 0),
        deletions: changes.reduce((sum, c) => sum + c.deletions, 0),
        modifications: changes.length
      }
    };
  }

  /**
   * Private: Parse diff output
   */
  private parseDiff(diff: string): FileChange[] {
    const changes: FileChange[] = [];
    const lines = diff.split('\n');
    let currentFile: FileChange | null = null;

    for (const line of lines) {
      if (line.startsWith('diff --git')) {
        // New file
        const match = line.match(/a\/(.+) b\/(.+)/);
        if (match) {
          if (currentFile) {
            changes.push(currentFile);
          }
          currentFile = {
            path: match[2],
            action: 'modified',
            additions: 0,
            deletions: 0
          };
        }
      } else if (line.startsWith('+++') || line.startsWith('---')) {
        // File headers
        continue;
      } else if (line.startsWith('+') && currentFile) {
        currentFile.additions++;
      } else if (line.startsWith('-') && currentFile) {
        currentFile.deletions++;
      } else if (line.startsWith('new file mode') && currentFile) {
        currentFile.action = 'added';
      } else if (line.startsWith('deleted file mode') && currentFile) {
        currentFile.action = 'deleted';
      } else if (line.startsWith('rename from') && currentFile) {
        currentFile.action = 'renamed';
        const match = line.match(/rename from (.+)/);
        if (match) {
          currentFile.oldPath = match[1];
        }
      }
    }

    if (currentFile) {
      changes.push(currentFile);
    }

    return changes;
  }

  /**
   * Private: Parse blame output
   */
  private parseBlame(blameOutput: string): Array<{
    line: number;
    content: string;
    commit: string;
    author: Actor;
    timestamp: Date;
  }> {
    const result = [];
    const lines = blameOutput.split('\n');
    let current: any = {};
    let lineNumber = 0;

    for (const line of lines) {
      if (line.match(/^[0-9a-f]{40}/)) {
        // Commit hash line
        current.commit = line.split(' ')[0];
        lineNumber++;
        current.line = lineNumber;
      } else if (line.startsWith('author ')) {
        current.authorName = line.substring(7);
      } else if (line.startsWith('author-mail ')) {
        current.authorEmail = line.substring(12).replace(/[<>]/g, '');
      } else if (line.startsWith('author-time ')) {
        current.timestamp = new Date(parseInt(line.substring(12)) * 1000);
      } else if (line.startsWith('\t')) {
        // Content line
        current.content = line.substring(1);
        
        result.push({
          line: current.line,
          content: current.content,
          commit: current.commit,
          author: {
            id: current.authorEmail,
            type: ActorType.USER,
            name: current.authorName,
            email: current.authorEmail
          },
          timestamp: current.timestamp
        });
        
        current = {};
      }
    }

    return result;
  }

  /**
   * Private: Parse tags
   */
  private parseTags(tags: string[]): Array<{
    name: string;
    commit: string;
    message?: string;
    tagger?: Actor;
    date?: Date;
  }> {
    return tags.map(tag => {
      const parts = tag.split('|');
      return {
        name: parts[0],
        commit: parts[1],
        tagger: parts[2] && parts[3] ? {
          id: parts[3],
          type: ActorType.USER,
          name: parts[2],
          email: parts[3]
        } : undefined,
        date: parts[4] ? new Date(parts[4]) : undefined,
        message: parts[5]
      };
    });
  }

  /**
   * Private: Parse repository
   */
  private parseRepository(): [string, string] {
    // Parse owner/repo from repository URL
    const match = this.config.repository.match(/github\.com[:/]([^/]+)\/([^/.]+)/);
    if (!match) {
      throw new VersionControlError(
        'Invalid GitHub repository format',
        'github',
        'parseRepository'
      );
    }
    return [match[1], match[2]];
  }

  /**
   * Private: Get file weight for complexity
   */
  private getFileWeight(filePath: string): number {
    const ext = filePath.split('.').pop()?.toLowerCase();
    
    // Critical files have higher weight
    const weights: Record<string, number> = {
      'ts': 1.0,
      'tsx': 1.0,
      'js': 1.0,
      'jsx': 1.0,
      'sql': 1.5,
      'sh': 1.5,
      'yml': 0.8,
      'yaml': 0.8,
      'json': 0.5,
      'md': 0.2,
      'txt': 0.1
    };

    // System files have higher weight
    if (filePath.includes('config') || filePath.includes('security')) {
      return 2.0;
    }

    return weights[ext ?? ''] ?? 0.5;
  }

  /**
   * Private: Check if file is risky
   */
  private isRiskyFile(filePath: string): boolean {
    const riskyPatterns = [
      /\.env/,
      /secrets?/i,
      /password/i,
      /token/i,
      /key\./i,
      /auth/i,
      /credential/i,
      /database/i,
      /migration/i
    ];

    return riskyPatterns.some(pattern => pattern.test(filePath));
  }

  /**
   * Private: Categorize commit
   */
  private categorizeCommit(message: string): string {
    const lower = message.toLowerCase();
    
    if (lower.includes('fix') || lower.includes('bug')) {
      return 'bugfix';
    } else if (lower.includes('feat') || lower.includes('feature')) {
      return 'feature';
    } else if (lower.includes('refactor')) {
      return 'refactor';
    } else if (lower.includes('test')) {
      return 'test';
    } else if (lower.includes('doc')) {
      return 'documentation';
    } else if (lower.includes('chore') || lower.includes('build')) {
      return 'chore';
    } else if (lower.includes('perf')) {
      return 'performance';
    } else if (lower.includes('security')) {
      return 'security';
    }
    
    return 'other';
  }

  /**
   * Private: Check conventional commit format
   */
  private hasConventionalFormat(message: string): boolean {
    const pattern = /^(feat|fix|docs|style|refactor|perf|test|build|ci|chore|revert)(\(.+\))?!?: .+/;
    return pattern.test(message);
  }

  /**
   * Private: Create commit artifacts
   */
  private async createCommitArtifacts(commit: VersionControlInfo): Promise<any[]> {
    const artifacts = [];

    for (const file of commit.files) {
      artifacts.push({
        id: uuidv4(),
        name: file.path,
        type: 'file',
        size: file.additions + file.deletions,
        hash: await this.tcode.hash(file.path),
        location: `${commit.repository}/${file.path}`,
        metadata: {
          action: file.action,
          additions: file.additions,
          deletions: file.deletions
        }
      });
    }

    return artifacts;
  }

  /**
   * Private: Handle push webhook
   */
  private async handlePushWebhook(payload: any): Promise<ProvenanceEntry> {
    const entry: ProvenanceEntry = {
      id: uuidv4(),
      type: ProvenanceType.CODE_MODIFICATION,
      timestamp: new Date(),
      actor: {
        id: payload.pusher?.email ?? 'unknown',
        type: ActorType.USER,
        name: payload.pusher?.name ?? 'unknown',
        email: payload.pusher?.email
      },
      action: 'PUSH',
      description: `Push to ${payload.ref}`,
      hash: await this.tcode.hash(JSON.stringify(payload)),
      metadata: {
        ref: payload.ref,
        before: payload.before,
        after: payload.after,
        commits: payload.commits?.length ?? 0
      },
      tags: ['webhook', 'push'],
      version: '1.0',
      status: ProvenanceStatus.SUCCESS
    };

    return entry;
  }

  /**
   * Private: Handle pull request webhook
   */
  private async handlePullRequestWebhook(payload: any): Promise<ProvenanceEntry> {
    const entry: ProvenanceEntry = {
      id: uuidv4(),
      type: ProvenanceType.CODE_MODIFICATION,
      timestamp: new Date(),
      actor: {
        id: payload.pull_request?.user?.id?.toString() ?? 'unknown',
        type: ActorType.USER,
        name: payload.pull_request?.user?.login ?? 'unknown'
      },
      action: `PULL_REQUEST_${payload.action?.toUpperCase()}`,
      description: payload.pull_request?.title ?? 'Pull Request',
      hash: await this.tcode.hash(JSON.stringify(payload)),
      metadata: {
        action: payload.action,
        number: payload.pull_request?.number,
        state: payload.pull_request?.state
      },
      tags: ['webhook', 'pull_request', payload.action],
      version: '1.0',
      status: payload.action === 'closed' && payload.pull_request?.merged
        ? ProvenanceStatus.SUCCESS
        : payload.action === 'closed'
        ? ProvenanceStatus.CANCELLED
        : ProvenanceStatus.IN_PROGRESS
    };

    return entry;
  }

  /**
   * Private: Handle release webhook
   */
  private async handleReleaseWebhook(payload: any): Promise<ProvenanceEntry> {
    const entry: ProvenanceEntry = {
      id: uuidv4(),
      type: ProvenanceType.DEPLOYMENT,
      timestamp: new Date(),
      actor: {
        id: payload.release?.author?.id?.toString() ?? 'unknown',
        type: ActorType.USER,
        name: payload.release?.author?.login ?? 'unknown'
      },
      action: 'RELEASE',
      description: payload.release?.name ?? 'Release',
      hash: await this.tcode.hash(JSON.stringify(payload)),
      metadata: {
        tagName: payload.release?.tag_name,
        targetCommitish: payload.release?.target_commitish,
        prerelease: payload.release?.prerelease,
        draft: payload.release?.draft
      },
      tags: ['webhook', 'release', payload.release?.tag_name],
      version: payload.release?.tag_name ?? '1.0',
      status: ProvenanceStatus.SUCCESS
    };

    return entry;
  }

  /**
   * Private: Export to CSV
   */
  private exportToCSV(history: VersionControlInfo[]): string {
    const headers = [
      'Commit',
      'Author',
      'Email',
      'Date',
      'Message',
      'Files',
      'Additions',
      'Deletions'
    ];

    const rows = history.map(commit => [
      commit.commit,
      commit.author.name,
      commit.author.email ?? '',
      commit.timestamp.toISOString(),
      commit.message.replace(/,/g, ';'),
      commit.files.length.toString(),
      commit.stats.additions.toString(),
      commit.stats.deletions.toString()
    ]);

    return [
      headers.join(','),
      ...rows.map(row => row.join(','))
    ].join('\n');
  }

  /**
   * Private: Export to timeline
   */
  private exportToTimeline(history: VersionControlInfo[]): string {
    let timeline = '# Version Control Timeline\n\n';

    for (const commit of history) {
      const date = commit.timestamp.toLocaleDateString();
      const time = commit.timestamp.toLocaleTimeString();
      
      timeline += `## ${date} ${time}\n`;
      timeline += `**${commit.author.name}** - ${commit.commit.substring(0, 7)}\n`;
      timeline += `${commit.message}\n`;
      timeline += `- Files: ${commit.files.length}\n`;
      timeline += `- Changes: +${commit.stats.additions} -${commit.stats.deletions}\n\n`;
    }

    return timeline;
  }

  /**
   * Cleanup method
   */
  async cleanup(): Promise<void> {
    if (this.trackingTimer) {
      clearInterval(this.trackingTimer);
      this.trackingTimer = undefined;
    }
    this.commitCache.clear();
  }
}

export default VersionControlIntegration;
