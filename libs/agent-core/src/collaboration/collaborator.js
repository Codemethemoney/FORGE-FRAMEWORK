import { CollaborationManager } from './collaboration-manager';
export class Collaborator {
    collaborationManager;
    collaborationCapabilities;
    initializeCollaborator(agentId, messageBus, telemetryCollector, capabilities) {
        this.collaborationManager = new CollaborationManager(agentId, messageBus, telemetryCollector);
        this.collaborationCapabilities = capabilities;
        this.setupCollaborationHandlers();
    }
    setupCollaborationHandlers() {
        this.collaborationManager.on('collaboration:completed', (result) => {
            this.onCollaborationCompleted(result);
        });
        this.collaborationManager.on('collaboration:failed', (error) => {
            this.onCollaborationFailed(error);
        });
    }
    async startCollaboration(type, task, requiredRoles, context) {
        const proposal = {
            type,
            task,
            requiredRoles,
            context,
            priority: task.priority,
            deadline: task.deadline
        };
        return this.collaborationManager.proposeCollaboration(proposal);
    }
    onCollaborationCompleted(result) {
    }
    onCollaborationFailed(error) {
    }
    getSupportedRoles() {
        return this.collaborationCapabilities.supportedRoles;
    }
    getSupportedTypes() {
        return this.collaborationCapabilities.supportedTypes;
    }
    supportsRole(role) {
        return this.collaborationCapabilities.supportedRoles.includes(role);
    }
    supportsType(type) {
        return this.collaborationCapabilities.supportedTypes.includes(type);
    }
    getCapabilities() {
        return this.collaborationCapabilities.capabilities || {};
    }
}
