import { CollaborationType, CollaborationRole, CollaborationContext, CollaborationResult } from './types';
import { CollaborationManager } from './collaboration-manager';
import { AgentTask } from '../types';
export interface CollaborationCapabilities {
    supportedRoles: CollaborationRole[];
    supportedTypes: CollaborationType[];
    capabilities?: Record<string, any>;
}
export declare class Collaborator {
    protected collaborationManager: CollaborationManager;
    protected collaborationCapabilities: CollaborationCapabilities;
    protected initializeCollaborator(agentId: string, messageBus: any, telemetryCollector: any, capabilities: CollaborationCapabilities): void;
    private setupCollaborationHandlers;
    protected startCollaboration(type: CollaborationType, task: AgentTask, requiredRoles: CollaborationRole[], context?: Record<string, any>): Promise<CollaborationContext>;
    protected onCollaborationCompleted(result: CollaborationResult): void;
    protected onCollaborationFailed(error: {
        collaborationId: string;
        reason: string;
        message: string;
    }): void;
    getSupportedRoles(): CollaborationRole[];
    getSupportedTypes(): CollaborationType[];
    supportsRole(role: CollaborationRole): boolean;
    supportsType(type: CollaborationType): boolean;
    getCapabilities(): Record<string, any>;
}
//# sourceMappingURL=collaborator.d.ts.map