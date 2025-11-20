#!/bin/bash

# Fix directory-based imports in dist/index.js files
# When importing from './types', it should be './types/index.js' if types is a directory

echo "🔧 Fixing directory imports in dist/index.js files..."

find libs -name "dist" -type d | while read dist_dir; do
  index_file="$dist_dir/index.js"

  if [ -f "$index_file" ]; then
    echo "  Processing: $index_file"

    # Create backup if not already backed up
    [ ! -f "$index_file.bak" ] && cp "$index_file" "$index_file.bak"

    # Common directory patterns that should be ./dir/index.js not ./dir.js
    common_dirs=("types" "errors" "utils" "core" "handlers" "middleware" "helpers")

    for dir in "${common_dirs[@]}"; do
      # Check if this directory exists in dist
      if [ -d "$dist_dir/$dir" ] && [ -f "$dist_dir/$dir/index.js" ]; then
        # Fix the imports/exports for this directory
        sed -i '' "s|from './${dir}\.js'|from './${dir}/index.js'|g" "$index_file"
        sed -i '' "s|import './${dir}\.js'|import './${dir}/index.js'|g" "$index_file"
      fi
    done

    # Check if file was modified
    if ! diff -q "$index_file" "$index_file.bak" > /dev/null; then
      echo "    ✅ Fixed"
    else
      echo "    ℹ️  No changes needed"
    fi
  fi
done

echo "✅ Done! All directory imports have been fixed"
