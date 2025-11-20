#!/bin/bash

# Fix ALL .js files in dist directories using Perl for better regex support

echo "🔧 Comprehensive fix for all dist .js files using Perl..."

count=0

find libs/*/dist -name "*.js" -type f ! -name "*.bak*" | while read js_file; do
  # Skip if already processed
  [ -f "$js_file.bak2" ] && continue

  # Create backup
  cp "$js_file" "$js_file.bak2"

  # Use Perl for better regex support
  # Add .js extension to relative imports that don't already have it
  perl -i -pe "s|from '(\.\.?/[^']+?)'\s*;|from '\$1.js';|g unless /\.js';/; \
               s|from \"(\.\.?/[^\"]+?)\"\s*;|from \"\$1.js\";|g unless /\.js\";/; \
               s|import '(\.\.?/[^']+?)'\s*;|import '\$1.js';|g unless /\.js';/; \
               s|import \"(\.\.?/[^\"]+?)\"\s*;|import \"\$1.js\";|g unless /\.js\";/;" "$js_file"

  # Fix directory imports: ./errors.js -> ./errors/index.js
  file_dir=$(dirname "$js_file")

  for dir_name in "errors" "types" "utils" "core" "handlers"; do
    # Check for sibling directory
    if [ -d "$file_dir/$dir_name" ] && [ -f "$file_dir/$dir_name/index.js" ]; then
      perl -i -pe "s|from '\./${dir_name}\.js'|from './${dir_name}/index.js'|g; \
                   s|from \"\./${dir_name}\.js\"|from \"./${dir_name}/index.js\"|g;" "$js_file"
    fi

    # Check for parent directory
    file_parent=$(dirname "$file_dir")
    if [ -d "$file_parent/$dir_name" ] && [ -f "$file_parent/$dir_name/index.js" ]; then
      perl -i -pe "s|from '\.\./${dir_name}\.js'|from '../${dir_name}/index.js'|g; \
                   s|from \"\.\./${dir_name}\.js\"|from \"../${dir_name}/index.js\"|g;" "$js_file"
    fi
  done

  ((count++))
  if [ $((count % 50)) -eq 0 ]; then
    echo "  Processed $count files..."
  fi
done

echo "✅ Done! Processed $count .js files"
