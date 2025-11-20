/**
 * @fileoverview Agent Registry for managing agent lifecycle and discovery
 * @module @forge/agent-core/registry
 * @version 1.0.0
 * @license MIT
 */
import { EventEmitter } from 'events';
import { IAgent, IAgentRegistry, AgentRole } from '../types';
/**
 * Agent Registry for managing and discovering agents
 */
export declare class AgentRegistry extends EventEmitter implements IAgentRegistry {
    private readonly agents;
    private readonly agentsByRole;
    private readonly agentsByName;
    private readonly startupOrder;
    private isShuttingDown;
    constructor();
    /**
     * Initialize role maps for all agent roles
     */
    private initializeRoleMaps;
    /**
     * Register an agent
     */
    register(agent: IAgent): Promise<void>;
    /**
     * Unregister an agent
     */
    unregister(agentId: string): Promise<void>;
    /**
     * Get an agent by ID
     */
    get(agentId: string): IAgent | undefined;
    /**
     * Get an agent by name
     */
    getByName(name: string): IAgent | undefined;
    /**
     * Get agents by role
     */
    getByRole(role: AgentRole): IAgent[];
    /**
     * Get all agents
     */
    getAll(): IAgent[];
    /**
     * Check if an agent exists
     */
    exists(agentId: string): boolean;
    /**
     * Clear all agents
     */
    clear(): void;
    /**
     * Start all agents
     */
    startAll(): Promise<void>;
    /**
     * Stop all agents
     */
    stopAll(): Promise<void>;
    /**
     * Shutdown the registry
     */
    shutdown(): Promise<void>;
    /**
     * Get registry statistics
     */
    getStats(): {
        totalAgents: number;
        agentsByRole: Record<string, number>;
        agentsByStatus: Record<string, number>;
        healthyAgents: number;
        unhealthyAgents: number;
    };
    /**
     * Find agents matching criteria
     */
    find(predicate: (agent: IAgent) => boolean): IAgent[];
    /**
     * Get the first available agent for a role
     */
    getAvailable(role: AgentRole): IAgent | undefined;
    /**
     * Get load balancer for a role (round-robin)
     */
    private roleCounters;
    getNextAvailable(role: AgentRole): IAgent | undefined;
    /**
     * Set up event forwarding from agent to registry
     */
    private setupEventForwarding;
    /**
     * Wait for an agent to be ready
     */
    waitForAgent(agentId: string, timeout?: number): Promise<IAgent>;
    /**
     * Wait for all agents of a role to be ready
     */
    waitForRole(role: AgentRole, timeout?: number): Promise<void>;
}
export declare const agentRegistry: AgentRegistry;
//# sourceMappingURL=agent-registry.d.ts.map