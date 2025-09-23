/**
 * Git Analyzer - Analyzes git repository state and changes
 */

import simpleGit, { SimpleGit } from 'simple-git';
import * as path from 'path';
import { GitScopeAnalysis, ScopeContext } from '../types';

export class GitAnalyzer {
  private git: SimpleGit;
  private context: ScopeContext;

  constructor(context: ScopeContext) {
    this.context = context;
    this.git = simpleGit(context.workingDirectory);
  }

  /**
   * Analyze git repository state
   */
  async analyze(): Promise<GitScopeAnalysis | undefined> {
    try {
      // Check if this is a git repository
      const isRepo = await this.git.checkIsRepo();
      if (!isRepo) {
        return undefined;
      }

      // Get current branch
      const branch = await this.getCurrentBranch();
      
      // Get current commit
      const commit = await this.getCurrentCommit();
      
      // Get status
      const status = await this.git.status();
      
      // Get modified files
      const modifiedFiles = [
        ...status.modified,
        ...status.created,
        ...status.deleted,
        ...status.renamed.map(r => r.to)
      ];
      
      // Get staged files
      const stagedFiles = [
        ...status.staged
      ];
      
      // Get conflicting files
      const conflictingFiles = status.conflicted;
      
      // Count uncommitted changes
      const uncommittedChanges = 
        status.modified.length +
        status.created.length +
        status.deleted.length +
        status.renamed.length;

      return {
        branch,
        commit,
        uncommittedChanges,
        modifiedFiles,
        stagedFiles,
        conflictingFiles
      };
    } catch (error) {
      console.warn('Git analysis failed:', error);
      return undefined;
    }
  }

  /**
   * Get current branch name
   */
  private async getCurrentBranch(): Promise<string> {
    try {
      const branches = await this.git.branch();
      return branches.current;
    } catch {
      return 'unknown';
    }
  }

  /**
   * Get current commit hash
   */
  private async getCurrentCommit(): Promise<string> {
    try {
      const log = await this.git.log({ n: 1 });
      return log.latest?.hash.substring(0, 8) || 'unknown';
    } catch {
      return 'unknown';
    }
  }

  /**
   * Get files changed between two commits
   */
  async getChangedFiles(fromCommit: string, toCommit: string = 'HEAD'): Promise<string[]> {
    try {
      const diff = await this.git.diff([
        `${fromCommit}..${toCommit}`,
        '--name-only'
      ]);
      
      return diff
        .split('\n')
        .filter(file => file.length > 0)
        .map(file => file.trim());
    } catch (error) {
      console.warn('Failed to get changed files:', error);
      return [];
    }
  }

  /**
   * Get diff statistics between two commits
   */
  async getDiffStats(fromCommit: string, toCommit: string = 'HEAD'): Promise<{
    files: number;
    insertions: number;
    deletions: number;
  }> {
    try {
      const diff = await this.git.diff([
        `${fromCommit}..${toCommit}`,
        '--stat'
      ]);
      
      // Parse the stats line (e.g., "3 files changed, 10 insertions(+), 5 deletions(-)")
      const statsLine = diff.split('\n').pop() || '';
      const filesMatch = statsLine.match(/(\d+) files? changed/);
      const insertionsMatch = statsLine.match(/(\d+) insertions?\(\+\)/);
      const deletionsMatch = statsLine.match(/(\d+) deletions?\(-\)/);
      
      return {
        files: filesMatch ? parseInt(filesMatch[1], 10) : 0,
        insertions: insertionsMatch ? parseInt(insertionsMatch[1], 10) : 0,
        deletions: deletionsMatch ? parseInt(deletionsMatch[1], 10) : 0
      };
    } catch (error) {
      console.warn('Failed to get diff stats:', error);
      return { files: 0, insertions: 0, deletions: 0 };
    }
  }

  /**
   * Check if there are uncommitted changes
   */
  async hasUncommittedChanges(): Promise<boolean> {
    try {
      const status = await this.git.status();
      return !status.isClean();
    } catch {
      return false;
    }
  }

  /**
   * Get list of tracked files
   */
  async getTrackedFiles(): Promise<string[]> {
    try {
      const files = await this.git.raw(['ls-files']);
      return files
        .split('\n')
        .filter(file => file.length > 0)
        .map(file => file.trim());
    } catch (error) {
      console.warn('Failed to get tracked files:', error);
      return [];
    }
  }

  /**
   * Get file history
   */
  async getFileHistory(filePath: string, limit: number = 10): Promise<Array<{
    hash: string;
    date: string;
    message: string;
    author: string;
  }>> {
    try {
      const log = await this.git.log({
        file: filePath,
        n: limit
      });
      
      return log.all.map(commit => ({
        hash: commit.hash.substring(0, 8),
        date: commit.date,
        message: commit.message,
        author: commit.author_name
      }));
    } catch (error) {
      console.warn(`Failed to get history for ${filePath}:`, error);
      return [];
    }
  }

  /**
   * Get blame information for a file
   */
  async getBlame(filePath: string): Promise<Map<number, {
    author: string;
    date: string;
    commit: string;
  }>> {
    const blameMap = new Map<number, { author: string; date: string; commit: string }>();
    
    try {
      const blame = await this.git.raw(['blame', '--line-porcelain', filePath]);
      const lines = blame.split('\n');
      let currentLine = 1;
      let currentCommit = '';
      let currentAuthor = '';
      let currentDate = '';
      
      for (const line of lines) {
        if (line.match(/^[0-9a-f]{40}/)) {
          currentCommit = line.split(' ')[0].substring(0, 8);
        } else if (line.startsWith('author ')) {
          currentAuthor = line.substring(7);
        } else if (line.startsWith('author-time ')) {
          const timestamp = parseInt(line.substring(12), 10);
          currentDate = new Date(timestamp * 1000).toISOString();
        } else if (line.startsWith('\t')) {
          blameMap.set(currentLine, {
            author: currentAuthor,
            date: currentDate,
            commit: currentCommit
          });
          currentLine++;
        }
      }
    } catch (error) {
      console.warn(`Failed to get blame for ${filePath}:`, error);
    }
    
    return blameMap;
  }
}
