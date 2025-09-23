/**
 * @fileoverview Plugin Manager for custom agent development
 * @module @forge/agent-core/plugins
 * @version 1.0.0
 * @license MIT
 */

import { EventEmitter } from 'events';
import * as path from 'path';
import * as fs from 'fs/promises';
import { IAgent, IAgentPlugin, AgentConfig, AgentRole } from '../types';
import { PluginLoadError, ValidationError } from '../errors';
import { agentRegistry } from '../registry/agent-registry';

/**
 * Plugin manager for loading and managing custom agents
 */
export class PluginManager extends EventEmitter {
  private readonly plugins: Map<string, IAgentPlugin> = new Map();
  private readonly loadedAgents: Map<string, IAgent> = new Map();
  private readonly pluginPaths: Set<string> = new Set();

  constructor() {
    super();
  }

  /**
   * Load a plugin from an object
   */
  public async loadPlugin(plugin: IAgentPlugin): Promise<IAgent> {
    try {
      // Validate plugin
      this.validatePlugin(plugin);

      // Check if plugin already exists
      if (this.plugins.has(plugin.name)) {
        throw new PluginLoadError(
          `Plugin ${plugin.name} is already loaded`
        );
      }

      // Install dependencies if needed
      if (plugin.dependencies && plugin.dependencies.length > 0) {
        await this.installDependencies(plugin.dependencies);
      }

      // Create agent instance
      const config = this.mergeConfig(plugin.config);
      const AgentClass = plugin.agent;
      const agent = new AgentClass(config);

      // Register plugin and agent
      this.plugins.set(plugin.name, plugin);
      this.loadedAgents.set(plugin.name, agent);

      // Register with agent registry
      await agentRegistry.register(agent);

      this.emit('plugin:loaded', {
        name: plugin.name,
        version: plugin.version,
        agentId: agent.id,
      });

      return agent;
    } catch (error) {
      throw new PluginLoadError(
        `Failed to load plugin ${plugin.name}: ${error}`
      );
    }
  }

  /**
   * Load a plugin from a file path
   */
  public async loadFromPath(pluginPath: string): Promise<IAgent> {
    try {
      const resolvedPath = path.resolve(pluginPath);
      
      // Check if file exists
      await fs.access(resolvedPath);

      // Import the plugin module
      const module = await import(resolvedPath);
      
      // Get the plugin export
      const plugin: IAgentPlugin = module.default || module.plugin;
      
      if (!plugin) {
        throw new PluginLoadError(
          `No valid plugin export found in ${pluginPath}`
        );
      }

      // Track plugin path
      this.pluginPaths.add(resolvedPath);

      return await this.loadPlugin(plugin);
    } catch (error) {
      throw new PluginLoadError(
        `Failed to load plugin from ${pluginPath}: ${error}`
      );
    }
  }

  /**
   * Load plugins from a directory
   */
  public async loadFromDirectory(directoryPath: string): Promise<IAgent[]> {
    try {
      const resolvedPath = path.resolve(directoryPath);
      
      // Check if directory exists
      await fs.access(resolvedPath);

      // Read directory contents
      const files = await fs.readdir(resolvedPath);
      
      // Filter plugin files
      const pluginFiles = files.filter(file => 
        file.endsWith('.plugin.js') || 
        file.endsWith('.plugin.ts') ||
        file.endsWith('.agent.js') ||
        file.endsWith('.agent.ts')
      );

      // Load each plugin
      const agents: IAgent[] = [];
      
      for (const file of pluginFiles) {
        const filePath = path.join(resolvedPath, file);
        try {
          const agent = await this.loadFromPath(filePath);
          agents.push(agent);
        } catch (error) {
          console.error(`Failed to load plugin ${file}:`, error);
          this.emit('plugin:error', { file, error });
        }
      }

      return agents;
    } catch (error) {
      throw new PluginLoadError(
        `Failed to load plugins from directory ${directoryPath}: ${error}`
      );
    }
  }

  /**
   * Unload a plugin
   */
  public async unloadPlugin(pluginName: string): Promise<void> {
    const plugin = this.plugins.get(pluginName);
    if (!plugin) {
      throw new PluginLoadError(`Plugin ${pluginName} not found`);
    }

    const agent = this.loadedAgents.get(pluginName);
    if (agent) {
      // Unregister from agent registry
      await agentRegistry.unregister(agent.id);
      
      // Remove from loaded agents
      this.loadedAgents.delete(pluginName);
    }

    // Remove plugin
    this.plugins.delete(pluginName);

    this.emit('plugin:unloaded', {
      name: pluginName,
      version: plugin.version,
    });
  }

  /**
   * Reload a plugin
   */
  public async reloadPlugin(pluginName: string): Promise<IAgent> {
    const plugin = this.plugins.get(pluginName);
    if (!plugin) {
      throw new PluginLoadError(`Plugin ${pluginName} not found`);
    }

    // Unload the plugin
    await this.unloadPlugin(pluginName);

    // Reload the plugin
    return await this.loadPlugin(plugin);
  }

  /**
   * Get a loaded plugin
   */
  public getPlugin(pluginName: string): IAgentPlugin | undefined {
    return this.plugins.get(pluginName);
  }

  /**
   * Get all loaded plugins
   */
  public getAllPlugins(): IAgentPlugin[] {
    return Array.from(this.plugins.values());
  }

  /**
   * Get a loaded agent
   */
  public getAgent(pluginName: string): IAgent | undefined {
    return this.loadedAgents.get(pluginName);
  }

  /**
   * Get all loaded agents
   */
  public getAllAgents(): IAgent[] {
    return Array.from(this.loadedAgents.values());
  }

  /**
   * Check if a plugin is loaded
   */
  public isLoaded(pluginName: string): boolean {
    return this.plugins.has(pluginName);
  }

  /**
   * Get plugin statistics
   */
  public getStats(): {
    loadedPlugins: number;
    loadedAgents: number;
    pluginNames: string[];
    pluginPaths: string[];
  } {
    return {
      loadedPlugins: this.plugins.size,
      loadedAgents: this.loadedAgents.size,
      pluginNames: Array.from(this.plugins.keys()),
      pluginPaths: Array.from(this.pluginPaths),
    };
  }

  /**
   * Clear all plugins
   */
  public async clear(): Promise<void> {
    // Unload all plugins
    const pluginNames = Array.from(this.plugins.keys());
    
    for (const name of pluginNames) {
      await this.unloadPlugin(name);
    }

    this.plugins.clear();
    this.loadedAgents.clear();
    this.pluginPaths.clear();

    this.emit('plugins:cleared');
  }

  /**
   * Validate a plugin
   */
  private validatePlugin(plugin: IAgentPlugin): void {
    if (!plugin.name || plugin.name.trim().length === 0) {
      throw new ValidationError('Plugin name is required');
    }

    if (!plugin.version || !/^\d+\.\d+\.\d+$/.test(plugin.version)) {
      throw new ValidationError('Valid semantic version is required (e.g., 1.0.0)');
    }

    if (!plugin.agent || typeof plugin.agent !== 'function') {
      throw new ValidationError('Plugin must provide an agent class');
    }

    // Validate capabilities if provided
    if (plugin.capabilities) {
      for (const capability of plugin.capabilities) {
        if (!capability.name) {
          throw new ValidationError('Capability name is required');
        }
        if (!capability.version) {
          throw new ValidationError('Capability version is required');
        }
      }
    }
  }

  /**
   * Merge plugin config with defaults
   */
  private mergeConfig(pluginConfig?: AgentConfig): AgentConfig {
    const defaults: Partial<AgentConfig> = {
      role: AgentRole.CUSTOM,
      maxConcurrency: 10,
      timeout: 30000,
      telemetryEnabled: true,
      healthCheckInterval: 30000,
    };

    return {
      ...defaults,
      ...pluginConfig,
    } as AgentConfig;
  }

  /**
   * Install plugin dependencies
   */
  private async installDependencies(dependencies: string[]): Promise<void> {
    // This is a placeholder for dependency installation
    // In a real implementation, this would install npm packages
    // For now, we'll just log the dependencies
    console.log('Plugin dependencies:', dependencies);
    
    // You could use child_process to run npm install here
    // or use a package manager API
    
    this.emit('dependencies:installed', { dependencies });
  }
}

/**
 * Create a plugin helper function
 */
export function createPlugin(
  name: string,
  agentClass: new (config?: AgentConfig) => IAgent,
  options?: {
    version?: string;
    description?: string;
    author?: string;
    license?: string;
    config?: AgentConfig;
    dependencies?: string[];
    capabilities?: any[];
  }
): IAgentPlugin {
  return {
    name,
    version: options?.version || '1.0.0',
    description: options?.description,
    author: options?.author,
    license: options?.license,
    agent: agentClass,
    config: options?.config,
    dependencies: options?.dependencies,
    capabilities: options?.capabilities,
  };
}

/**
 * Singleton instance of the plugin manager
 */
export const pluginManager = new PluginManager();
