import { AgentMessage, AgentTask, AgentResult } from '../types';
export declare enum CollaborationType {
    TASK_DECOMPOSITION = "task_decomposition",
    SOLUTION_REVIEW = "solution_review",
    KNOWLEDGE_SHARING = "knowledge_sharing",
    CONSENSUS_BUILDING = "consensus_building",
    ERROR_RESOLUTION = "error_resolution"
}
export declare enum CollaborationRole {
    INITIATOR = "initiator",
    PARTICIPANT = "participant",
    COORDINATOR = "coordinator",
    REVIEWER = "reviewer",
    EXPERT = "expert"
}
export declare enum CollaborationStatus {
    PENDING = "pending",
    IN_PROGRESS = "in_progress",
    REVIEWING = "reviewing",
    CONSENSUS_REACHED = "consensus_reached",
    COMPLETED = "completed",
    FAILED = "failed"
}
export interface CollaborationContext {
    collaborationId: string;
    type: CollaborationType;
    initiator: string;
    participants: string[];
    status: CollaborationStatus;
    startTime: number;
    endTime?: number;
    metadata: Record<string, any>;
}
export interface CollaborationProposal {
    type: CollaborationType;
    task: AgentTask;
    requiredRoles: CollaborationRole[];
    context?: Record<string, any>;
    priority?: number;
    deadline?: number;
}
export interface CollaborationResponse {
    collaborationId: string;
    agentId: string;
    accepted: boolean;
    role?: CollaborationRole;
    capabilities?: string[];
    constraints?: Record<string, any>;
}
export interface CollaborationMessage extends AgentMessage {
    collaborationId: string;
    collaborationType: CollaborationType;
    role: CollaborationRole;
    stage: CollaborationStage;
    proposal?: CollaborationProposal;
    response?: CollaborationResponse;
    contribution?: any;
}
export declare enum CollaborationStage {
    PROPOSAL = "proposal",
    NEGOTIATION = "negotiation",
    EXECUTION = "execution",
    REVIEW = "review",
    CONSENSUS = "consensus",
    COMPLETION = "completion"
}
export interface CollaborationResult {
    collaborationId: string;
    type: CollaborationType;
    status: CollaborationStatus;
    task: AgentTask;
    result: AgentResult;
    contributions: Array<{
        agentId: string;
        role: CollaborationRole;
        contribution: any;
    }>;
    metrics: {
        duration: number;
        messageCount: number;
        consensusRounds: number;
        participantCount: number;
    };
}
//# sourceMappingURL=types.d.ts.map