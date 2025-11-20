#!/bin/bash
# FORGE Framework Comprehensive Audit Script

echo "=== FORGE Framework Audit ==="
echo "Generated: $(date)"
echo ""

echo "## 1. Package Inventory"
echo ""

for pkg_json in $(find libs apps -maxdepth 2 -name "package.json" -type f | grep -v node_modules | grep -v ".next" | grep -v workspace | grep -v generated | sort); do
  pkg_dir=$(dirname "$pkg_json")
  pkg_name=$(cat "$pkg_json" | grep '"name"' | head -1 | sed 's/.*"name": *"\([^"]*\)".*/\1/')

  echo "### $pkg_name"
  echo "Location: $pkg_dir"

  # Check for src directory and count LOC
  if [ -d "$pkg_dir/src" ]; then
    loc=$(find "$pkg_dir/src" -name "*.ts" -o -name "*.tsx" | xargs wc -l 2>/dev/null | tail -1 | awk '{print $1}')
    file_count=$(find "$pkg_dir/src" -name "*.ts" -o -name "*.tsx" | wc -l)
    echo "Source: $file_count files, $loc LOC"
  else
    echo "Source: NO SRC DIRECTORY"
  fi

  # Check for tests
  if [ -d "$pkg_dir/tests" ] || [ -d "$pkg_dir/test" ] || [ -d "$pkg_dir/__tests__" ]; then
    test_files=$(find "$pkg_dir" -name "*.test.ts" -o -name "*.spec.ts" | wc -l)
    echo "Tests: $test_files test files found"
  else
    echo "Tests: NONE"
  fi

  # Count TODOs
  todo_count=$(find "$pkg_dir/src" -name "*.ts" -o -name "*.tsx" 2>/dev/null | xargs grep -i "TODO" 2>/dev/null | wc -l)
  echo "TODOs: $todo_count"

  # Check for README
  if [ -f "$pkg_dir/README.md" ]; then
    echo "Docs: README.md exists"
  else
    echo "Docs: NO README"
  fi

  echo ""
done
