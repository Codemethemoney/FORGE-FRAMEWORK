#!/bin/bash
# Fix imports by adding .js extensions

echo "Fixing imports in src/ directory..."

# Find all TypeScript files and add .js extensions to relative imports
find src -name "*.ts" -type f | while read file; do
  echo "Processing $file..."

  # Add .js to relative imports that don't already have it
  # Handle: from './xxx' -> from './xxx.js'
  # Handle: from '../xxx' -> from '../xxx.js'
  # Handle: from './xxx/yyy' -> from './xxx/yyy.js'
  # Skip: from '@forge/...' (workspace packages)
  # Skip: from 'pg', 'ioredis', etc. (npm packages)

  sed -i.bak -E "s#from '(\\.\\./|\\./)[^']+(?<!\.js)'#&.js'#g; s#\\.js\\.js#.js#g" "$file"

  # Clean up backup files
  rm -f "${file}.bak"
done

echo "Done! All imports fixed."
