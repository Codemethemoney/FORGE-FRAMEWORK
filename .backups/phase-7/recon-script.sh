#!/bin/bash
# Phase 7 Reconnaissance Script

echo "# Phase 7 Reconnaissance Report" > .backups/phase-7/RECONNAISSANCE_REPORT.md
echo "Generated: $(date)" >> .backups/phase-7/RECONNAISSANCE_REPORT.md
echo "" >> .backups/phase-7/RECONNAISSANCE_REPORT.md

echo "## Agent Infrastructure Analysis" >> .backups/phase-7/RECONNAISSANCE_REPORT.md
echo "" >> .backups/phase-7/RECONNAISSANCE_REPORT.md

# Find all agent directories
echo "### Agent Libraries Found" >> .backups/phase-7/RECONNAISSANCE_REPORT.md
echo "\`\`\`" >> .backups/phase-7/RECONNAISSANCE_REPORT.md
find "libs" -type d -name "agent-*" | sort >> .backups/phase-7/RECONNAISSANCE_REPORT.md
echo "\`\`\`" >> .backups/phase-7/RECONNAISSANCE_REPORT.md
echo "" >> .backups/phase-7/RECONNAISSANCE_REPORT.md

# Count lines in each agent
echo "### Lines of Code per Agent" >> .backups/phase-7/RECONNAISSANCE_REPORT.md
echo "\`\`\`" >> .backups/phase-7/RECONNAISSANCE_REPORT.md
for dir in libs/agent-*; do
  loc=$(find "$dir/src" -name "*.ts" -exec cat {} \; 2>/dev/null | wc -l)
  echo "$(basename $dir): $loc lines" >> .backups/phase-7/RECONNAISSANCE_REPORT.md
done
echo "\`\`\`" >> .backups/phase-7/RECONNAISSANCE_REPORT.md
echo "" >> .backups/phase-7/RECONNAISSANCE_REPORT.md

# List package.json dependencies
echo "### Agent Dependencies" >> .backups/phase-7/RECONNAISSANCE_REPORT.md
for dir in libs/agent-{core,test,audit,memory,provenance}; do
  if [ -f "$dir/package.json" ]; then
    echo "#### $(basename $dir)" >> .backups/phase-7/RECONNAISSANCE_REPORT.md
    echo "\`\`\`json" >> .backups/phase-7/RECONNAISSANCE_REPORT.md
    cat "$dir/package.json" | grep -A 20 '"dependencies"' | head -25 >> .backups/phase-7/RECONNAISSANCE_REPORT.md
    echo "\`\`\`" >> .backups/phase-7/RECONNAISSANCE_REPORT.md
    echo "" >> .backups/phase-7/RECONNAISSANCE_REPORT.md
  fi
done

echo "Reconnaissance report generated at .backups/phase-7/RECONNAISSANCE_REPORT.md"
