/**
 * Project Registry Service - REAL Implementation
 *
 * Manages user-defined projects with persistent storage to disk.
 * Supports:
 * - Creating new projects with user-defined names
 * - Loading existing projects
 * - Tracking revisions per project
 * - Persistent JSON storage
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

class ProjectRegistryService {
  constructor() {
    // Path to persistent project registry (JSON file on disk)
    this.registryPath = path.join(process.cwd(), 'forge-output', '.project-registry.json');
    this.outputDir = path.join(process.cwd(), 'forge-output');

    // In-memory cache
    this.projects = new Map();

    // Ensure output directory exists
    this._ensureOutputDirectory();

    // Load existing projects from disk
    this._loadRegistry();

    console.log('[PROJECT-REGISTRY] ✅ Initialized with persistent storage');
    console.log(`[PROJECT-REGISTRY] 📁 Registry file: ${this.registryPath}`);
    console.log(`[PROJECT-REGISTRY] 📊 Loaded ${this.projects.size} project(s)`);
  }

  /**
   * Ensure output directory exists
   */
  _ensureOutputDirectory() {
    if (!fs.existsSync(this.outputDir)) {
      fs.mkdirSync(this.outputDir, { recursive: true });
      console.log(`[PROJECT-REGISTRY] 📁 Created output directory: ${this.outputDir}`);
    }
  }

  /**
   * Load projects from disk (persistent storage)
   */
  _loadRegistry() {
    try {
      if (fs.existsSync(this.registryPath)) {
        const data = fs.readFileSync(this.registryPath, 'utf8');
        const registry = JSON.parse(data);

        // Convert to Map
        this.projects = new Map(Object.entries(registry.projects || {}));

        console.log(`[PROJECT-REGISTRY] 📖 Loaded ${this.projects.size} projects from disk`);
      } else {
        console.log('[PROJECT-REGISTRY] 📝 No existing registry found, starting fresh');
      }
    } catch (error) {
      console.error('[PROJECT-REGISTRY] ⚠️  Failed to load registry:', error.message);
      this.projects = new Map();
    }
  }

  /**
   * Save projects to disk (persistent storage)
   */
  _saveRegistry() {
    try {
      const registry = {
        version: '1.0.0',
        lastUpdated: new Date().toISOString(),
        projects: Object.fromEntries(this.projects)
      };

      fs.writeFileSync(this.registryPath, JSON.stringify(registry, null, 2), 'utf8');
      console.log(`[PROJECT-REGISTRY] 💾 Saved ${this.projects.size} projects to disk`);
    } catch (error) {
      console.error('[PROJECT-REGISTRY] ❌ Failed to save registry:', error.message);
      throw error;
    }
  }

  /**
   * Sanitize project name to be filesystem-safe
   */
  _sanitizeProjectName(name) {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9-_]/g, '-')
      .replace(/--+/g, '-')
      .replace(/^-|-$/g, '');
  }

  /**
   * Generate a unique 6-character hash for a project
   */
  _generateProjectHash() {
    const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
    let hash = '';
    for (let i = 0; i < 6; i++) {
      hash += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return hash;
  }

  /**
   * Create a new project
   */
  createProject(projectName, options = {}) {
    const sanitized = this._sanitizeProjectName(projectName);

    if (!sanitized) {
      throw new Error('Invalid project name');
    }

    // Check if project already exists
    if (this.projects.has(sanitized)) {
      throw new Error(`Project "${projectName}" already exists. Use getProject() to work on it.`);
    }

    // Generate unique hash for this project
    const projectHash = this._generateProjectHash();

    const project = {
      name: projectName,
      slug: sanitized,
      hash: projectHash,  // Store the hash
      created: new Date().toISOString(),
      lastModified: new Date().toISOString(),
      currentRevision: 1,
      revisions: [],
      metadata: options.metadata || {}
    };

    this.projects.set(sanitized, project);
    this._saveRegistry();

    console.log(`[PROJECT-REGISTRY] ✨ Created new project: ${projectName} (${sanitized}-${projectHash})`);

    return {
      success: true,
      project: project,
      folderName: `${sanitized}-${projectHash}-1`
    };
  }

  /**
   * Get an existing project
   */
  getProject(projectNameOrSlug) {
    const sanitized = this._sanitizeProjectName(projectNameOrSlug);
    const project = this.projects.get(sanitized);

    if (!project) {
      return {
        success: false,
        error: `Project "${projectNameOrSlug}" not found`,
        availableProjects: this.listProjects().projects
      };
    }

    return {
      success: true,
      project: project,
      folderName: `${project.slug}-${project.hash}-${project.currentRevision}`
    };
  }

  /**
   * List all projects
   */
  listProjects() {
    const projectList = Array.from(this.projects.values()).map(p => ({
      name: p.name,
      slug: p.slug,
      hash: p.hash,
      created: p.created,
      lastModified: p.lastModified,
      currentRevision: p.currentRevision,
      totalRevisions: p.revisions.length,
      folderName: `${p.slug}-${p.hash}-${p.currentRevision}`
    }));

    return {
      success: true,
      count: projectList.length,
      projects: projectList
    };
  }

  /**
   * Create a new revision for an existing project
   */
  createRevision(projectNameOrSlug, revisionData = {}) {
    const sanitized = this._sanitizeProjectName(projectNameOrSlug);
    const project = this.projects.get(sanitized);

    if (!project) {
      throw new Error(`Project "${projectNameOrSlug}" not found`);
    }

    // Increment revision
    project.currentRevision++;
    project.lastModified = new Date().toISOString();

    // Record revision history
    const revision = {
      number: project.currentRevision,
      created: new Date().toISOString(),
      description: revisionData.description || `Revision ${project.currentRevision}`,
      filesCreated: revisionData.filesCreated || [],
      folderPath: revisionData.folderPath || null
    };

    project.revisions.push(revision);
    this._saveRegistry();

    console.log(`[PROJECT-REGISTRY] 🔄 Created revision ${project.currentRevision} for project: ${project.name}`);

    return {
      success: true,
      project: project,
      revision: revision,
      folderName: `${project.slug}-${project.hash}-${project.currentRevision}`
    };
  }

  /**
   * Get or create a project (convenience method)
   * If project exists, increment revision
   * If project doesn't exist, create it
   */
  getOrCreateProject(projectName, options = {}) {
    const sanitized = this._sanitizeProjectName(projectName);

    if (this.projects.has(sanitized)) {
      // Existing project - create new revision
      const result = this.createRevision(sanitized, {
        description: options.description || 'New revision'
      });

      return {
        success: true,
        isNew: false,
        project: result.project,
        revision: result.revision,
        folderName: result.folderName
      };
    } else {
      // New project
      const result = this.createProject(projectName, options);

      return {
        success: true,
        isNew: true,
        project: result.project,
        folderName: result.folderName
      };
    }
  }

  /**
   * Delete a project
   */
  deleteProject(projectNameOrSlug) {
    const sanitized = this._sanitizeProjectName(projectNameOrSlug);
    const project = this.projects.get(sanitized);

    if (!project) {
      throw new Error(`Project "${projectNameOrSlug}" not found`);
    }

    this.projects.delete(sanitized);
    this._saveRegistry();

    console.log(`[PROJECT-REGISTRY] 🗑️  Deleted project: ${project.name}`);

    return {
      success: true,
      message: `Project "${project.name}" deleted`
    };
  }

  /**
   * Update revision with files created
   */
  updateRevisionFiles(projectNameOrSlug, filesCreated, folderPath) {
    const sanitized = this._sanitizeProjectName(projectNameOrSlug);
    const project = this.projects.get(sanitized);

    if (!project) {
      throw new Error(`Project "${projectNameOrSlug}" not found`);
    }

    // Update current revision
    const currentRevision = project.revisions[project.revisions.length - 1];
    if (currentRevision) {
      currentRevision.filesCreated = filesCreated;
      currentRevision.folderPath = folderPath;
      this._saveRegistry();
    }

    return {
      success: true,
      project: project
    };
  }

  /**
   * Get project statistics
   */
  getStats() {
    const stats = {
      totalProjects: this.projects.size,
      totalRevisions: 0,
      oldestProject: null,
      newestProject: null,
      mostActiveProject: null
    };

    let maxRevisions = 0;

    for (const project of this.projects.values()) {
      stats.totalRevisions += project.revisions.length;

      // Find oldest
      if (!stats.oldestProject || new Date(project.created) < new Date(stats.oldestProject.created)) {
        stats.oldestProject = { name: project.name, created: project.created };
      }

      // Find newest
      if (!stats.newestProject || new Date(project.created) > new Date(stats.newestProject.created)) {
        stats.newestProject = { name: project.name, created: project.created };
      }

      // Find most active
      if (project.revisions.length > maxRevisions) {
        maxRevisions = project.revisions.length;
        stats.mostActiveProject = { name: project.name, revisions: project.revisions.length };
      }
    }

    return stats;
  }
}

// Export singleton instance
const projectRegistryService = new ProjectRegistryService();
export default projectRegistryService;
