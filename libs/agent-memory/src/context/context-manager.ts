/**
 * @fileoverview Context management for agent execution environments
 * @module @forge/agent-memory/context/context-manager
 * @version 1.0.0
 */

import { EventEmitter } from 'events';
import { 
  AgentContext, 
  AgentId, 
  ContextMetadata, 
  ContextRestrictions,
  IStorageBackend
} from '../types';
import { 
  ContextError, 
  ContextNotFoundError, 
  ValidationError,
  PermissionDeniedError 
} from '../errors';
import { AgentContextSchema } from '../types';
import { randomBytes } from 'crypto';

/**
 * Context manager for maintaining agent execution contexts
 */
export class ContextManager extends EventEmitter {
  private storage: IStorageBackend;
  private contexts: Map<AgentId, AgentContext>;
  private sessionContexts: Map<string, Set<AgentId>>;
  private contextHierarchy: Map<AgentId, Set<AgentId>>;
  private cleanupInterval?: NodeJS.Timeout;

  constructor(storage: IStorageBackend) {
    super();
    this.storage = storage;
    this.contexts = new Map();
    this.sessionContexts = new Map();
    this.contextHierarchy = new Map();
  }

  /**
   * Initialize context manager
   */
  async initialize(): Promise<void> {
    // Load persisted contexts
    await this.loadContexts();
    
    // Start cleanup interval
    this.startCleanup();
    
    this.emit('initialized');
  }

  /**
   * Shutdown context manager
   */
  async shutdown(): Promise<void> {
    // Stop cleanup
    this.stopCleanup();
    
    // Save all contexts
    await this.saveContexts();
    
    this.contexts.clear();
    this.sessionContexts.clear();
    this.contextHierarchy.clear();
    
    this.emit('shutdown');
  }

  /**
   * Create a new agent context
   */
  async createContext(
    agentId: AgentId,
    metadata: ContextMetadata,
    parentContext?: AgentContext
  ): Promise<AgentContext> {
    // Validate agent doesn't already have a context
    if (this.contexts.has(agentId)) {
      throw new ContextError(
        `Context already exists for agent: ${agentId}`,
        { agentId }
      );
    }

    // Generate session ID if not in parent
    const sessionId = parentContext?.sessionId || this.generateSessionId();

    // Create new context
    const context: AgentContext = {
      agentId,
      sessionId,
      taskId: undefined,
      parentContext,
      variables: new Map(),
      metadata: this.validateMetadata(metadata),
      createdAt: Date.now(),
      ttl: metadata.restrictions?.maxExecutionTime
    };

    // Validate context against schema
    try {
      AgentContextSchema.parse(context);
    } catch (error) {
      throw new ValidationError(
        'Invalid context structure',
        'context',
        context
      );
    }

    // Check parent context restrictions
    if (parentContext) {
      this.checkParentRestrictions(context, parentContext);
      
      // Inherit variables from parent if configured
      if (this.shouldInheritVariables(metadata)) {
        for (const [key, value] of parentContext.variables) {
          if (!this.isRestrictedVariable(key)) {
            context.variables.set(key, value);
          }
        }
      }
      
      // Track hierarchy
      let children = this.contextHierarchy.get(parentContext.agentId);
      if (!children) {
        children = new Set();
        this.contextHierarchy.set(parentContext.agentId, children);
      }
      children.add(agentId);
    }

    // Store context
    this.contexts.set(agentId, context);
    
    // Track session
    let sessionAgents = this.sessionContexts.get(sessionId);
    if (!sessionAgents) {
      sessionAgents = new Set();
      this.sessionContexts.set(sessionId, sessionAgents);
    }
    sessionAgents.add(agentId);

    // Save to storage
    await this.saveContext(context);

    this.emit('contextCreated', {
      agentId,
      sessionId,
      parentId: parentContext?.agentId
    });

    return context;
  }

  /**
   * Get agent context
   */
  async getContext(agentId: AgentId): Promise<AgentContext> {
    const context = this.contexts.get(agentId);
    
    if (!context) {
      // Try loading from storage
      const stored = await this.loadContext(agentId);
      if (stored) {
        this.contexts.set(agentId, stored);
        return stored;
      }
      
      throw new ContextNotFoundError(agentId);
    }

    // Check if context has expired
    if (context.ttl && Date.now() - context.createdAt > context.ttl) {
      await this.deleteContext(agentId);
      throw new ContextNotFoundError(agentId);
    }

    return context;
  }

  /**
   * Update context
   */
  async updateContext(
    agentId: AgentId,
    updates: Partial<AgentContext>
  ): Promise<void> {
    const context = await this.getContext(agentId);

    // Validate updates
    if (updates.agentId && updates.agentId !== agentId) {
      throw new ValidationError(
        'Cannot change agent ID',
        'agentId',
        updates.agentId
      );
    }

    // Apply updates
    if (updates.taskId !== undefined) {
      context.taskId = updates.taskId;
    }

    if (updates.metadata) {
      context.metadata = {
        ...context.metadata,
        ...updates.metadata
      };
    }

    if (updates.variables) {
      for (const [key, value] of updates.variables) {
        context.variables.set(key, value);
      }
    }

    if (updates.ttl !== undefined) {
      context.ttl = updates.ttl;
    }

    // Save updated context
    await this.saveContext(context);

    this.emit('contextUpdated', {
      agentId,
      updates: Object.keys(updates)
    });
  }

  /**
   * Delete context
   */
  async deleteContext(agentId: AgentId): Promise<boolean> {
    const context = this.contexts.get(agentId);
    
    if (!context) {
      return false;
    }

    // Delete child contexts first
    const children = this.contextHierarchy.get(agentId);
    if (children) {
      for (const childId of children) {
        await this.deleteContext(childId);
      }
      this.contextHierarchy.delete(agentId);
    }

    // Remove from parent's children
    if (context.parentContext) {
      const siblings = this.contextHierarchy.get(context.parentContext.agentId);
      if (siblings) {
        siblings.delete(agentId);
      }
    }

    // Remove from session
    const sessionAgents = this.sessionContexts.get(context.sessionId);
    if (sessionAgents) {
      sessionAgents.delete(agentId);
      if (sessionAgents.size === 0) {
        this.sessionContexts.delete(context.sessionId);
      }
    }

    // Delete from storage
    await this.storage.delete(`context:${agentId}`);

    // Remove from memory
    this.contexts.delete(agentId);

    this.emit('contextDeleted', {
      agentId,
      sessionId: context.sessionId
    });

    return true;
  }

  /**
   * Get context variable
   */
  async getVariable(
    agentId: AgentId,
    key: string
  ): Promise<any> {
    const context = await this.getContext(agentId);
    
    // Check own variables
    if (context.variables.has(key)) {
      return context.variables.get(key);
    }

    // Check parent variables if inheritance enabled
    if (context.parentContext && this.shouldInheritVariables(context.metadata)) {
      return this.getVariable(context.parentContext.agentId, key);
    }

    return undefined;
  }

  /**
   * Set context variable
   */
  async setVariable(
    agentId: AgentId,
    key: string,
    value: any
  ): Promise<void> {
    const context = await this.getContext(agentId);

    // Check restrictions
    if (this.isRestrictedVariable(key)) {
      throw new PermissionDeniedError(
        'set variable',
        key
      );
    }

    // Check if operation is allowed
    const restrictions = context.metadata.restrictions;
    if (restrictions?.deniedOperations?.includes('setVariable')) {
      throw new PermissionDeniedError(
        'setVariable',
        key
      );
    }

    context.variables.set(key, value);
    await this.saveContext(context);

    this.emit('variableSet', {
      agentId,
      key,
      value
    });
  }

  /**
   * Delete context variable
   */
  async deleteVariable(
    agentId: AgentId,
    key: string
  ): Promise<boolean> {
    const context = await this.getContext(agentId);
    const deleted = context.variables.delete(key);
    
    if (deleted) {
      await this.saveContext(context);
      this.emit('variableDeleted', {
        agentId,
        key
      });
    }

    return deleted;
  }

  /**
   * Get all contexts for a session
   */
  async getSessionContexts(sessionId: string): Promise<AgentContext[]> {
    const agentIds = this.sessionContexts.get(sessionId);
    
    if (!agentIds || agentIds.size === 0) {
      return [];
    }

    const contexts: AgentContext[] = [];
    for (const agentId of agentIds) {
      try {
        const context = await this.getContext(agentId);
        contexts.push(context);
      } catch (error) {
        // Context may have expired
        console.error(`Failed to get context for agent ${agentId}:`, error);
      }
    }

    return contexts;
  }

  /**
   * Get child contexts
   */
  async getChildContexts(agentId: AgentId): Promise<AgentContext[]> {
    const childIds = this.contextHierarchy.get(agentId);
    
    if (!childIds || childIds.size === 0) {
      return [];
    }

    const contexts: AgentContext[] = [];
    for (const childId of childIds) {
      try {
        const context = await this.getContext(childId);
        contexts.push(context);
      } catch (error) {
        console.error(`Failed to get child context ${childId}:`, error);
      }
    }

    return contexts;
  }

  /**
   * Get context hierarchy
   */
  async getContextHierarchy(agentId: AgentId): Promise<{
    context: AgentContext;
    children: any[];
  }> {
    const context = await this.getContext(agentId);
    const children = await this.getChildContexts(agentId);

    const childHierarchies = await Promise.all(
      children.map(child => this.getContextHierarchy(child.agentId))
    );

    return {
      context,
      children: childHierarchies
    };
  }

  /**
   * Check resource usage against restrictions
   */
  async checkResourceUsage(agentId: AgentId): Promise<{
    withinLimits: boolean;
    usage: {
      memory?: number;
      cpu?: number;
      executionTime?: number;
    };
    limits: ContextRestrictions | undefined;
  }> {
    const context = await this.getContext(agentId);
    const restrictions = context.metadata.restrictions;
    
    if (!restrictions) {
      return {
        withinLimits: true,
        usage: {},
        limits: undefined
      };
    }

    const usage: any = {};
    let withinLimits = true;

    // Check execution time
    if (restrictions.maxExecutionTime) {
      usage.executionTime = Date.now() - context.createdAt;
      if (usage.executionTime > restrictions.maxExecutionTime) {
        withinLimits = false;
      }
    }

    // Check memory (would need actual memory tracking)
    if (restrictions.maxMemorySize) {
      usage.memory = this.estimateMemoryUsage(context);
      if (usage.memory > restrictions.maxMemorySize) {
        withinLimits = false;
      }
    }

    return {
      withinLimits,
      usage,
      limits: restrictions
    };
  }

  /**
   * Generate session ID
   */
  private generateSessionId(): string {
    return randomBytes(16).toString('hex');
  }

  /**
   * Validate metadata
   */
  private validateMetadata(metadata: ContextMetadata): ContextMetadata {
    // Ensure required fields
    if (!metadata.source) {
      throw new ValidationError('Metadata source is required', 'source');
    }

    if (!metadata.environment) {
      throw new ValidationError('Metadata environment is required', 'environment');
    }

    if (!metadata.version) {
      throw new ValidationError('Metadata version is required', 'version');
    }

    return {
      ...metadata,
      tags: metadata.tags || [],
      permissions: metadata.permissions || []
    };
  }

  /**
   * Check parent context restrictions
   */
  private checkParentRestrictions(
    context: AgentContext,
    parentContext: AgentContext
  ): void {
    const parentRestrictions = parentContext.metadata.restrictions;
    
    if (!parentRestrictions) {
      return;
    }

    const childRestrictions = context.metadata.restrictions;
    
    // Child cannot exceed parent limits
    if (parentRestrictions.maxMemorySize && childRestrictions?.maxMemorySize) {
      if (childRestrictions.maxMemorySize > parentRestrictions.maxMemorySize) {
        throw new ContextError(
          'Child context memory limit exceeds parent limit'
        );
      }
    }

    if (parentRestrictions.maxCpuPercent && childRestrictions?.maxCpuPercent) {
      if (childRestrictions.maxCpuPercent > parentRestrictions.maxCpuPercent) {
        throw new ContextError(
          'Child context CPU limit exceeds parent limit'
        );
      }
    }
  }

  /**
   * Check if variables should be inherited
   */
  private shouldInheritVariables(metadata: ContextMetadata): boolean {
    return !metadata.restrictions?.deniedOperations?.includes('inheritVariables');
  }

  /**
   * Check if variable is restricted
   */
  private isRestrictedVariable(key: string): boolean {
    // System variables are restricted
    return key.startsWith('__') || key.startsWith('_system_');
  }

  /**
   * Estimate memory usage of context
   */
  private estimateMemoryUsage(context: AgentContext): number {
    let size = 0;
    
    // Estimate variable storage size
    for (const [key, value] of context.variables) {
      size += Buffer.byteLength(key);
      size += Buffer.byteLength(JSON.stringify(value));
    }

    // Add metadata size
    size += Buffer.byteLength(JSON.stringify(context.metadata));

    return size;
  }

  /**
   * Load contexts from storage
   */
  private async loadContexts(): Promise<void> {
    const keys = await this.storage.keys('context:*');
    
    for (const key of keys) {
      try {
        const context = await this.storage.get<AgentContext>(key);
        if (context) {
          // Recreate Maps from serialized data
          context.variables = new Map(
            Object.entries(context.variables as any)
          );
          
          this.contexts.set(context.agentId, context);
          
          // Rebuild session tracking
          let sessionAgents = this.sessionContexts.get(context.sessionId);
          if (!sessionAgents) {
            sessionAgents = new Set();
            this.sessionContexts.set(context.sessionId, sessionAgents);
          }
          sessionAgents.add(context.agentId);
        }
      } catch (error) {
        console.error(`Failed to load context ${key}:`, error);
      }
    }
  }

  /**
   * Save all contexts to storage
   */
  private async saveContexts(): Promise<void> {
    for (const context of this.contexts.values()) {
      await this.saveContext(context);
    }
  }

  /**
   * Save single context to storage
   */
  private async saveContext(context: AgentContext): Promise<void> {
    // Serialize Maps for storage
    const serialized = {
      ...context,
      variables: Object.fromEntries(context.variables)
    };
    
    await this.storage.set(
      `context:${context.agentId}`,
      serialized
    );
  }

  /**
   * Load single context from storage
   */
  private async loadContext(agentId: AgentId): Promise<AgentContext | undefined> {
    const context = await this.storage.get<AgentContext>(`context:${agentId}`);
    
    if (context) {
      // Recreate Map from serialized data
      context.variables = new Map(
        Object.entries(context.variables as any)
      );
    }

    return context;
  }

  /**
   * Start cleanup interval
   */
  private startCleanup(): void {
    this.cleanupInterval = setInterval(() => {
      this.cleanupExpiredContexts();
    }, 60000); // Every minute
  }

  /**
   * Stop cleanup interval
   */
  private stopCleanup(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = undefined;
    }
  }

  /**
   * Clean up expired contexts
   */
  private async cleanupExpiredContexts(): Promise<void> {
    const now = Date.now();
    const expired: AgentId[] = [];

    for (const [agentId, context] of this.contexts) {
      if (context.ttl && now - context.createdAt > context.ttl) {
        expired.push(agentId);
      }
    }

    for (const agentId of expired) {
      await this.deleteContext(agentId);
    }

    if (expired.length > 0) {
      this.emit('contextsExpired', { count: expired.length });
    }
  }

  /**
   * Get context statistics
   */
  getStats(): {
    totalContexts: number;
    activeSessions: number;
    contextHierarchyDepth: number;
    averageVariables: number;
    totalMemoryUsage: number;
  } {
    let totalVariables = 0;
    let totalMemory = 0;
    let maxDepth = 0;

    for (const context of this.contexts.values()) {
      totalVariables += context.variables.size;
      totalMemory += this.estimateMemoryUsage(context);
      
      // Calculate depth
      let depth = 0;
      let current = context;
      while (current.parentContext) {
        depth++;
        current = current.parentContext;
      }
      maxDepth = Math.max(maxDepth, depth);
    }

    return {
      totalContexts: this.contexts.size,
      activeSessions: this.sessionContexts.size,
      contextHierarchyDepth: maxDepth,
      averageVariables: this.contexts.size > 0 
        ? totalVariables / this.contexts.size 
        : 0,
      totalMemoryUsage: totalMemory
    };
  }
}
