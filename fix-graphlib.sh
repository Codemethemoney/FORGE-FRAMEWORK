#!/bin/bash

cd "/Users/garyoleary/T-Code US-A/forge-framework"

find libs/bmad-graph/dist -name "*.js" -type f -exec grep -l "from 'graphlib'" {} \; | while read f; do
  echo "Fixing $f"
  sed -i '.graphlib-fix' \
    -e "s|import { Graph, alg, json } from 'graphlib';|import graphlib from 'graphlib';\nconst { Graph, alg, json } = graphlib;|" \
    -e "s|import { alg } from 'graphlib';|import graphlib from 'graphlib';\nconst { alg } = graphlib;|" \
    -e "s|import { Graph } from 'graphlib';|import graphlib from 'graphlib';\nconst { Graph } = graphlib;|" \
    -e "s|import { json } from 'graphlib';|import graphlib from 'graphlib';\nconst { json } = graphlib;|" \
    "$f"
done

echo "Done fixing graphlib imports"
