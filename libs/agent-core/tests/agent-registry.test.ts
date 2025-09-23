/**
 * @fileoverview Test suite for Agent Registry
 * @module @forge/agent-core/tests
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { AgentRegistry } from '../src/registry/agent-registry';
import { BaseAgent } from '../src/base/base-agent';
import {
  AgentConfig,
  AgentContext,
  AgentMessage,
  AgentResult,
  AgentRole,
  AgentStatus,
  AgentTask,
  IAgent,
} from '../src/types';

// Mock agent for testing
class MockAgent extends BaseAgent {
  constructor(config?: Partial<AgentConfig>) {
    super({
      name: config?.name || 'MockAgent',
      role: config?.role || AgentRole.CUSTOM,
      version: '1.0.0',
      ...config,
    });
  }

  protected async onInitialize(context: AgentContext): Promise<void> {}
  protected async onStart(): Promise<void> {}
  protected async onPause(): Promise<void> {}
  protected async onResume(): Promise<void> {}
  protected async onShutdown(): Promise<void> {}
  protected onCanHandle(task: AgentTask): boolean { return true; }
  protected async onPlan(task: AgentTask): Promise<AgentTask[]> { return [task]; }
  protected async onExecute(task: AgentTask): Promise<AgentResult> {
    return { taskId: task.id, success: true, duration: 0 };
  }
  protected async onValidate(result: AgentResult): Promise<boolean> { return true; }
  protected async onSend(message: AgentMessage): Promise<void> {}
  protected async onReceive(message: AgentMessage): Promise<void> {}
}

describe('AgentRegistry', () => {
  let registry: AgentRegistry;
  let agent1: MockAgent;
  let agent2: MockAgent;

  beforeEach(() => {
    registry = new AgentRegistry();
    agent1 = new MockAgent({ name: 'Agent1', role: AgentRole.DEVELOPER });
    agent2 = new MockAgent({ name: 'Agent2', role: AgentRole.TEST });
  });

  afterEach(async () => {
    await registry.shutdown();
  });

  describe('registration', () => {
    it('should register an agent', async () => {
      await registry.register(agent1);
      
      expect(registry.exists(agent1.id)).toBe(true);
      expect(registry.get(agent1.id)).toBe(agent1);
    });

    it('should not register duplicate agents', async () => {
      await registry.register(agent1);
      
      await expect(registry.register(agent1)).rejects.toThrow(
        'Agent already registered'
      );
    });

    it('should not register agents with duplicate names', async () => {
      await registry.register(agent1);
      const duplicateNameAgent = new MockAgent({ name: 'Agent1' });
      
      await expect(registry.register(duplicateNameAgent)).rejects.toThrow(
        'Agent name already exists'
      );
    });

    it('should emit registration event', async () => {
      const eventSpy = vi.fn();
      registry.on('agent:registered', eventSpy);

      await registry.register(agent1);

      expect(eventSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          agentId: agent1.id,
          agentName: agent1.name,
          role: agent1.role,
        })
      );
    });
  });

  describe('unregistration', () => {
    beforeEach(async () => {
      await registry.register(agent1);
    });

    it('should unregister an agent', async () => {
      await registry.unregister(agent1.id);
      
      expect(registry.exists(agent1.id)).toBe(false);
      expect(registry.get(agent1.id)).toBeUndefined();
    });

    it('should throw when unregistering non-existent agent', async () => {
      await expect(registry.unregister('non-existent')).rejects.toThrow(
        'Agent not found'
      );
    });

    it('should shutdown agent when unregistering', async () => {
      const shutdownSpy = vi.spyOn(agent1, 'shutdown');
      
      await registry.unregister(agent1.id);
      
      expect(shutdownSpy).toHaveBeenCalled();
    });

    it('should emit unregistration event', async () => {
      const eventSpy = vi.fn();
      registry.on('agent:unregistered', eventSpy);

      await registry.unregister(agent1.id);

      expect(eventSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          agentId: agent1.id,
          agentName: agent1.name,
          role: agent1.role,
        })
      );
    });
  });

  describe('retrieval', () => {
    beforeEach(async () => {
      await registry.register(agent1);
      await registry.register(agent2);
    });

    it('should get agent by ID', () => {
      const agent = registry.get(agent1.id);
      expect(agent).toBe(agent1);
    });

    it('should get agent by name', () => {
      const agent = registry.getByName('Agent1');
      expect(agent).toBe(agent1);
    });

    it('should get agents by role', () => {
      const developers = registry.getByRole(AgentRole.DEVELOPER);
      expect(developers).toHaveLength(1);
      expect(developers[0]).toBe(agent1);

      const testers = registry.getByRole(AgentRole.TEST);
      expect(testers).toHaveLength(1);
      expect(testers[0]).toBe(agent2);
    });

    it('should get all agents', () => {
      const allAgents = registry.getAll();
      expect(allAgents).toHaveLength(2);
      expect(allAgents).toContain(agent1);
      expect(allAgents).toContain(agent2);
    });

    it('should check if agent exists', () => {
      expect(registry.exists(agent1.id)).toBe(true);
      expect(registry.exists('non-existent')).toBe(false);
    });
  });

  describe('bulk operations', () => {
    beforeEach(async () => {
      await registry.register(agent1);
      await registry.register(agent2);
    });

    it('should start all agents', async () => {
      const startSpy1 = vi.spyOn(agent1, 'start');
      const startSpy2 = vi.spyOn(agent2, 'start');

      agent1.status = AgentStatus.READY;
      agent2.status = AgentStatus.READY;

      await registry.startAll();

      expect(startSpy1).toHaveBeenCalled();
      expect(startSpy2).toHaveBeenCalled();
    });

    it('should stop all agents', async () => {
      const shutdownSpy1 = vi.spyOn(agent1, 'shutdown');
      const shutdownSpy2 = vi.spyOn(agent2, 'shutdown');

      await registry.stopAll();

      expect(shutdownSpy1).toHaveBeenCalled();
      expect(shutdownSpy2).toHaveBeenCalled();
    });

    it('should clear all agents', () => {
      registry.clear();
      
      expect(registry.getAll()).toHaveLength(0);
      expect(registry.exists(agent1.id)).toBe(false);
      expect(registry.exists(agent2.id)).toBe(false);
    });
  });

  describe('statistics', () => {
    beforeEach(async () => {
      await registry.register(agent1);
      await registry.register(agent2);
      agent1.status = AgentStatus.READY;
      agent2.status = AgentStatus.ERROR;
    });

    it('should provide registry statistics', () => {
      const stats = registry.getStats();

      expect(stats.totalAgents).toBe(2);
      expect(stats.agentsByRole[AgentRole.DEVELOPER]).toBe(1);
      expect(stats.agentsByRole[AgentRole.TEST]).toBe(1);
      expect(stats.healthyAgents).toBe(1);
      expect(stats.unhealthyAgents).toBe(1);
    });
  });

  describe('agent discovery', () => {
    beforeEach(async () => {
      await registry.register(agent1);
      await registry.register(agent2);
      agent1.status = AgentStatus.READY;
      agent2.status = AgentStatus.BUSY;
    });

    it('should find agents matching criteria', () => {
      const readyAgents = registry.find(agent => agent.status === AgentStatus.READY);
      expect(readyAgents).toHaveLength(1);
      expect(readyAgents[0]).toBe(agent1);

      const busyAgents = registry.find(agent => agent.status === AgentStatus.BUSY);
      expect(busyAgents).toHaveLength(1);
      expect(busyAgents[0]).toBe(agent2);
    });

    it('should get first available agent for role', () => {
      const available = registry.getAvailable(AgentRole.DEVELOPER);
      expect(available).toBe(agent1);

      const unavailable = registry.getAvailable(AgentRole.TEST);
      expect(unavailable).toBeUndefined(); // agent2 is BUSY
    });

    it('should round-robin through available agents', () => {
      const agent3 = new MockAgent({ name: 'Agent3', role: AgentRole.DEVELOPER });
      agent3.status = AgentStatus.READY;
      registry.register(agent3);

      const first = registry.getNextAvailable(AgentRole.DEVELOPER);
      const second = registry.getNextAvailable(AgentRole.DEVELOPER);
      const third = registry.getNextAvailable(AgentRole.DEVELOPER);

      expect(first).toBe(agent1);
      expect(second).toBe(agent3);
      expect(third).toBe(agent1); // Wraps around
    });
  });

  describe('wait operations', () => {
    it('should wait for agent to be ready', async () => {
      await registry.register(agent1);
      agent1.status = AgentStatus.INITIALIZING;

      // Simulate agent becoming ready after delay
      setTimeout(() => {
        agent1.status = AgentStatus.READY;
      }, 50);

      const readyAgent = await registry.waitForAgent(agent1.id, 1000);
      expect(readyAgent).toBe(agent1);
      expect(readyAgent.status).toBe(AgentStatus.READY);
    });

    it('should timeout waiting for agent', async () => {
      await registry.register(agent1);
      agent1.status = AgentStatus.ERROR;

      await expect(registry.waitForAgent(agent1.id, 100)).rejects.toThrow(
        'Timeout waiting for agent'
      );
    });

    it('should wait for all agents of role to be ready', async () => {
      await registry.register(agent1);
      agent1.status = AgentStatus.INITIALIZING;

      // Simulate agent becoming ready after delay
      setTimeout(() => {
        agent1.status = AgentStatus.READY;
      }, 50);

      await registry.waitForRole(AgentRole.DEVELOPER, 1000);
      
      const developers = registry.getByRole(AgentRole.DEVELOPER);
      expect(developers.every(a => a.status === AgentStatus.READY)).toBe(true);
    });
  });

  describe('shutdown', () => {
    it('should shutdown registry properly', async () => {
      await registry.register(agent1);
      await registry.register(agent2);

      const shutdownSpy1 = vi.spyOn(agent1, 'shutdown');
      const shutdownSpy2 = vi.spyOn(agent2, 'shutdown');

      await registry.shutdown();

      expect(shutdownSpy1).toHaveBeenCalled();
      expect(shutdownSpy2).toHaveBeenCalled();
      expect(registry.getAll()).toHaveLength(0);
    });

    it('should prevent registration during shutdown', async () => {
      const shutdownPromise = registry.shutdown();

      await expect(registry.register(agent1)).rejects.toThrow(
        'Cannot register agent: registry is shutting down'
      );

      await shutdownPromise;
    });
  });
});