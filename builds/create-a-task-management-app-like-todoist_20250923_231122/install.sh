#!/bin/bash
echo "🚀 Installing ucreate-a-task-management-app-like-todoist..."

# Install frontend dependencies
cd frontend && npm install && cd ..

# Install backend dependencies
cd backend && npm install && cd ..

echo "✅ Installation complete!"
echo "Run 'npm run dev' to start development servers"
