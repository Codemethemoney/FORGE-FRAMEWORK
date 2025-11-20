/**
 * @fileoverview Agent coordination manager with multiple protocols
 * @module @forge/agent-orchestrator/coordination
 * @version 1.0.0
 * @license MIT
 */
import { CoordinationError, AgentTimeoutError, AgentCommunicationError, ConsensusFailureError } from '../errors';
/**
 * Agent coordination manager
 */
export class AgentCoordinator {
    config;
    agents;
    sessions;
    protocols;
    routing;
    blackboard = null;
    contractNet = null;
    constructor(config = {}) {
        this.config = {
            protocol: config.protocol ?? CoordinationProtocolType.CENTRALIZED,
            enableConsensus: config.enableConsensus ?? false,
            consensusAlgorithm: config.consensusAlgorithm,
            heartbeatInterval: config.heartbeatInterval ?? 5000,
            responseTimeout: config.responseTimeout ?? 10000,
            maxAgents: config.maxAgents ?? 100,
            enableFaultTolerance: config.enableFaultTolerance ?? true,
            quorumSize: config.quorumSize,
            ...config,
        };
        this.agents = new Map();
        this.sessions = new Map();
        this.protocols = new Map();
        this.routing = this.createRouting();
        this.initializeProtocols();
        // Initialize special protocols if needed
        if (this.config.protocol === CoordinationProtocolType.CONTRACT_NET) {
            this.contractNet = this.createContractNet();
        }
        if (this.config.protocol === CoordinationProtocolType.BLACKBOARD) {
            this.blackboard = this.createBlackboard();
        }
        // Start heartbeat monitoring
        this.startHeartbeatMonitoring();
    }
    /**
     * Initialize coordination protocols
     */
    initializeProtocols() {
        this.protocols.set(CoordinationProtocolType.CENTRALIZED, new CentralizedProtocol(this.config));
        this.protocols.set(CoordinationProtocolType.DECENTRALIZED, new DecentralizedProtocol(this.config));
        this.protocols.set(CoordinationProtocolType.HIERARCHICAL, new HierarchicalProtocol(this.config));
        this.protocols.set(CoordinationProtocolType.PEER_TO_PEER, new PeerToPeerProtocol(this.config));
        this.protocols.set(CoordinationProtocolType.CONTRACT_NET, new ContractNetProtocolImpl(this.config));
        this.protocols.set(CoordinationProtocolType.BLACKBOARD, new BlackboardProtocol(this.config));
        this.protocols.set(CoordinationProtocolType.CONSENSUS_BASED, new ConsensusProtocol(this.config));
    }
    /**
     * Create message routing system
     */
    createRouting() {
        return {
            strategy: RoutingStrategy.DIRECT,
            routingTable: new Map(),
            queues: new Map(),
            metrics: {
                messagesRouted: 0,
                avgLatency: 0,
                failedRoutes: 0,
                queueOverflows: 0,
            },
        };
    }
    /**
     * Create contract net protocol
     */
    createContractNet() {
        return {
            announcements: [],
            bids: new Map(),
            awards: [],
            state: ContractNetState.ANNOUNCING,
        };
    }
    /**
     * Create blackboard system
     */
    createBlackboard() {
        return {
            id: `blackboard-${Date.now()}`,
            knowledgeSources: new Map(),
            state: {
                problem: {
                    id: '',
                    type: '',
                    description: '',
                    constraints: {},
                    solutionCriteria: {
                        completenessThreshold: 0.8,
                        qualityThreshold: 0.7,
                    },
                },
                solution: {
                    partialSolutions: [],
                    completeness: 0,
                    quality: 0,
                    isValid: false,
                },
                activeKnowledgeSources: [],
                pendingContributions: [],
            },
            control: {
                strategy: ControlStrategy.OPPORTUNISTIC,
                schedulingPolicy: SchedulingPolicy.PRIORITY_BASED,
                conflictResolution: ConflictResolutionPolicy.FIRST_WRITE_WINS,
            },
            data: {
                facts: new Map(),
                hypotheses: new Map(),
                constraints: new Map(),
                goals: new Map(),
            },
        };
    }
    /**
     * Start heartbeat monitoring
     */
    startHeartbeatMonitoring() {
        setInterval(() => {
            const now = Date.now();
            for (const [agentId, agent] of this.agents) {
                if (now - agent.metadata.lastHeartbeat > this.config.heartbeatInterval * 3) {
                    // Agent is unresponsive
                    agent.state = AgentState.FAILED;
                    this.handleAgentFailure(agentId);
                }
            }
        }, this.config.heartbeatInterval);
    }
    /**
     * Register an agent
     */
    async registerAgent(descriptor) {
        if (this.agents.size >= this.config.maxAgents) {
            throw new CoordinationError(`Maximum number of agents (${this.config.maxAgents}) reached`);
        }
        try {
            // Validate agent descriptor
            this.validateAgentDescriptor(descriptor);
            // Store agent
            this.agents.set(descriptor.id, {
                ...descriptor,
                metadata: {
                    ...descriptor.metadata,
                    registeredAt: Date.now(),
                    lastHeartbeat: Date.now(),
                },
            });
            // Create message queue for agent
            this.routing.queues.set(descriptor.id, {
                id: descriptor.id,
                size: 0,
                maxSize: 1000,
                messages: [],
                processingRate: 0,
            });
            // Add to routing table
            this.routing.routingTable.set(descriptor.id, {
                destination: descriptor.id,
                nextHop: descriptor.id,
                cost: 1,
                priority: 1,
                state: 'active',
            });
        }
        catch (error) {
            throw new CoordinationError(`Failed to register agent: ${error instanceof Error ? error.message : String(error)}`, { agentId: descriptor.id });
        }
    }
    /**
     * Unregister an agent
     */
    async unregisterAgent(agentId) {
        const agent = this.agents.get(agentId);
        if (!agent) {
            throw new CoordinationError(`Agent ${agentId} not found`);
        }
        // Remove from active sessions
        for (const session of this.sessions.values()) {
            session.participants.delete(agentId);
        }
        // Remove from routing
        this.routing.routingTable.delete(agentId);
        this.routing.queues.delete(agentId);
        // Remove agent
        this.agents.delete(agentId);
    }
    /**
     * Create coordination session
     */
    async createSession(type, participants) {
        const sessionId = `session-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        try {
            // Validate participants
            for (const participantId of participants) {
                if (!this.agents.has(participantId)) {
                    throw new CoordinationError(`Agent ${participantId} not found`);
                }
            }
            // Create session
            const session = {
                id: sessionId,
                type,
                participants: new Map(),
                state: SessionState.INITIALIZING,
                metadata: {
                    startTime: Date.now(),
                    messageCount: 0,
                    decisions: [],
                },
            };
            // Add participants
            for (const participantId of participants) {
                session.participants.set(participantId, {
                    agentId: participantId,
                    joinedAt: Date.now(),
                    role: participantId === participants[0] ? ParticipantRole.LEADER : ParticipantRole.FOLLOWER,
                    state: ParticipantState.ACTIVE,
                });
            }
            // Set leader
            if (participants.length > 0) {
                session.leader = participants[0];
            }
            // Store session
            this.sessions.set(sessionId, session);
            // Update session state
            session.state = SessionState.ACTIVE;
            return session;
        }
        catch (error) {
            throw new CoordinationError(`Failed to create session: ${error instanceof Error ? error.message : String(error)}`, { sessionType: type, participantCount: participants.length });
        }
    }
    /**
     * End coordination session
     */
    async endSession(sessionId) {
        const session = this.sessions.get(sessionId);
        if (!session) {
            throw new CoordinationError(`Session ${sessionId} not found`);
        }
        session.state = SessionState.COMPLETED;
        session.metadata.endTime = Date.now();
        session.metadata.duration = session.metadata.endTime - session.metadata.startTime;
        // Notify participants
        for (const participant of session.participants.values()) {
            await this.sendMessage('orchestrator', participant.agentId, MessageType.NOTIFICATION, { event: 'session-ended', sessionId });
        }
        // Remove session after delay
        setTimeout(() => {
            this.sessions.delete(sessionId);
        }, 60000);
    }
    /**
     * Send message between agents
     */
    async sendMessage(from, to, type, payload) {
        const startTime = Date.now();
        try {
            // Validate agents
            if (!this.agents.has(to)) {
                throw new AgentCommunicationError(from, to, 'direct', 'Target agent not found');
            }
            // Create message
            const message = {
                id: `msg-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
                source: from,
                destination: to,
                priority: 1,
                enqueuedAt: Date.now(),
                retryCount: 0,
                payload,
            };
            // Route message
            await this.routeMessage(message);
            // Update metrics
            this.routing.metrics.messagesRouted++;
            const latency = Date.now() - startTime;
            this.routing.metrics.avgLatency =
                (this.routing.metrics.avgLatency * (this.routing.metrics.messagesRouted - 1) + latency) /
                    this.routing.metrics.messagesRouted;
        }
        catch (error) {
            this.routing.metrics.failedRoutes++;
            throw new AgentCommunicationError(from, to, 'message', error instanceof Error ? error.message : String(error));
        }
    }
    /**
     * Broadcast message to all agents
     */
    async broadcast(from, payload) {
        const promises = [];
        for (const agentId of this.agents.keys()) {
            if (agentId !== from) {
                promises.push(this.sendMessage(from, agentId, MessageType.BROADCAST, payload));
            }
        }
        await Promise.allSettled(promises);
    }
    /**
     * Request consensus from agents
     */
    async requestConsensus(topic, participants, timeout) {
        if (!this.config.enableConsensus) {
            throw new CoordinationError('Consensus not enabled');
        }
        const actualTimeout = timeout || this.config.responseTimeout;
        const quorum = this.config.quorumSize || Math.ceil(participants.length / 2) + 1;
        try {
            // Create consensus session
            const session = await this.createSession(SessionType.CONSENSUS, participants);
            session.state = SessionState.VOTING;
            // Collect votes
            const votes = [];
            const votePromises = participants.map(async (agentId) => {
                try {
                    const vote = await this.collectVote(agentId, topic, actualTimeout);
                    votes.push(vote);
                }
                catch (error) {
                    // Agent failed to vote
                }
            });
            // Wait for votes with timeout
            await Promise.race([
                Promise.all(votePromises),
                this.delay(actualTimeout),
            ]);
            // Check if we have quorum
            if (votes.length < quorum) {
                throw new ConsensusFailureError(participants, quorum, votes.length);
            }
            // Create decision
            const decision = {
                id: `decision-${Date.now()}`,
                type: 'consensus',
                maker: 'collective',
                timestamp: Date.now(),
                value: this.aggregateVotes(votes),
                votes,
            };
            // Record decision
            session.metadata.decisions.push(decision);
            session.state = SessionState.COMPLETED;
            return decision;
        }
        catch (error) {
            if (error instanceof ConsensusFailureError) {
                throw error;
            }
            throw new CoordinationError(`Consensus failed: ${error instanceof Error ? error.message : String(error)}`, { topic, participantCount: participants.length });
        }
    }
    /**
     * Execute contract net protocol
     */
    async executeContractNet(announcement) {
        if (!this.contractNet) {
            throw new CoordinationError('Contract net protocol not initialized');
        }
        try {
            // Add announcement
            this.contractNet.announcements.push(announcement);
            this.contractNet.state = ContractNetState.BIDDING;
            // Broadcast announcement
            await this.broadcast('orchestrator', {
                type: 'contract-announcement',
                announcement,
            });
            // Wait for bids
            await this.delay(announcement.deadline - Date.now());
            // Evaluate bids
            this.contractNet.state = ContractNetState.EVALUATING;
            const bids = this.contractNet.bids.get(announcement.id) || [];
            if (bids.length === 0) {
                return null;
            }
            // Select winner
            const winner = this.selectWinningBid(bids, announcement);
            if (!winner) {
                return null;
            }
            // Create award
            const award = {
                id: `award-${Date.now()}`,
                announcementId: announcement.id,
                winningBidId: winner.id,
                winnerId: winner.bidderId,
                timestamp: Date.now(),
                terms: {
                    cost: winner.cost,
                    deadline: Date.now() + winner.estimatedTime,
                    performanceSLA: {},
                },
            };
            // Store award
            this.contractNet.awards.push(award);
            this.contractNet.state = ContractNetState.EXECUTING;
            // Notify winner
            await this.sendMessage('orchestrator', winner.bidderId, MessageType.NOTIFICATION, { type: 'contract-awarded', award });
            return award;
        }
        catch (error) {
            throw new CoordinationError(`Contract net failed: ${error instanceof Error ? error.message : String(error)}`);
        }
    }
    /**
     * Submit bid for contract
     */
    async submitBid(bid) {
        if (!this.contractNet) {
            throw new CoordinationError('Contract net protocol not initialized');
        }
        if (this.contractNet.state !== ContractNetState.BIDDING) {
            throw new CoordinationError('Not accepting bids');
        }
        // Store bid
        const bids = this.contractNet.bids.get(bid.announcementId) || [];
        bids.push(bid);
        this.contractNet.bids.set(bid.announcementId, bids);
    }
    /**
     * Validate agent descriptor
     */
    validateAgentDescriptor(descriptor) {
        if (!descriptor.id) {
            throw new CoordinationError('Agent must have an ID');
        }
        if (!descriptor.type) {
            throw new CoordinationError('Agent must have a type');
        }
        if (!descriptor.name) {
            throw new CoordinationError('Agent must have a name');
        }
    }
    /**
     * Route message to destination
     */
    async routeMessage(message) {
        // Find route
        const route = this.routing.routingTable.get(message.destination);
        if (!route) {
            throw new CoordinationError(`No route to ${message.destination}`);
        }
        // Get queue
        const queue = this.routing.queues.get(message.destination);
        if (!queue) {
            throw new CoordinationError(`No queue for ${message.destination}`);
        }
        // Check queue capacity
        if (queue.size >= queue.maxSize) {
            this.routing.metrics.queueOverflows++;
            throw new CoordinationError(`Queue overflow for ${message.destination}`);
        }
        // Add to queue
        queue.messages.push(message);
        queue.size++;
        // Process message (simplified - in real implementation would be async)
        await this.processMessage(message);
        // Remove from queue
        const index = queue.messages.indexOf(message);
        if (index > -1) {
            queue.messages.splice(index, 1);
            queue.size--;
        }
    }
    /**
     * Process message
     */
    async processMessage(message) {
        // Simulate message processing
        const agent = this.agents.get(message.destination);
        if (agent) {
            agent.metadata.lastHeartbeat = Date.now();
        }
    }
    /**
     * Handle agent failure
     */
    handleAgentFailure(agentId) {
        // Remove from active sessions
        for (const session of this.sessions.values()) {
            const participant = session.participants.get(agentId);
            if (participant) {
                participant.state = ParticipantState.DISCONNECTED;
                // If leader failed, elect new leader
                if (session.leader === agentId && session.participants.size > 1) {
                    this.electNewLeader(session);
                }
            }
        }
        // Handle fault tolerance
        if (this.config.enableFaultTolerance) {
            // Try to recover agent
            this.recoverAgent(agentId);
        }
    }
    /**
     * Elect new leader for session
     */
    electNewLeader(session) {
        for (const [agentId, participant] of session.participants) {
            if (participant.state === ParticipantState.ACTIVE) {
                session.leader = agentId;
                participant.role = ParticipantRole.LEADER;
                break;
            }
        }
    }
    /**
     * Recover failed agent
     */
    async recoverAgent(agentId) {
        // Attempt to reconnect
        // This would involve actual network reconnection logic
        const agent = this.agents.get(agentId);
        if (agent && agent.state === AgentState.FAILED) {
            // Try to ping agent
            try {
                await this.pingAgent(agentId);
                agent.state = AgentState.READY;
                agent.metadata.lastHeartbeat = Date.now();
            }
            catch (error) {
                // Agent still failed
            }
        }
    }
    /**
     * Ping agent
     */
    async pingAgent(agentId) {
        // Simulate ping
        return Promise.resolve();
    }
    /**
     * Collect vote from agent
     */
    async collectVote(agentId, topic, timeout) {
        return new Promise((resolve, reject) => {
            const timer = setTimeout(() => {
                reject(new AgentTimeoutError(agentId, timeout));
            }, timeout);
            // Simulate vote collection
            setTimeout(() => {
                clearTimeout(timer);
                resolve({
                    voterId: agentId,
                    value: Math.random() > 0.5,
                    timestamp: Date.now(),
                    weight: 1,
                });
            }, Math.random() * timeout);
        });
    }
    /**
     * Aggregate votes
     */
    aggregateVotes(votes) {
        const yesVotes = votes.filter(v => v.value === true).length;
        const noVotes = votes.filter(v => v.value === false).length;
        return yesVotes > noVotes;
    }
    /**
     * Select winning bid
     */
    selectWinningBid(bids, announcement) {
        if (bids.length === 0)
            return null;
        // Simple selection - lowest cost
        bids.sort((a, b) => a.cost - b.cost);
        return bids[0];
    }
    /**
     * Delay helper
     */
    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
    /**
     * Get agent information
     */
    getAgent(agentId) {
        return this.agents.get(agentId);
    }
    /**
     * Get all agents
     */
    getAgents() {
        return Array.from(this.agents.values());
    }
    /**
     * Get session information
     */
    getSession(sessionId) {
        return this.sessions.get(sessionId);
    }
    /**
     * Get all sessions
     */
    getSessions() {
        return Array.from(this.sessions.values());
    }
    /**
     * Get routing metrics
     */
    getRoutingMetrics() {
        return { ...this.routing.metrics };
    }
}
/**
 * Centralized coordination protocol
 */
class CentralizedProtocol {
    config;
    constructor(config) {
        this.config = config;
    }
    async coordinate(agents, task) {
        // Central coordinator makes all decisions
        return { assigned: agents[0]?.id, task };
    }
}
/**
 * Decentralized coordination protocol
 */
class DecentralizedProtocol {
    config;
    constructor(config) {
        this.config = config;
    }
    async coordinate(agents, task) {
        // Agents coordinate among themselves
        return { assigned: agents[Math.floor(Math.random() * agents.length)]?.id, task };
    }
}
/**
 * Hierarchical coordination protocol
 */
class HierarchicalProtocol {
    config;
    constructor(config) {
        this.config = config;
    }
    async coordinate(agents, task) {
        // Hierarchical coordination
        return { assigned: agents[0]?.id, task };
    }
}
/**
 * Peer-to-peer coordination protocol
 */
class PeerToPeerProtocol {
    config;
    constructor(config) {
        this.config = config;
    }
    async coordinate(agents, task) {
        // P2P coordination
        return { assigned: agents[Math.floor(Math.random() * agents.length)]?.id, task };
    }
}
/**
 * Contract net protocol implementation
 */
class ContractNetProtocolImpl {
    config;
    constructor(config) {
        this.config = config;
    }
    async coordinate(agents, task) {
        // Contract net coordination
        return { assigned: agents[0]?.id, task };
    }
}
/**
 * Blackboard protocol
 */
class BlackboardProtocol {
    config;
    constructor(config) {
        this.config = config;
    }
    async coordinate(agents, task) {
        // Blackboard coordination
        return { assigned: agents[0]?.id, task };
    }
}
/**
 * Consensus protocol
 */
class ConsensusProtocol {
    config;
    constructor(config) {
        this.config = config;
    }
    async coordinate(agents, task) {
        // Consensus-based coordination
        return { assigned: agents[0]?.id, task };
    }
}
// Enums and types used in implementation
var ContractNetState;
(function (ContractNetState) {
    ContractNetState["ANNOUNCING"] = "announcing";
    ContractNetState["BIDDING"] = "bidding";
    ContractNetState["EVALUATING"] = "evaluating";
    ContractNetState["AWARDING"] = "awarding";
    ContractNetState["EXECUTING"] = "executing";
    ContractNetState["COMPLETED"] = "completed";
})(ContractNetState || (ContractNetState = {}));
var ControlStrategy;
(function (ControlStrategy) {
    ControlStrategy["OPPORTUNISTIC"] = "opportunistic";
    ControlStrategy["DIRECTED"] = "directed";
    ControlStrategy["HIERARCHICAL"] = "hierarchical";
    ControlStrategy["HYBRID"] = "hybrid";
})(ControlStrategy || (ControlStrategy = {}));
var SchedulingPolicy;
(function (SchedulingPolicy) {
    SchedulingPolicy["PRIORITY_BASED"] = "priority";
    SchedulingPolicy["ROUND_ROBIN"] = "round-robin";
    SchedulingPolicy["RANDOM"] = "random";
    SchedulingPolicy["DEADLINE_DRIVEN"] = "deadline";
})(SchedulingPolicy || (SchedulingPolicy = {}));
var ConflictResolutionPolicy;
(function (ConflictResolutionPolicy) {
    ConflictResolutionPolicy["FIRST_WRITE_WINS"] = "first-write";
    ConflictResolutionPolicy["LAST_WRITE_WINS"] = "last-write";
    ConflictResolutionPolicy["VOTING"] = "voting";
    ConflictResolutionPolicy["CONSENSUS"] = "consensus";
    ConflictResolutionPolicy["MERGE"] = "merge";
})(ConflictResolutionPolicy || (ConflictResolutionPolicy = {}));
var RoutingStrategy;
(function (RoutingStrategy) {
    RoutingStrategy["DIRECT"] = "direct";
    RoutingStrategy["BROADCAST"] = "broadcast";
    RoutingStrategy["MULTICAST"] = "multicast";
    RoutingStrategy["ANYCAST"] = "anycast";
    RoutingStrategy["CONTENT_BASED"] = "content-based";
})(RoutingStrategy || (RoutingStrategy = {}));
//# sourceMappingURL=agent-coordinator.js.map