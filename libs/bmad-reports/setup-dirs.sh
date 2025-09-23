#!/bin/bash
# Setup directory structure for bmad-reports

mkdir -p src/{core,generators,visualizations,formatters,exporters,streaming,cache,types,utils}
mkdir -p src/generators/{executive,technical,performance,validation,improvement}
mkdir -p src/visualizations/{charts,graphs,timelines,heatmaps}
mkdir -p src/formatters/{html,pdf,json,markdown,xml}
mkdir -p src/exporters/{file,api,webhook}
mkdir -p tests/{unit,integration,performance}
mkdir -p tests/unit/{generators,visualizations,formatters}
mkdir -p tests/integration/{e2e,pipelines}
mkdir -p docs/{api,examples,templates}
chmod +x setup-dirs.sh
