#!/bin/bash

# Fix ALL .js files in dist directories to use proper ES module imports
# This handles both adding .js extensions and fixing directory imports

echo "🔧 Comprehensive fix for all dist .js files..."

# Find all .js files in libs/*/dist directories
find libs/*/dist -name "*.js" -type f ! -name "*.bak" | while read js_file; do
  dist_dir=$(dirname "$js_file")

  # Get the root dist directory for this file
  while [ "$(basename "$dist_dir")" != "dist" ] && [ "$dist_dir" != "libs" ]; do
    dist_dir=$(dirname "$dist_dir")
  done

  if [ "$(basename "$dist_dir")" != "dist" ]; then
    continue
  fi

  # Create backup if not already backed up
  [ ! -f "$js_file.bak2" ] && cp "$js_file" "$js_file.bak2"

  # Add .js to relative imports that don't have it
  # But skip if it already ends with .js
  sed -i '' -E \
    -e "s|from '(\./[^']+)(?<!\.js)'|from '\1.js'|g" \
    -e "s|from \"(\./[^\"]+)(?<!\.js)\"|from \"\1.js\"|g" \
    -e "s|import '(\./[^']+)(?<!\.js)'|import '\1.js'|g" \
    -e "s|import \"(\./[^\"]+)(?<!\.js)\"|import \"\1.js\"|g" \
    "$js_file"

  # Fix common directory imports: ./errors.js -> ./errors/index.js
  for dir_name in "errors" "types" "utils" "core" "handlers" "middleware"; do
    # Check if sibling directory exists (relative to current file)
    file_dir=$(dirname "$js_file")
    if [ -d "$file_dir/$dir_name" ] && [ -f "$file_dir/$dir_name/index.js" ]; then
      sed -i '' "s|from '\.\/${dir_name}\.js'|from './${dir_name}/index.js'|g" "$js_file"
      sed -i '' "s|from \"\.\/${dir_name}\.js\"|from \"./${dir_name}/index.js\"|g" "$js_file"
      sed -i '' "s|import '\.\/${dir_name}\.js'|import './${dir_name}/index.js'|g" "$js_file"
      sed -i '' "s|import \"\.\/${dir_name}\.js\"|import \"./${dir_name}/index.js\"|g" "$js_file"
    fi

    # Check parent directory level ../errors.js -> ../errors/index.js
    file_parent=$(dirname "$file_dir")
    if [ -d "$file_parent/$dir_name" ] && [ -f "$file_parent/$dir_name/index.js" ]; then
      sed -i '' "s|from '\.\.\/${dir_name}\.js'|from '../${dir_name}/index.js'|g" "$js_file"
      sed -i '' "s|from \"\.\.\/${dir_name}\.js\"|from \"../${dir_name}/index.js\"|g" "$js_file"
      sed -i '' "s|import '\.\.\/${dir_name}\.js'|import '../${dir_name}/index.js'|g" "$js_file"
      sed -i '' "s|import \"\.\.\/${dir_name}\.js\"|import \"../${dir_name}/index.js\"|g" "$js_file"
    fi
  done
done

echo "✅ Done! All .js files in dist directories have been fixed"
