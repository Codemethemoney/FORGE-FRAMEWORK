/**
 * Session Service for FORGE Framework
 *
 * Provides session-based context continuity:
 * - Tracks tasks within a session
 * - Detects continuation prompts ("add", "update", "also")
 * - Enables incremental updates to existing projects
 * - Reads existing files for context
 */

import fs from 'fs';
import path from 'path';
import { glob } from 'glob';

class SessionService {
  constructor() {
    // In-memory session state (cleared on process restart)
    this.sessionId = `session-${Date.now()}`;
    this.sessionStartTime = Date.now();
    this.sessionTasks = []; // Array of SessionTask objects

    console.log(`[SESSION] 🔵 New session started: ${this.sessionId}`);
  }

  /**
   * Detects if prompt is a continuation of previous work
   * Returns true if user wants to UPDATE existing project
   */
  isContinuationPrompt(prompt) {
    // Defensive check for undefined/null prompt
    if (!prompt || typeof prompt !== 'string') {
      return false;
    }
    const lowerPrompt = prompt.toLowerCase();

    // Keywords indicating user wants to add/update existing project
    const continuationKeywords = [
      'add', 'also add', 'now add', 'please add',
      'update', 'modify', 'change', 'edit',
      'fix', 'correct', 'improve', 'enhance',
      'now', 'also', 'and also',
      'the missing', 'missing',
      'to this', 'to the', 'for this', 'for the',
      'make this', 'make it', 'make the'
    ];

    // Check for continuation keywords
    const hasContinuationKeyword = continuationKeywords.some(
      keyword => lowerPrompt.includes(keyword)
    );

    // Check if referencing existing work
    const referencesExisting =
      lowerPrompt.includes('this') ||
      lowerPrompt.includes('the app') ||
      lowerPrompt.includes('the project') ||
      lowerPrompt.includes('the weather') ||
      lowerPrompt.includes('the todo') ||
      lowerPrompt.includes('the code');

    // If both conditions met AND we have a previous task, it's a continuation
    const hasPreviousTask = this.sessionTasks.length > 0;

    const isContinuation = hasContinuationKeyword && referencesExisting && hasPreviousTask;

    if (isContinuation) {
      console.log(`[SESSION] 🔄 Continuation detected: "${prompt.substring(0, 50)}..."`);
    }

    return isContinuation;
  }

  /**
   * Gets the most recent task in this session
   */
  getLatestTask() {
    if (this.sessionTasks.length === 0) return null;
    return this.sessionTasks[this.sessionTasks.length - 1];
  }

  /**
   * Adds a new task to the session
   */
  addTask(taskInfo) {
    const sessionTask = {
      taskId: taskInfo.taskId,
      taskNumber: this.sessionTasks.length + 1,
      folderPath: taskInfo.outputDirectory,
      timestamp: Date.now(),
      prompt: taskInfo.prompt,
      filesCreated: taskInfo.filesCreated || [],
      language: taskInfo.language,
      framework: taskInfo.framework,
      isUpdate: taskInfo.isUpdate || false
    };

    this.sessionTasks.push(sessionTask);

    console.log(`[SESSION] ✅ Task added to session: #${sessionTask.taskNumber} (${taskInfo.taskId})`);
    console.log(`[SESSION] 📁 Output: ${sessionTask.folderPath}`);
    console.log(`[SESSION] 📄 Files: ${sessionTask.filesCreated.length} total`);

    return sessionTask;
  }

  /**
   * Updates the latest task with new files (for incremental updates)
   */
  updateLatestTask(newFiles) {
    const latestTask = this.getLatestTask();
    if (!latestTask) {
      console.warn('[SESSION] ⚠️  No task to update');
      return;
    }

    // Add new files to the list (avoid duplicates)
    const existingPaths = new Set(latestTask.filesCreated);
    newFiles.forEach(file => {
      if (!existingPaths.has(file)) {
        latestTask.filesCreated.push(file);
      }
    });

    console.log(`[SESSION] 📝 Updated task #${latestTask.taskNumber}: +${newFiles.length} new files (${latestTask.filesCreated.length} total)`);
  }

  /**
   * Reads all existing files from a task directory
   * Returns array of {path, content} objects
   */
  async getExistingFiles(taskDirectory) {
    try {
      if (!fs.existsSync(taskDirectory)) {
        console.log(`[SESSION] ⚠️  Directory not found: ${taskDirectory}`);
        return [];
      }

      // Find all code files recursively
      const patterns = [
        '**/*.{ts,tsx,js,jsx}',
        '**/*.{css,scss,sass}',
        '**/*.{json,md}'
      ];

      const files = [];

      for (const pattern of patterns) {
        const matches = await glob(pattern, {
          cwd: taskDirectory,
          ignore: ['**/node_modules/**', '**/.git/**']
        });

        for (const relativePath of matches) {
          const fullPath = path.join(taskDirectory, relativePath);
          try {
            const content = fs.readFileSync(fullPath, 'utf-8');
            files.push({
              path: relativePath,
              fullPath,
              content,
              size: content.length
            });
          } catch (readError) {
            console.warn(`[SESSION] ⚠️  Could not read ${relativePath}: ${readError.message}`);
          }
        }
      }

      console.log(`[SESSION] 📖 Read ${files.length} existing files from ${path.basename(taskDirectory)}`);
      return files;

    } catch (error) {
      console.error(`[SESSION] ❌ Error reading existing files: ${error.message}`);
      return [];
    }
  }

  /**
   * Builds enhanced context for agents when updating existing project
   */
  buildContinuationContext(existingFiles, newPrompt) {
    if (existingFiles.length === 0) {
      return '';
    }

    let context = '\n\n' + '='.repeat(70) + '\n';
    context += '🔄 INCREMENTAL UPDATE MODE - EXISTING PROJECT CONTEXT\n';
    context += '='.repeat(70) + '\n\n';

    context += '**CRITICAL INSTRUCTIONS FOR INCREMENTAL UPDATES:**\n';
    context += '1. This is an EXISTING project - DO NOT regenerate files that already exist\n';
    context += '2. ONLY create NEW files or UPDATE specific files the user mentioned\n';
    context += '3. Preserve ALL existing imports, types, functions, and code\n';
    context += '4. Build upon existing code - do not start from scratch\n';
    context += '5. Maintain code consistency with existing style and patterns\n\n';

    context += `**USER'S NEW REQUEST:** ${newPrompt}\n\n`;

    context += `**EXISTING FILES IN PROJECT (${existingFiles.length} files):**\n`;

    // Group files by directory
    const filesByDir = {};
    existingFiles.forEach(file => {
      const dir = path.dirname(file.path) || '.';
      if (!filesByDir[dir]) filesByDir[dir] = [];
      filesByDir[dir].push(file);
    });

    // Show directory structure
    Object.keys(filesByDir).sort().forEach(dir => {
      context += `\n📁 ${dir}/\n`;
      filesByDir[dir].forEach(file => {
        const basename = path.basename(file.path);
        const sizeKB = (file.size / 1024).toFixed(1);
        context += `   • ${basename} (${sizeKB} KB)\n`;
      });
    });

    // Include content of key files (types, interfaces, main components)
    context += '\n\n**KEY FILE CONTENTS FOR REFERENCE:**\n';

    const keyFiles = existingFiles.filter(f =>
      f.path.includes('types') ||
      f.path.includes('interface') ||
      f.path.includes('App.') ||
      f.path.endsWith('.d.ts')
    ).slice(0, 5); // Limit to 5 key files

    keyFiles.forEach(file => {
      context += `\n--- ${file.path} ---\n`;
      context += file.content.substring(0, 1000); // First 1000 chars
      if (file.content.length > 1000) {
        context += '\n... (truncated)';
      }
      context += '\n';
    });

    context += '\n' + '='.repeat(70) + '\n';
    context += 'END EXISTING PROJECT CONTEXT\n';
    context += '='.repeat(70) + '\n\n';

    return context;
  }

  /**
   * Gets session summary for display
   */
  getSessionSummary() {
    const duration = Math.floor((Date.now() - this.sessionStartTime) / 1000);
    const totalFiles = this.sessionTasks.reduce((sum, task) => sum + task.filesCreated.length, 0);

    return {
      sessionId: this.sessionId,
      durationSeconds: duration,
      taskCount: this.sessionTasks.length,
      totalFiles,
      tasks: this.sessionTasks.map(task => ({
        taskNumber: task.taskNumber,
        taskId: task.taskId,
        prompt: task.prompt.substring(0, 50) + '...',
        filesCount: task.filesCreated.length,
        isUpdate: task.isUpdate
      }))
    };
  }

  /**
   * Clears session (for testing or manual reset)
   */
  clearSession() {
    this.sessionTasks = [];
    console.log('[SESSION] 🗑️  Session cleared');
  }
}

// Export singleton instance
const sessionService = new SessionService();
export default sessionService;
