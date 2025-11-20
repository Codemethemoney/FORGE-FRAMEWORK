import { EventEmitter } from 'events';
import { v4 as uuidv4 } from 'uuid';
import { CollaborationRole, CollaborationStatus, CollaborationStage } from './types';
export class CollaborationManager extends EventEmitter {
    agentId;
    messageBus;
    telemetryCollector;
    activeCollaborations;
    pendingProposals;
    constructor(agentId, messageBus, telemetryCollector) {
        super();
        this.agentId = agentId;
        this.messageBus = messageBus;
        this.telemetryCollector = telemetryCollector;
        this.activeCollaborations = new Map();
        this.pendingProposals = new Map();
        this.setupMessageHandlers();
    }
    setupMessageHandlers() {
        this.messageBus.subscribe('collaboration', async (message) => {
            const span = this.telemetryCollector.startSpan('handle_collaboration_message', {
                collaborationId: message.collaborationId,
                stage: message.stage,
                type: message.collaborationType
            });
            try {
                switch (message.stage) {
                    case CollaborationStage.PROPOSAL:
                        await this.handleProposal(message);
                        break;
                    case CollaborationStage.NEGOTIATION:
                        await this.handleNegotiation(message);
                        break;
                    case CollaborationStage.EXECUTION:
                        await this.handleExecution(message);
                        break;
                    case CollaborationStage.REVIEW:
                        await this.handleReview(message);
                        break;
                    case CollaborationStage.CONSENSUS:
                        await this.handleConsensus(message);
                        break;
                    case CollaborationStage.COMPLETION:
                        await this.handleCompletion(message);
                        break;
                }
                span.status = 'SUCCESS';
            }
            catch (error) {
                span.status = 'ERROR';
                this.telemetryCollector.markSpanError(span, error);
                throw error;
            }
            finally {
                this.telemetryCollector.endSpan(span);
            }
        });
    }
    async proposeCollaboration(proposal) {
        const collaborationId = uuidv4();
        const context = {
            collaborationId,
            type: proposal.type,
            initiator: this.agentId,
            participants: [],
            status: CollaborationStatus.PENDING,
            startTime: Date.now(),
            metadata: {}
        };
        const message = {
            id: uuidv4(),
            collaborationId,
            type: 'collaboration',
            collaborationType: proposal.type,
            stage: CollaborationStage.PROPOSAL,
            role: CollaborationRole.INITIATOR,
            from: this.agentId,
            to: '*',
            proposal,
            timestamp: Date.now()
        };
        const timeout = setTimeout(() => {
            this.handleProposalTimeout(collaborationId);
        }, 30000);
        this.pendingProposals.set(collaborationId, {
            proposal,
            responses: [],
            timeout
        });
        await this.messageBus.send(message);
        this.activeCollaborations.set(collaborationId, context);
        return context;
    }
    async handleProposal(message) {
        if (!message.proposal)
            return;
        const canParticipate = await this.evaluateParticipation(message.proposal);
        if (canParticipate) {
            const response = {
                collaborationId: message.collaborationId,
                agentId: this.agentId,
                accepted: true,
                role: this.determineRole(message.proposal),
                capabilities: this.getCapabilities()
            };
            await this.sendCollaborationMessage({
                ...message,
                stage: CollaborationStage.NEGOTIATION,
                response,
                from: this.agentId,
                to: message.from
            });
        }
    }
    async handleNegotiation(message) {
        if (!message.response)
            return;
        const pending = this.pendingProposals.get(message.collaborationId);
        if (!pending)
            return;
        pending.responses.push(message.response);
        if (this.hasRequiredParticipants(pending)) {
            clearTimeout(pending.timeout);
            const collaboration = this.activeCollaborations.get(message.collaborationId);
            if (collaboration) {
                collaboration.status = CollaborationStatus.IN_PROGRESS;
                collaboration.participants = pending.responses
                    .filter(r => r.accepted)
                    .map(r => r.agentId);
                await this.startCollaborationExecution(collaboration, pending);
            }
            this.pendingProposals.delete(message.collaborationId);
        }
    }
    async handleExecution(message) {
        const collaboration = this.activeCollaborations.get(message.collaborationId);
        if (!collaboration)
            return;
        if (message.contribution) {
            await this.processContribution(collaboration, message);
        }
    }
    async handleReview(message) {
        const collaboration = this.activeCollaborations.get(message.collaborationId);
        if (!collaboration)
            return;
        collaboration.status = CollaborationStatus.REVIEWING;
        if (message.contribution) {
            await this.processReviewFeedback(collaboration, message);
        }
    }
    async handleConsensus(message) {
        const collaboration = this.activeCollaborations.get(message.collaborationId);
        if (!collaboration)
            return;
        if (await this.processConsensusVote(collaboration, message)) {
            collaboration.status = CollaborationStatus.CONSENSUS_REACHED;
            await this.completeCollaboration(collaboration);
        }
    }
    async handleCompletion(message) {
        const collaboration = this.activeCollaborations.get(message.collaborationId);
        if (!collaboration)
            return;
        collaboration.status = CollaborationStatus.COMPLETED;
        collaboration.endTime = Date.now();
        this.activeCollaborations.delete(message.collaborationId);
        this.emit('collaboration:completed', this.createCollaborationResult(collaboration));
    }
    handleProposalTimeout(collaborationId) {
        const pending = this.pendingProposals.get(collaborationId);
        if (!pending)
            return;
        if (!this.hasRequiredParticipants(pending)) {
            const collaboration = this.activeCollaborations.get(collaborationId);
            if (collaboration) {
                collaboration.status = CollaborationStatus.FAILED;
                this.activeCollaborations.delete(collaborationId);
            }
            this.emit('collaboration:failed', {
                collaborationId,
                reason: 'TIMEOUT',
                message: 'Failed to gather required participants'
            });
        }
        this.pendingProposals.delete(collaborationId);
    }
    async startCollaborationExecution(collaboration, pending) {
        const message = {
            id: uuidv4(),
            collaborationId: collaboration.collaborationId,
            type: 'collaboration',
            collaborationType: collaboration.type,
            stage: CollaborationStage.EXECUTION,
            role: CollaborationRole.COORDINATOR,
            from: this.agentId,
            to: collaboration.participants,
            timestamp: Date.now(),
            metadata: {
                task: pending.proposal.task,
                participants: pending.responses
                    .filter(r => r.accepted)
                    .map(r => ({
                    agentId: r.agentId,
                    role: r.role,
                    capabilities: r.capabilities
                }))
            }
        };
        await this.messageBus.send(message);
    }
    async completeCollaboration(collaboration) {
        const message = {
            id: uuidv4(),
            collaborationId: collaboration.collaborationId,
            type: 'collaboration',
            collaborationType: collaboration.type,
            stage: CollaborationStage.COMPLETION,
            role: CollaborationRole.COORDINATOR,
            from: this.agentId,
            to: collaboration.participants,
            timestamp: Date.now()
        };
        await this.messageBus.send(message);
    }
    createCollaborationResult(collaboration) {
        return {
            collaborationId: collaboration.collaborationId,
            type: collaboration.type,
            status: collaboration.status,
            task: collaboration.metadata.task,
            result: collaboration.metadata.result,
            contributions: collaboration.metadata.contributions || [],
            metrics: {
                duration: collaboration.endTime - collaboration.startTime,
                messageCount: collaboration.metadata.messageCount || 0,
                consensusRounds: collaboration.metadata.consensusRounds || 0,
                participantCount: collaboration.participants.length
            }
        };
    }
    async evaluateParticipation(proposal) {
        return true;
    }
    determineRole(proposal) {
        return CollaborationRole.PARTICIPANT;
    }
    getCapabilities() {
        return [];
    }
    hasRequiredParticipants(pending) {
        const acceptedResponses = pending.responses.filter(r => r.accepted);
        const roles = new Set(acceptedResponses.map(r => r.role));
        return pending.proposal.requiredRoles.every(role => roles.has(role));
    }
    async processContribution(collaboration, message) {
        if (!collaboration.metadata.contributions) {
            collaboration.metadata.contributions = [];
        }
        collaboration.metadata.contributions.push({
            agentId: message.from,
            role: message.role,
            contribution: message.contribution
        });
    }
    async processReviewFeedback(collaboration, message) {
        if (!collaboration.metadata.reviews) {
            collaboration.metadata.reviews = [];
        }
        collaboration.metadata.reviews.push({
            agentId: message.from,
            role: message.role,
            feedback: message.contribution
        });
    }
    async processConsensusVote(collaboration, message) {
        if (!collaboration.metadata.votes) {
            collaboration.metadata.votes = [];
        }
        collaboration.metadata.votes.push({
            agentId: message.from,
            vote: message.contribution
        });
        return this.isConsensusReached(collaboration);
    }
    isConsensusReached(collaboration) {
        return true;
    }
    async sendCollaborationMessage(message) {
        await this.messageBus.send(message);
        const collaboration = this.activeCollaborations.get(message.collaborationId);
        if (collaboration) {
            collaboration.metadata.messageCount =
                (collaboration.metadata.messageCount || 0) + 1;
        }
    }
}
