/**
 * Orchestration Service - TEMPORARY STUB (orchestrator disabled)
 *
 * This is a minimal stub to allow the API to start without the broken
 * @forge/agent-orchestrator package. All methods return mock data.
 *
 * TO RESTORE: Replace this file with orchestration.service.js.backup
 */

class OrchestrationService {
  constructor() {
    console.log('[ORCHESTRATION] ⚠️  STUB MODE - Orchestrator temporarily disabled');
    this.metrics = {
      orchestrator: {
        totalAgents: 0,
        activeTasks: 0,
        completedTasks: 0
      }
    };
  }

  // Stub method: getMetrics
  getMetrics() {
    return this.metrics;
  }

  // Stub method: getAgent
  getAgent(agentId) {
    return null;
  }

  // Stub method: getAgentStatus
  async getAgentStatus() {
    return {
      agents: [],
      status: 'stub-mode',
      message: 'Orchestrator temporarily disabled'
    };
  }

  // Stub method: execute
  async execute(task, options = {}) {
    return {
      success: true,
      taskId: `stub-${Date.now()}`,
      status: 'stub',
      message: 'Orchestrator temporarily disabled',
      result: null
    };
  }

  // Stub method: queueTask
  queueTask(task, options = {}) {
    return {
      success: true,
      taskId: `stub-${Date.now()}`,
      status: 'stub',
      message: 'Orchestrator temporarily disabled'
    };
  }

  // Stub method: assignTask
  async assignTask(agentId, task) {
    return {
      success: false,
      error: 'Orchestrator temporarily disabled'
    };
  }

  // Stub method: getAgentMetrics
  async getAgentMetrics(agentId) {
    return {
      success: false,
      error: 'Orchestrator temporarily disabled'
    };
  }
}

// Export singleton instance
const orchestrationService = new OrchestrationService();
export default orchestrationService;
