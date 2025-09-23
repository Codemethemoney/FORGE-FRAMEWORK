#!/bin/bash

# Create directory structure for B-Mad Templates
mkdir -p src/{core,engine,templates,patterns,learning,validation,cache,utils,types}
mkdir -p src/templates/{web,api,mobile,data,ml,infrastructure,security,testing}
mkdir -p src/patterns/{decomposition,aggregation,validation,optimization}
mkdir -p tests/{unit,integration,performance}

echo "✅ Directory structure created for bmad-templates"
