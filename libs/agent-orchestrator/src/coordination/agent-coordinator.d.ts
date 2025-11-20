/**
 * @fileoverview Agent coordination manager with multiple protocols
 * @module @forge/agent-orchestrator/coordination
 * @version 1.0.0
 * @license MIT
 */
import type { CoordinatorConfig, AgentDescriptor, CoordinationSession, SessionType, ContractAnnouncement, ContractBid, ContractAward, Decision } from '../types';
import type { MessageType } from '@forge/agent-core';
/**
 * Agent coordination manager
 */
export declare class AgentCoordinator {
    private readonly config;
    private readonly agents;
    private readonly sessions;
    private readonly protocols;
    private readonly routing;
    private readonly blackboard;
    private contractNet;
    constructor(config?: Partial<CoordinatorConfig>);
    /**
     * Initialize coordination protocols
     */
    private initializeProtocols;
    /**
     * Create message routing system
     */
    private createRouting;
    /**
     * Create contract net protocol
     */
    private createContractNet;
    /**
     * Create blackboard system
     */
    private createBlackboard;
    /**
     * Start heartbeat monitoring
     */
    private startHeartbeatMonitoring;
    /**
     * Register an agent
     */
    registerAgent(descriptor: AgentDescriptor): Promise<void>;
    /**
     * Unregister an agent
     */
    unregisterAgent(agentId: string): Promise<void>;
    /**
     * Create coordination session
     */
    createSession(type: SessionType, participants: string[]): Promise<CoordinationSession>;
    /**
     * End coordination session
     */
    endSession(sessionId: string): Promise<void>;
    /**
     * Send message between agents
     */
    sendMessage(from: string, to: string, type: MessageType, payload: any): Promise<void>;
    /**
     * Broadcast message to all agents
     */
    broadcast(from: string, payload: any): Promise<void>;
    /**
     * Request consensus from agents
     */
    requestConsensus(topic: string, participants: string[], timeout?: number): Promise<Decision>;
    /**
     * Execute contract net protocol
     */
    executeContractNet(announcement: ContractAnnouncement): Promise<ContractAward | null>;
    /**
     * Submit bid for contract
     */
    submitBid(bid: ContractBid): Promise<void>;
    /**
     * Validate agent descriptor
     */
    private validateAgentDescriptor;
    /**
     * Route message to destination
     */
    private routeMessage;
    /**
     * Process message
     */
    private processMessage;
    /**
     * Handle agent failure
     */
    private handleAgentFailure;
    /**
     * Elect new leader for session
     */
    private electNewLeader;
    /**
     * Recover failed agent
     */
    private recoverAgent;
    /**
     * Ping agent
     */
    private pingAgent;
    /**
     * Collect vote from agent
     */
    private collectVote;
    /**
     * Aggregate votes
     */
    private aggregateVotes;
    /**
     * Select winning bid
     */
    private selectWinningBid;
    /**
     * Delay helper
     */
    private delay;
    /**
     * Get agent information
     */
    getAgent(agentId: string): AgentDescriptor | undefined;
    /**
     * Get all agents
     */
    getAgents(): AgentDescriptor[];
    /**
     * Get session information
     */
    getSession(sessionId: string): CoordinationSession | undefined;
    /**
     * Get all sessions
     */
    getSessions(): CoordinationSession[];
    /**
     * Get routing metrics
     */
    getRoutingMetrics(): any;
}
//# sourceMappingURL=agent-coordinator.d.ts.map