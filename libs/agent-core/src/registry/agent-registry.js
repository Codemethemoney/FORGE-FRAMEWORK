"use strict";
/**
 * @fileoverview Agent Registry for managing agent lifecycle and discovery
 * @module @forge/agent-core/registry
 * @version 1.0.0
 * @license MIT
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.agentRegistry = exports.AgentRegistry = void 0;
const events_1 = require("events");
const types_1 = require("../types");
const errors_1 = require("../errors");
/**
 * Agent Registry for managing and discovering agents
 */
class AgentRegistry extends events_1.EventEmitter {
    agents = new Map();
    agentsByRole = new Map();
    agentsByName = new Map();
    startupOrder = [];
    isShuttingDown = false;
    constructor() {
        super();
        this.initializeRoleMaps();
    }
    /**
     * Initialize role maps for all agent roles
     */
    initializeRoleMaps() {
        Object.values(types_1.AgentRole).forEach(role => {
            this.agentsByRole.set(role, new Set());
        });
    }
    /**
     * Register an agent
     */
    async register(agent) {
        if (this.isShuttingDown) {
            throw new errors_1.AgentRegistryError('Cannot register agent: registry is shutting down');
        }
        if (this.agents.has(agent.id)) {
            throw new errors_1.AgentRegistryError(`Agent already registered: ${agent.id}`);
        }
        if (this.agentsByName.has(agent.name)) {
            throw new errors_1.AgentRegistryError(`Agent name already exists: ${agent.name}`);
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
        }
        catch (error) {
            // Rollback on error
            this.agents.delete(agent.id);
            this.agentsByName.delete(agent.name);
            const roleSet = this.agentsByRole.get(agent.role);
            if (roleSet) {
                roleSet.delete(agent.id);
            }
            throw new errors_1.AgentRegistryError(`Failed to register agent ${agent.name}: ${error}`);
        }
    }
    /**
     * Unregister an agent
     */
    async unregister(agentId) {
        const agent = this.agents.get(agentId);
        if (!agent) {
            throw new errors_1.AgentNotFoundError(agentId);
        }
        try {
            // Shutdown agent if it's running
            if (agent.status !== types_1.AgentStatus.TERMINATED) {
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
        }
        catch (error) {
            throw new errors_1.AgentRegistryError(`Failed to unregister agent ${agentId}: ${error}`);
        }
    }
    /**
     * Get an agent by ID
     */
    get(agentId) {
        return this.agents.get(agentId);
    }
    /**
     * Get an agent by name
     */
    getByName(name) {
        const agentId = this.agentsByName.get(name);
        return agentId ? this.agents.get(agentId) : undefined;
    }
    /**
     * Get agents by role
     */
    getByRole(role) {
        const agentIds = this.agentsByRole.get(role);
        if (!agentIds) {
            return [];
        }
        return Array.from(agentIds)
            .map(id => this.agents.get(id))
            .filter((agent) => agent !== undefined);
    }
    /**
     * Get all agents
     */
    getAll() {
        return Array.from(this.agents.values());
    }
    /**
     * Check if an agent exists
     */
    exists(agentId) {
        return this.agents.has(agentId);
    }
    /**
     * Clear all agents
     */
    clear() {
        this.agents.clear();
        this.agentsByName.clear();
        this.agentsByRole.forEach(set => set.clear());
        this.startupOrder.length = 0;
        this.removeAllListeners();
    }
    /**
     * Start all agents
     */
    async startAll() {
        console.log('Starting all agents...');
        for (const agentId of this.startupOrder) {
            const agent = this.agents.get(agentId);
            if (agent && agent.status === types_1.AgentStatus.READY) {
                try {
                    await agent.start();
                    console.log(`Started agent: ${agent.name}`);
                }
                catch (error) {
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
    async stopAll() {
        console.log('Stopping all agents...');
        // Stop in reverse startup order
        const reverseOrder = [...this.startupOrder].reverse();
        for (const agentId of reverseOrder) {
            const agent = this.agents.get(agentId);
            if (agent && agent.status !== types_1.AgentStatus.TERMINATED) {
                try {
                    await agent.shutdown();
                    console.log(`Stopped agent: ${agent.name}`);
                }
                catch (error) {
                    console.error(`Failed to stop agent ${agent.name}:`, error);
                }
            }
        }
        console.log('All agents stopped');
    }
    /**
     * Shutdown the registry
     */
    async shutdown() {
        if (this.isShuttingDown) {
            return;
        }
        this.isShuttingDown = true;
        console.log('Shutting down agent registry...');
        try {
            await this.stopAll();
            this.clear();
            console.log('Agent registry shutdown complete');
        }
        catch (error) {
            console.error('Error during registry shutdown:', error);
            throw error;
        }
    }
    /**
     * Get registry statistics
     */
    getStats() {
        const agentsByRole = {};
        const agentsByStatus = {};
        let healthyAgents = 0;
        let unhealthyAgents = 0;
        for (const [role, agentIds] of this.agentsByRole) {
            agentsByRole[role] = agentIds.size;
        }
        for (const agent of this.agents.values()) {
            const status = agent.status;
            agentsByStatus[status] = (agentsByStatus[status] || 0) + 1;
            if (status === types_1.AgentStatus.READY || status === types_1.AgentStatus.BUSY) {
                healthyAgents++;
            }
            else if (status === types_1.AgentStatus.ERROR) {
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
    find(predicate) {
        return Array.from(this.agents.values()).filter(predicate);
    }
    /**
     * Get the first available agent for a role
     */
    getAvailable(role) {
        const agents = this.getByRole(role);
        return agents.find(agent => agent.status === types_1.AgentStatus.READY);
    }
    /**
     * Get load balancer for a role (round-robin)
     */
    roleCounters = new Map();
    getNextAvailable(role) {
        const agents = this.getByRole(role).filter(agent => agent.status === types_1.AgentStatus.READY);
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
    setupEventForwarding(agent) {
        const events = Object.values(types_1.AgentEventType);
        events.forEach(eventType => {
            agent.on(eventType, (data) => {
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
    async waitForAgent(agentId, timeout = 30000) {
        const startTime = Date.now();
        while (Date.now() - startTime < timeout) {
            const agent = this.get(agentId);
            if (agent && agent.status === types_1.AgentStatus.READY) {
                return agent;
            }
            await new Promise(resolve => setTimeout(resolve, 100));
        }
        throw new errors_1.AgentRegistryError(`Timeout waiting for agent ${agentId} to be ready`);
    }
    /**
     * Wait for all agents of a role to be ready
     */
    async waitForRole(role, timeout = 30000) {
        const startTime = Date.now();
        while (Date.now() - startTime < timeout) {
            const agents = this.getByRole(role);
            if (agents.length > 0 && agents.every(a => a.status === types_1.AgentStatus.READY)) {
                return;
            }
            await new Promise(resolve => setTimeout(resolve, 100));
        }
        throw new errors_1.AgentRegistryError(`Timeout waiting for agents with role ${role} to be ready`);
    }
}
exports.AgentRegistry = AgentRegistry;
// Singleton instance
exports.agentRegistry = new AgentRegistry();
//# sourceMappingURL=agent-registry.js.map