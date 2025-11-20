export var CollaborationType;
(function (CollaborationType) {
    CollaborationType["TASK_DECOMPOSITION"] = "task_decomposition";
    CollaborationType["SOLUTION_REVIEW"] = "solution_review";
    CollaborationType["KNOWLEDGE_SHARING"] = "knowledge_sharing";
    CollaborationType["CONSENSUS_BUILDING"] = "consensus_building";
    CollaborationType["ERROR_RESOLUTION"] = "error_resolution";
})(CollaborationType || (CollaborationType = {}));
export var CollaborationRole;
(function (CollaborationRole) {
    CollaborationRole["INITIATOR"] = "initiator";
    CollaborationRole["PARTICIPANT"] = "participant";
    CollaborationRole["COORDINATOR"] = "coordinator";
    CollaborationRole["REVIEWER"] = "reviewer";
    CollaborationRole["EXPERT"] = "expert";
})(CollaborationRole || (CollaborationRole = {}));
export var CollaborationStatus;
(function (CollaborationStatus) {
    CollaborationStatus["PENDING"] = "pending";
    CollaborationStatus["IN_PROGRESS"] = "in_progress";
    CollaborationStatus["REVIEWING"] = "reviewing";
    CollaborationStatus["CONSENSUS_REACHED"] = "consensus_reached";
    CollaborationStatus["COMPLETED"] = "completed";
    CollaborationStatus["FAILED"] = "failed";
})(CollaborationStatus || (CollaborationStatus = {}));
export var CollaborationStage;
(function (CollaborationStage) {
    CollaborationStage["PROPOSAL"] = "proposal";
    CollaborationStage["NEGOTIATION"] = "negotiation";
    CollaborationStage["EXECUTION"] = "execution";
    CollaborationStage["REVIEW"] = "review";
    CollaborationStage["CONSENSUS"] = "consensus";
    CollaborationStage["COMPLETION"] = "completion";
})(CollaborationStage || (CollaborationStage = {}));
