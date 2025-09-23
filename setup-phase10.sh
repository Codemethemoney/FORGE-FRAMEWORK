#!/bin/bash
# Phase 10: Directory Structure Setup

echo "📁 Creating Phase 10 directory structure..."

# Launch Core
mkdir -p libs/launch-core/src/{orchestrator,deployment,validation,rollback,types,utils}
mkdir -p libs/launch-core/tests

# Iteration Engine
mkdir -p libs/iteration-engine/src/{analyzer,optimizer,feedback,experiments,types,utils}
mkdir -p libs/iteration-engine/tests

# Deployment Manager
mkdir -p libs/deployment-manager/src/{strategies,manifests,health,traffic,types,utils}
mkdir -p libs/deployment-manager/tests

# Feedback Loop
mkdir -p libs/feedback-loop/src/{collectors,processors,actions,reporting,types}
mkdir -p libs/feedback-loop/tests

# Scripts and Configurations
mkdir -p scripts/launch/{pre-flight,deployment,post-launch,rollback}
mkdir -p monitoring/dashboards/{kpi,sla,performance,business}
mkdir -p docs/runbooks/{deployment,incident,maintenance,disaster-recovery}

echo "✅ Directory structure created"
