#!/bin/bash

cd "/Users/garyoleary/T-Code US-A/forge-framework"

find libs/*/dist -name "*.js" -type f ! -name "*.bak*" | while read f; do
  # Skip if already processed
  [ -f "$f.bak5" ] && continue

  # Add .js to imports - handle paths with slashes
  # Pattern: from './path/to/file' becomes from './path/to/file.js'
  sed -i '.bak5' \
    -e "s|from '\(\./[^']*\)'|from '\1.js'|g" \
    -e "s|from '\(\.\./[^']*\)'|from '\1.js'|g" \
    -e "s|from \"\(\./[^\"]*\)\"|from \"\1.js\"|g" \
    -e "s|from \"\(\.\./[^\"]*\)\"|from \"\1.js\"|g" \
    -e "s|\.js\.js|.js|g" \
    "$f"
done

echo "Done adding .js extensions (v2)"
