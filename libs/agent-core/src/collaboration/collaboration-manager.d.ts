import { EventEmitter } from 'events';
import { CollaborationContext, CollaborationProposal } from './types';
import { MessageBus } from '@forge/agent-communication/bus/message-bus';
import { TelemetryCollector } from '../telemetry/telemetry-collector';
export declare class CollaborationManager extends EventEmitter {
    private readonly agentId;
    private readonly messageBus;
    private readonly telemetryCollector;
    private readonly activeCollaborations;
    private readonly pendingProposals;
    constructor(agentId: string, messageBus: MessageBus, telemetryCollector: TelemetryCollector);
    private setupMessageHandlers;
    proposeCollaboration(proposal: CollaborationProposal): Promise<CollaborationContext>;
    private handleProposal;
    private handleNegotiation;
    private handleExecution;
    private handleReview;
    private handleConsensus;
    private handleCompletion;
    private handleProposalTimeout;
    private startCollaborationExecution;
    private completeCollaboration;
    private createCollaborationResult;
    private evaluateParticipation;
    private determineRole;
    private getCapabilities;
    private hasRequiredParticipants;
    private processContribution;
    private processReviewFeedback;
    private processConsensusVote;
    private isConsensusReached;
    private sendCollaborationMessage;
}
//# sourceMappingURL=collaboration-manager.d.ts.map