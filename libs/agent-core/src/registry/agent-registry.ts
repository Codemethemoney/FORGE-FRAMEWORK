/**
 * @fileoverview Agent Registry for managing agent lifecycle and discovery
 * @module @forge/agent-core/registry
 * @version 1.0.0
 * @license MIT
 */

import { EventEmitter } from 'events';
import {
  IAgent,
  IAgentRegistry,
  AgentRole,
  AgentStatus,
  AgentEventType,
} from '../types';
import { AgentNotFoundError, AgentRegistryError } from '../errors';

/**
 * Agent Registry for managing and discovering agents
 */
export class AgentRegistry extends EventEmitter implements IAgentRegistry {
  private readonly agents: Map<string, IAgent> = new Map();
  private readonly agentsByRole: Map<AgentRole, Set<string>> = new Map();
  private readonly agentsByName: Map<string, string> = new Map();
  private readonly startupOrder: string[] = [];
  private isShuttingDown: boolean = false;

  constructor() {
    super();
    this.initializeRoleMaps();
  }

  /**
   * Initialize role maps for all agent roles
   */
  private initializeRoleMaps(): void {
    Object.values(AgentRole).forEach(role => {
      this.agentsByRole.set(role as AgentRole, new Set());
    });
  }

  /**
   * Register an agent
   */
  public async register(agent: IAgent): Promise<void> {
    if (this.isShuttingDown) {
      throw new AgentRegistryError('Cannot register agent: registry is shutting down');
    }

    if (this.agents.has(agent.id)) {
      throw new AgentRegistryError(`Agent already registered: ${agent.id}`);
    }

    if (this.agentsByName.has(agent.name)) {
      throw new AgentRegistryError(`Agent name already exists: ${agent.name}`);
    }

    try {
      // Store agent
      this.agents.set(agent.id, agent);
      this.agentsByName.set(agent.name, agent.id);
      
      // Add to role map
      const roleSet = this.agentsByRole.get(agent.role);
      if (roleSet) {
        roleSet.add(agent.id);
      }

      // Track startup order
      this.startupOrder.push(agent.id);

      // Set up event forwarding
      this.setupEventForwarding(agent);

      // Emit registration event
      this.emit('agent:registered', {
        agentId: agent.id,
        agentName: agent.name,
        role: agent.role,
      });

      // Log registration
      console.log(`Agent registered: ${agent.name} (${agent.id}) with role ${agent.role}`);
    } catch (error) {
      // Rollback on error
      this.agents.delete(agent.id);
      this.agentsByName.delete(agent.name);
      const roleSet = this.agentsByRole.get(agent.role);
      if (roleSet) {
        roleSet.delete(agent.id);
      }
      
      throw new AgentRegistryError(
        `Failed to register agent ${agent.name}: ${error}`
      );
    }
  }

  /**
   * Unregister an agent
   */
  public async unregister(agentId: string): Promise<void> {
    const agent = this.agents.get(agentId);
    
    if (!agent) {
      throw new AgentNotFoundError(agentId);
    }

    try {
      // Shutdown agent if it's running
      if (agent.status !== AgentStatus.TERMINATED) {
        await agent.shutdown();
      }

      // Remove from maps
      this.agents.delete(agentId);
      this.agentsByName.delete(agent.name);
      
      // Remove from role map
      const roleSet = this.agentsByRole.get(agent.role);
      if (roleSet) {
        roleSet.delete(agentId);
      }

      // Remove from startup order
      const index = this.startupOrder.indexOf(agentId);
      if (index !== -1) {
        this.startupOrder.splice(index, 1);
      }

      // Remove event listeners
      agent.removeAllListeners();

      // Emit unregistration event
      this.emit('agent:unregistered', {
        agentId: agent.id,
        agentName: agent.name,
        role: agent.role,
      });

      console.log(`Agent unregistered: ${agent.name} (${agentId})`);
    } catch (error) {
      throw new AgentRegistryError(
        `Failed to unregister agent ${agentId}: ${error}`
      );
    }
  }

  /**
   * Get an agent by ID
   */
  public get(agentId: string): IAgent | undefined {
    return this.agents.get(agentId);
  }

  /**
   * Get an agent by name
   */
  public getByName(name: string): IAgent | undefined {
    const agentId = this.agentsByName.get(name);
    return agentId ? this.agents.get(agentId) : undefined;
  }

  /**
   * Get agents by role
   */
  public getByRole(role: AgentRole): IAgent[] {
    const agentIds = this.agentsByRole.get(role);
    if (!agentIds) {
      return [];
    }

    return Array.from(agentIds)
      .map(id => this.agents.get(id))
      .filter((agent): agent is IAgent => agent !== undefined);
  }

  /**
   * Get all agents
   */
  public getAll(): IAgent[] {
    return Array.from(this.agents.values());
  }

  /**
   * Check if an agent exists
   */
  public exists(agentId: string): boolean {
    return this.agents.has(agentId);
  }

  /**
   * Clear all agents
   */
  public clear(): void {
    this.agents.clear();
    this.agentsByName.clear();
    this.agentsByRole.forEach(set => set.clear());
    this.startupOrder.length = 0;
    this.removeAllListeners();
  }

  /**
   * Start all agents
   */
  public async startAll(): Promise<void> {
    console.log('Starting all agents...');
    
    for (const agentId of this.startupOrder) {
      const agent = this.agents.get(agentId);
      if (agent && agent.status === AgentStatus.READY) {
        try {
          await agent.start();
          console.log(`Started agent: ${agent.name}`);
        } catch (error) {
          console.error(`Failed to start agent ${agent.name}:`, error);
          throw error;
        }
      }
    }
    
    console.log('All agents started');
  }

  /**
   * Stop all agents
   */
  public async stopAll(): Promise<void> {
    console.log('Stopping all agents...');
    
    // Stop in reverse startup order
    const reverseOrder = [...this.startupOrder].reverse();
    
    for (const agentId of reverseOrder) {
      const agent = this.agents.get(agentId);
      if (agent && agent.status !== AgentStatus.TERMINATED) {
        try {
          await agent.shutdown();
          console.log(`Stopped agent: ${agent.name}`);
        } catch (error) {
          console.error(`Failed to stop agent ${agent.name}:`, error);
        }
      }
    }
    
    console.log('All agents stopped');
  }

  /**
   * Shutdown the registry
   */
  public async shutdown(): Promise<void> {
    if (this.isShuttingDown) {
      return;
    }

    this.isShuttingDown = true;
    console.log('Shutting down agent registry...');

    try {
      await this.stopAll();
      this.clear();
      console.log('Agent registry shutdown complete');
    } catch (error) {
      console.error('Error during registry shutdown:', error);
      throw error;
    }
  }

  /**
   * Get registry statistics
   */
  public getStats(): {
    totalAgents: number;
    agentsByRole: Record<string, number>;
    agentsByStatus: Record<string, number>;
    healthyAgents: number;
    unhealthyAgents: number;
  } {
    const agentsByRole: Record<string, number> = {};
    const agentsByStatus: Record<string, number> = {};
    let healthyAgents = 0;
    let unhealthyAgents = 0;

    for (const [role, agentIds] of this.agentsByRole) {
      agentsByRole[role] = agentIds.size;
    }

    for (const agent of this.agents.values()) {
      const status = agent.status;
      agentsByStatus[status] = (agentsByStatus[status] || 0) + 1;

      if (status === AgentStatus.READY || status === AgentStatus.BUSY) {
        healthyAgents++;
      } else if (status === AgentStatus.ERROR) {
        unhealthyAgents++;
      }
    }

    return {
      totalAgents: this.agents.size,
      agentsByRole,
      agentsByStatus,
      healthyAgents,
      unhealthyAgents,
    };
  }

  /**
   * Find agents matching criteria
   */
  public find(predicate: (agent: IAgent) => boolean): IAgent[] {
    return Array.from(this.agents.values()).filter(predicate);
  }

  /**
   * Get the first available agent for a role
   */
  public getAvailable(role: AgentRole): IAgent | undefined {
    const agents = this.getByRole(role);
    return agents.find(agent => agent.status === AgentStatus.READY);
  }

  /**
   * Get load balancer for a role (round-robin)
   */
  private roleCounters: Map<AgentRole, number> = new Map();

  public getNextAvailable(role: AgentRole): IAgent | undefined {
    const agents = this.getByRole(role).filter(
      agent => agent.status === AgentStatus.READY
    );

    if (agents.length === 0) {
      return undefined;
    }

    const counter = this.roleCounters.get(role) || 0;
    const agent = agents[counter % agents.length];
    this.roleCounters.set(role, counter + 1);

    return agent;
  }

  /**
   * Set up event forwarding from agent to registry
   */
  private setupEventForwarding(agent: IAgent): void {
    const events = Object.values(AgentEventType);
    
    events.forEach(eventType => {
      agent.on(eventType, (data: any) => {
        this.emit(eventType, {
          ...data,
          agentId: agent.id,
          agentName: agent.name,
        });
      });
    });
  }

  /**
   * Wait for an agent to be ready
   */
  public async waitForAgent(
    agentId: string,
    timeout: number = 30000
  ): Promise<IAgent> {
    const startTime = Date.now();
    
    while (Date.now() - startTime < timeout) {
      const agent = this.get(agentId);
      
      if (agent && agent.status === AgentStatus.READY) {
        return agent;
      }

      await new Promise(resolve => setTimeout(resolve, 100));
    }

    throw new AgentRegistryError(
      `Timeout waiting for agent ${agentId} to be ready`
    );
  }

  /**
   * Wait for all agents of a role to be ready
   */
  public async waitForRole(
    role: AgentRole,
    timeout: number = 30000
  ): Promise<void> {
    const startTime = Date.now();
    
    while (Date.now() - startTime < timeout) {
      const agents = this.getByRole(role);
      
      if (agents.length > 0 && agents.every(a => a.status === AgentStatus.READY)) {
        return;
      }

      await new Promise(resolve => setTimeout(resolve, 100));
    }

    throw new AgentRegistryError(
      `Timeout waiting for agents with role ${role} to be ready`
    );
  }
}

// Singleton instance
export const agentRegistry = new AgentRegistry();