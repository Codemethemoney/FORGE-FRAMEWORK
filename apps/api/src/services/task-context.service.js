/**
 * Task Context Manager
 *
 * Manages task history and enables cross-task references.
 * Allows FORGE to "remember" previous tasks and use their outputs.
 */

import fs from 'fs';
import path from 'path';

class TaskContextManager {
  constructor() {
    this.taskHistory = [];
    this.taskOutputs = new Map(); // taskId -> output files
    this.maxHistorySize = 50; // Keep last 50 tasks

    console.log('[TASK-CONTEXT] 📋 Task Context Manager initialized');
  }

  /**
   * Records a completed task with its outputs
   */
  recordTask(taskId, taskPrompt, outputFiles, language, framework, outputDirectory) {
    const taskRecord = {
      taskId,
      taskPrompt,
      outputFiles: outputFiles || [],
      language,
      framework,
      outputDirectory,
      timestamp: new Date().toISOString(),
      taskNumber: this.taskHistory.length + 1
    };

    this.taskHistory.push(taskRecord);
    this.taskOutputs.set(taskId, taskRecord);

    console.log(`[TASK-CONTEXT] ✅ Recorded task #${taskRecord.taskNumber}: ${taskId}`);
    console.log(`[TASK-CONTEXT] 📄 Files: ${outputFiles.length} files created`);

    // Keep only last N tasks in memory
    if (this.taskHistory.length > this.maxHistorySize) {
      const removed = this.taskHistory.shift();
      this.taskOutputs.delete(removed.taskId);
      console.log(`[TASK-CONTEXT] 🗑️  Removed old task from history: ${removed.taskId}`);
    }
  }

  /**
   * Gets the most recent N tasks
   */
  getRecentTasks(count = 5) {
    return this.taskHistory.slice(-count);
  }

  /**
   * Gets a specific task by ID
   */
  getTaskById(taskId) {
    return this.taskOutputs.get(taskId);
  }

  /**
   * Gets a task by its number (1-indexed)
   */
  getTaskByNumber(taskNumber) {
    return this.taskHistory[taskNumber - 1];
  }

  /**
   * Finds tasks matching keywords in their description
   */
  findTasksByKeywords(keywords) {
    return this.taskHistory.filter(task =>
      keywords.some(keyword =>
        task.taskPrompt.toLowerCase().includes(keyword.toLowerCase())
      )
    );
  }

  /**
   * Gets the last task's output
   */
  getLastTask() {
    if (this.taskHistory.length === 0) return null;
    return this.taskHistory[this.taskHistory.length - 1];
  }

  /**
   * Gets total number of tasks completed
   */
  getTaskCount() {
    return this.taskHistory.length;
  }

  /**
   * Clears all task history (for testing)
   */
  clearHistory() {
    this.taskHistory = [];
    this.taskOutputs.clear();
    console.log('[TASK-CONTEXT] 🗑️  Task history cleared');
  }

  /**
   * Saves task history to disk for persistence
   */
  saveHistory(filePath) {
    try {
      fs.writeFileSync(filePath, JSON.stringify(this.taskHistory, null, 2), 'utf8');
      console.log(`[TASK-CONTEXT] 💾 Task history saved to ${filePath}`);
    } catch (error) {
      console.error(`[TASK-CONTEXT] ❌ Failed to save history: ${error.message}`);
    }
  }

  /**
   * Loads task history from disk
   */
  loadHistory(filePath) {
    try {
      if (fs.existsSync(filePath)) {
        this.taskHistory = JSON.parse(fs.readFileSync(filePath, 'utf8'));

        // Rebuild the Map
        this.taskOutputs.clear();
        this.taskHistory.forEach(task => {
          this.taskOutputs.set(task.taskId, task);
        });

        console.log(`[TASK-CONTEXT] 📂 Loaded ${this.taskHistory.length} tasks from history`);
      }
    } catch (error) {
      console.error(`[TASK-CONTEXT] ❌ Failed to load history: ${error.message}`);
    }
  }
}

/**
 * Detects if user is referencing a previous task
 */
export function detectTaskReferences(prompt) {
  const references = {
    hasPreviousReference: false,
    referenceType: null,
    keywords: [],
    taskNumber: null
  };

  // Pattern 1: References to "that", "the", "previous", "last" + object
  const previousTaskPatterns = [
    /\b(that|the|previous|last|earlier)\s+(task|code|file|component|function|navigator|tool|script|module|class|utility)\b/i,
    /\bfrom\s+(task|before|earlier|previously|the previous task|last task)\b/i,
    /\buse\s+(that|the|it)\b/i,
    /\bimport\s+(that|the|it)\b/i,
    /\bthe\s+(navigator|component|tool|file|code|module|function|class)\s+from/i,
    /\bwith\s+the\s+(navigator|component|tool|file|code|module)\b/i,
    /\busing\s+the\s+(navigator|component|tool|file|code|module)\b/i
  ];

  for (const pattern of previousTaskPatterns) {
    if (pattern.test(prompt)) {
      references.hasPreviousReference = true;
      references.referenceType = 'implicit';
      break;
    }
  }

  // Pattern 2: Extract what they're referencing
  const objectPatterns = {
    navigator: /navigator/i,
    component: /component/i,
    tool: /tool/i,
    utility: /utility/i,
    module: /module/i,
    function: /function/i,
    class: /class/i,
    file: /file/i,
    code: /\bcode\b/i
  };

  for (const [key, pattern] of Object.entries(objectPatterns)) {
    if (pattern.test(prompt)) {
      references.keywords.push(key);
    }
  }

  // Pattern 3: Explicit task number references
  const taskNumberPatterns = [
    /task[- ]?#?(\d+)/i,
    /task[- ]?number[- ]?(\d+)/i,
    /from[- ]?task[- ]?(\d+)/i
  ];

  for (const pattern of taskNumberPatterns) {
    const match = prompt.match(pattern);
    if (match) {
      references.hasPreviousReference = true;
      references.referenceType = 'explicit';
      references.taskNumber = parseInt(match[1]);
      break;
    }
  }

  return references;
}

/**
 * Builds context about previous tasks to include in AI prompt
 */
export function buildTaskContext(taskReferences, taskContextManager) {
  if (!taskReferences.hasPreviousReference) {
    return '';
  }

  const recentTasks = taskContextManager.getRecentTasks(3);

  if (recentTasks.length === 0) {
    return '\n\n⚠️ NOTE: User referenced previous tasks, but no task history is available.\n';
  }

  let contextText = '\n\n=== 📋 PREVIOUS TASK CONTEXT ===\n';
  contextText += 'The user is referencing previous tasks. Here are the most recent completed tasks:\n\n';

  recentTasks.forEach((task, index) => {
    const taskNum = recentTasks.length - index;
    contextText += `**Task ${taskNum}** (${task.taskId}):\n`;
    contextText += `  • Prompt: "${task.taskPrompt}"\n`;
    contextText += `  • Language: ${task.language}\n`;
    if (task.framework) {
      contextText += `  • Framework: ${task.framework}\n`;
    }
    contextText += `  • Output Directory: ${task.outputDirectory}\n`;
    contextText += `  • Files Created:\n`;

    if (task.outputFiles && task.outputFiles.length > 0) {
      task.outputFiles.forEach(file => {
        // Extract just the filename from full path
        const filename = path.basename(file);
        contextText += `    - ${filename} (${file})\n`;
      });
    } else {
      contextText += `    (no files listed)\n`;
    }
    contextText += '\n';
  });

  contextText += '🔗 **TASK CHAINING INSTRUCTIONS**:\n';
  contextText += '1. If the user wants to use code from a previous task, YOU MUST import/require it\n';
  contextText += '2. Use relative paths from your output directory to the previous task directory\n';
  contextText += '3. Example: `const { functionName } = require("../task-XXXXXX-X/FileName.js");`\n';
  contextText += '4. Actually USE the imported functions - do not recreate them\n';
  contextText += '5. Add a comment explaining which task you\'re referencing\n';
  contextText += '6. Make sure the import path is correct based on task directories\n';
  contextText += '\n';

  if (taskReferences.referenceType === 'explicit' && taskReferences.taskNumber) {
    const specificTask = taskContextManager.getTaskByNumber(taskReferences.taskNumber);
    if (specificTask) {
      contextText += `\n🎯 **USER IS SPECIFICALLY REFERENCING TASK #${taskReferences.taskNumber}**:\n`;
      contextText += `  Directory: ${specificTask.outputDirectory}\n`;
      contextText += `  Files: ${specificTask.outputFiles.map(f => path.basename(f)).join(', ')}\n`;
      contextText += '\n';
    }
  }

  contextText += '=== END PREVIOUS TASK CONTEXT ===\n\n';

  return contextText;
}

// Export singleton instance
const taskContextManager = new TaskContextManager();
export default taskContextManager;
