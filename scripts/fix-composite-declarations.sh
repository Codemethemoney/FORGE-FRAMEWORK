#!/bin/bash

echo "Fixing TypeScript composite project declaration settings..."

# Find all tsconfig.json files with composite:true and declaration:false
FILES=$(grep -l '"composite": true' libs/*/tsconfig.json packages/*/tsconfig.json 2>/dev/null | xargs grep -l '"declaration": false' 2>/dev/null)

for file in $FILES; do
  echo "Fixing $file..."
  # Replace declaration: false with declaration: true
  sed -i.bak 's/"declaration": false/"declaration": true/g' "$file"
  # Replace declarationMap: false with declarationMap: true
  sed -i.bak2 's/"declarationMap": false/"declarationMap": true/g' "$file"
  # Remove backup files
  rm "${file}.bak" "${file}.bak2" 2>/dev/null
done

echo "✓ Fixed all composite project declaration settings"