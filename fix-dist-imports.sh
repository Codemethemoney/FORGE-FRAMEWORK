#!/bin/bash

# Fix all dist/index.js files to include .js extensions
# This is required for ES modules to work properly in Node.js

echo "🔧 Fixing .js extensions in dist/index.js files..."

find libs -name "dist" -type d | while read dist_dir; do
  index_file="$dist_dir/index.js"

  if [ -f "$index_file" ]; then
    echo "  Processing: $index_file"

    # Create backup
    cp "$index_file" "$index_file.bak"

    # Fix export/import statements to include .js
    # Pattern 1: export * from './path'
    # Pattern 2: export { ... } from './path'
    # Pattern 3: import { ... } from './path'
    # Pattern 4: import './path'

    sed -i '' \
      -e "s|from '\./\([^']*\)';|from './\1.js';|g" \
      -e "s|from \"\./\([^\"]*\)\";|from \"./\1.js\";|g" \
      -e "s|import '\./\([^']*\)';|import './\1.js';|g" \
      -e "s|import \"\./\([^\"]*\)\";|import \"./\1.js\";|g" \
      -e "s|\.js\.js|.js|g" \
      "$index_file"

    # Check if file was modified
    if ! diff -q "$index_file" "$index_file.bak" > /dev/null; then
      echo "    ✅ Fixed"
    else
      echo "    ℹ️  No changes needed"
      rm "$index_file.bak"
    fi
  fi
done

echo "✅ Done! All dist/index.js files have been fixed"
