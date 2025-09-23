/**
 * Diff Analyzer - Analyzes file changes and diffs
 */

import { createPatch, parsePatch } from 'diff';
import * as path from 'path';
import * as fs from 'fs/promises';
import {
  DiffAnalysis,
  DiffFile,
  DiffHunk,
  ScopeContext
} from '../types';

export class DiffAnalyzer {
  private context: ScopeContext;

  constructor(context: ScopeContext) {
    this.context = context;
  }

  /**
   * Analyze differences between two versions of content
   */
  async analyzeContent(
    oldContent: string,
    newContent: string,
    fileName: string = 'file'
  ): Promise<DiffAnalysis> {
    const patch = createPatch(fileName, oldContent, newContent);
    const parsed = parsePatch(patch);
    
    const analysis: DiffAnalysis = {
      additions: 0,
      deletions: 0,
      modifications: 0,
      files: [],
      hunks: [],
      impactScore: 0,
      estimatedEffort: 0
    };

    for (const file of parsed) {
      if (!file.hunks) continue;

      let fileAdditions = 0;
      let fileDeletions = 0;

      for (const hunk of file.hunks) {
        const hunkData: DiffHunk = {
          file: file.oldFileName || fileName,
          oldStart: hunk.oldStart,
          oldLines: hunk.oldLines,
          newStart: hunk.newStart,
          newLines: hunk.newLines,
          content: hunk.lines.join('\n'),
          header: hunk.header
        };

        analysis.hunks.push(hunkData);

        // Count changes
        for (const line of hunk.lines) {
          if (line.startsWith('+') && !line.startsWith('+++')) {
            fileAdditions++;
            analysis.additions++;
          } else if (line.startsWith('-') && !line.startsWith('---')) {
            fileDeletions++;
            analysis.deletions++;
          }
        }
      }

      const diffFile: DiffFile = {
        path: file.oldFileName || fileName,
        status: this.determineFileStatus(fileAdditions, fileDeletions, oldContent, newContent),
        additions: fileAdditions,
        deletions: fileDeletions,
        binary: false
      };

      analysis.files.push(diffFile);
      if (fileAdditions > 0 && fileDeletions > 0) {
        analysis.modifications++;
      }
    }

    // Calculate impact score
    analysis.impactScore = this.calculateImpactScore(analysis);
    analysis.estimatedEffort = this.estimateEffort(analysis);

    return analysis;
  }

  /**
   * Analyze file differences
   */
  async analyzeFiles(oldPath: string, newPath: string): Promise<DiffAnalysis> {
    try {
      const [oldContent, newContent] = await Promise.all([
        fs.readFile(oldPath, 'utf-8'),
        fs.readFile(newPath, 'utf-8')
      ]);

      const fileName = path.basename(oldPath);
      return this.analyzeContent(oldContent, newContent, fileName);
    } catch (error) {
      // Handle binary files or read errors
      return {
        additions: 0,
        deletions: 0,
        modifications: 0,
        files: [{
          path: oldPath,
          status: 'modified',
          additions: 0,
          deletions: 0,
          binary: true
        }],
        hunks: [],
        impactScore: 0,
        estimatedEffort: 0
      };
    }
  }

  /**
   * Analyze directory differences
   */
  async analyzeDirectory(oldDir: string, newDir: string): Promise<DiffAnalysis> {
    const analysis: DiffAnalysis = {
      additions: 0,
      deletions: 0,
      modifications: 0,
      files: [],
      hunks: [],
      impactScore: 0,
      estimatedEffort: 0
    };

    // Get file lists
    const oldFiles = await this.getFileList(oldDir);
    const newFiles = await this.getFileList(newDir);

    const allFiles = new Set([...oldFiles, ...newFiles]);

    for (const file of allFiles) {
      const oldPath = path.join(oldDir, file);
      const newPath = path.join(newDir, file);
      const oldExists = oldFiles.includes(file);
      const newExists = newFiles.includes(file);

      if (oldExists && newExists) {
        // File exists in both - analyze changes
        const fileAnalysis = await this.analyzeFiles(oldPath, newPath);
        analysis.additions += fileAnalysis.additions;
        analysis.deletions += fileAnalysis.deletions;
        analysis.modifications += fileAnalysis.modifications;
        analysis.files.push(...fileAnalysis.files);
        analysis.hunks.push(...fileAnalysis.hunks);
      } else if (!oldExists && newExists) {
        // New file
        const content = await fs.readFile(newPath, 'utf-8');
        const lines = content.split('\n').length;
        analysis.additions += lines;
        analysis.files.push({
          path: file,
          status: 'added',
          additions: lines,
          deletions: 0,
          binary: false
        });
      } else if (oldExists && !newExists) {
        // Deleted file
        const content = await fs.readFile(oldPath, 'utf-8');
        const lines = content.split('\n').length;
        analysis.deletions += lines;
        analysis.files.push({
          path: file,
          status: 'deleted',
          additions: 0,
          deletions: lines,
          binary: false
        });
      }
    }

    analysis.impactScore = this.calculateImpactScore(analysis);
    analysis.estimatedEffort = this.estimateEffort(analysis);

    return analysis;
  }

  /**
   * Get list of files in a directory
   */
  private async getFileList(dir: string): Promise<string[]> {
    const files: string[] = [];

    async function walk(currentDir: string, baseDir: string) {
      const entries = await fs.readdir(currentDir, { withFileTypes: true });
      
      for (const entry of entries) {
        const fullPath = path.join(currentDir, entry.name);
        
        if (entry.isDirectory()) {
          await walk(fullPath, baseDir);
        } else {
          const relativePath = path.relative(baseDir, fullPath);
          files.push(relativePath);
        }
      }
    }

    try {
      await walk(dir, dir);
    } catch (error) {
      console.warn(`Failed to walk directory ${dir}:`, error);
    }

    return files;
  }

  /**
   * Determine file status based on changes
   */
  private determineFileStatus(
    additions: number,
    deletions: number,
    oldContent: string,
    newContent: string
  ): DiffFile['status'] {
    if (oldContent === '' && newContent !== '') {
      return 'added';
    } else if (oldContent !== '' && newContent === '') {
      return 'deleted';
    } else if (additions > 0 || deletions > 0) {
      return 'modified';
    } else {
      return 'modified';
    }
  }

  /**
   * Calculate impact score based on changes
   */
  private calculateImpactScore(analysis: DiffAnalysis): number {
    const totalChanges = analysis.additions + analysis.deletions;
    const fileCount = analysis.files.length;
    
    // Base score from change volume
    let score = Math.log10(totalChanges + 1) * 10;
    
    // Increase score for file count
    score += fileCount * 2;
    
    // Increase score for modifications (more risky than pure additions)
    score += analysis.modifications * 3;
    
    // Cap at 100
    return Math.min(100, Math.round(score));
  }

  /**
   * Estimate effort in hours based on changes
   */
  private estimateEffort(analysis: DiffAnalysis): number {
    const totalChanges = analysis.additions + analysis.deletions;
    const fileCount = analysis.files.length;
    
    // Rough estimation: 50 lines per hour, 0.5 hours per file minimum
    const lineEffort = totalChanges / 50;
    const fileEffort = fileCount * 0.5;
    
    return Math.round(Math.max(lineEffort, fileEffort) * 10) / 10;
  }

  /**
   * Compare two file paths and determine similarity
   */
  calculateSimilarity(path1: string, path2: string): number {
    const parts1 = path1.split(path.sep);
    const parts2 = path2.split(path.sep);
    
    let matches = 0;
    const maxLength = Math.max(parts1.length, parts2.length);
    
    for (let i = 0; i < Math.min(parts1.length, parts2.length); i++) {
      if (parts1[i] === parts2[i]) {
        matches++;
      }
    }
    
    return matches / maxLength;
  }
}
