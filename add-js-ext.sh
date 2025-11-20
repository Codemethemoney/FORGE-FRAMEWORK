#!/bin/bash

cd "/Users/garyoleary/T-Code US-A/forge-framework"

find libs/*/dist -name "*.js" -type f ! -name "*.bak*" | while read f; do
  # Skip if already processed
  [ -f "$f.bak4" ] && continue

  # Add .js to imports like from './batch' or from '../batch'
  sed -i '.bak4' \
    -e "s|from '\./\([a-zA-Z0-9_-]*\)'|from './\1.js'|g" \
    -e "s|from '\.\./\([a-zA-Z0-9_-]*\)'|from '../\1.js'|g" \
    "$f"
done

echo "Done adding .js extensions"
