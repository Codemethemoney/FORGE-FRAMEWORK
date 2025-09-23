/**
 * @fileoverview Graph visualization for B-Mad task graphs
 * @module @forge/bmad-graph/visualization
 */

import { Graph } from 'graphlib';
import {
  GraphNode,
  GraphEdge,
  NodePosition,
  GraphLayout,
  GraphRenderer,
  VisualizationConfig,
  VisualizationTheme,
  NodeStatus
} from '../types';

/**
 * Visualization output formats
 */
export interface VisualizationOutput {
  format: 'svg' | 'html' | 'ascii' | 'dot' | 'json';
  content: string;
  metadata?: Record<string, any>;
}

/**
 * Layout result
 */
export interface LayoutResult {
  positions: Map<string, NodePosition>;
  bounds: {
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
    width: number;
    height: number;
  };
}

/**
 * Graph visualizer for different output formats
 */
export class GraphVisualizer {
  private graph: Graph;
  private nodes: Map<string, GraphNode>;
  private edges: Map<string, GraphEdge>;
  private config: VisualizationConfig;
  private theme: VisualizationTheme;

  constructor(
    graph: Graph,
    nodes: Map<string, GraphNode>,
    edges: Map<string, GraphEdge>,
    config?: Partial<VisualizationConfig>
  ) {
    this.graph = graph;
    this.nodes = nodes;
    this.edges = edges;
    this.config = {
      layout: GraphLayout.HIERARCHICAL,
      renderer: GraphRenderer.SVG,
      interactive: false,
      animations: false,
      theme: this.getDefaultTheme(),
      ...config
    };
    this.theme = this.config.theme || this.getDefaultTheme();
  }

  /**
   * Generate visualization
   */
  async visualize(): Promise<VisualizationOutput> {
    // Apply layout algorithm
    const layoutResult = await this.applyLayout();
    
    // Update node positions
    layoutResult.positions.forEach((position, nodeId) => {
      const node = this.nodes.get(nodeId);
      if (node) {
        node.position = position;
      }
    });

    // Render based on selected renderer
    switch (this.config.renderer) {
      case GraphRenderer.SVG:
        return this.renderSVG(layoutResult);
      case GraphRenderer.CANVAS:
        return this.renderCanvas(layoutResult);
      case GraphRenderer.WEBGL:
        return this.renderWebGL(layoutResult);
      case GraphRenderer.ASCII:
        return this.renderASCII(layoutResult);
      case GraphRenderer.GRAPHVIZ:
        return this.renderGraphviz();
      default:
        return this.renderSVG(layoutResult);
    }
  }

  /**
   * Apply layout algorithm
   */
  private async applyLayout(): Promise<LayoutResult> {
    switch (this.config.layout) {
      case GraphLayout.HIERARCHICAL:
        return this.hierarchicalLayout();
      case GraphLayout.FORCE_DIRECTED:
        return this.forceDirectedLayout();
      case GraphLayout.CIRCULAR:
        return this.circularLayout();
      case GraphLayout.TREE:
        return this.treeLayout();
      case GraphLayout.DAGRE:
        return this.dagreLayout();
      default:
        return this.hierarchicalLayout();
    }
  }

  /**
   * Hierarchical layout (Sugiyama algorithm)
   */
  private hierarchicalLayout(): LayoutResult {
    const positions = new Map<string, NodePosition>();
    const layers = this.assignLayers();
    const nodeSpacing = 100;
    const layerSpacing = 150;
    
    // Position nodes in layers
    layers.forEach((layerNodes, layerIndex) => {
      const layerWidth = layerNodes.length * nodeSpacing;
      const startX = -layerWidth / 2;
      
      layerNodes.forEach((nodeId, nodeIndex) => {
        positions.set(nodeId, {
          x: startX + nodeIndex * nodeSpacing,
          y: layerIndex * layerSpacing,
          layer: layerIndex
        });
      });
    });

    // Minimize edge crossings
    this.minimizeCrossings(layers, positions);
    
    // Calculate bounds
    const bounds = this.calculateBounds(positions);
    
    return { positions, bounds };
  }

  /**
   * Force-directed layout (Fruchterman-Reingold algorithm)
   */
  private forceDirectedLayout(): LayoutResult {
    const positions = new Map<string, NodePosition>();
    const nodes = Array.from(this.nodes.keys());
    const area = nodes.length * 10000;
    const k = Math.sqrt(area / nodes.length);
    const iterations = 100;
    const temperature = 100;
    const cooling = 0.95;
    
    // Initialize random positions
    nodes.forEach(nodeId => {
      positions.set(nodeId, {
        x: Math.random() * Math.sqrt(area) - Math.sqrt(area) / 2,
        y: Math.random() * Math.sqrt(area) - Math.sqrt(area) / 2
      });
    });
    
    // Force simulation
    let t = temperature;
    for (let iter = 0; iter < iterations; iter++) {
      const forces = new Map<string, { fx: number; fy: number }>();
      
      // Initialize forces
      nodes.forEach(nodeId => {
        forces.set(nodeId, { fx: 0, fy: 0 });
      });
      
      // Repulsive forces between all nodes
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const node1 = nodes[i];
          const node2 = nodes[j];
          const pos1 = positions.get(node1)!;
          const pos2 = positions.get(node2)!;
          
          const dx = pos2.x - pos1.x;
          const dy = pos2.y - pos1.y;
          const distance = Math.sqrt(dx * dx + dy * dy);
          
          if (distance > 0) {
            const repulsion = k * k / distance;
            const fx = (dx / distance) * repulsion;
            const fy = (dy / distance) * repulsion;
            
            forces.get(node1)!.fx -= fx;
            forces.get(node1)!.fy -= fy;
            forces.get(node2)!.fx += fx;
            forces.get(node2)!.fy += fy;
          }
        }
      }
      
      // Attractive forces for edges
      this.edges.forEach(edge => {
        const pos1 = positions.get(edge.source)!;
        const pos2 = positions.get(edge.target)!;
        
        const dx = pos2.x - pos1.x;
        const dy = pos2.y - pos1.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        
        if (distance > 0) {
          const attraction = distance * distance / k;
          const fx = (dx / distance) * attraction;
          const fy = (dy / distance) * attraction;
          
          forces.get(edge.source)!.fx += fx;
          forces.get(edge.source)!.fy += fy;
          forces.get(edge.target)!.fx -= fx;
          forces.get(edge.target)!.fy -= fy;
        }
      });
      
      // Apply forces with temperature
      nodes.forEach(nodeId => {
        const pos = positions.get(nodeId)!;
        const force = forces.get(nodeId)!;
        
        const displacement = Math.sqrt(force.fx * force.fx + force.fy * force.fy);
        if (displacement > 0) {
          const limitedDisplacement = Math.min(displacement, t);
          pos.x += (force.fx / displacement) * limitedDisplacement;
          pos.y += (force.fy / displacement) * limitedDisplacement;
        }
      });
      
      // Cool down
      t *= cooling;
    }
    
    const bounds = this.calculateBounds(positions);
    return { positions, bounds };
  }

  /**
   * Circular layout
   */
  private circularLayout(): LayoutResult {
    const positions = new Map<string, NodePosition>();
    const nodes = Array.from(this.nodes.keys());
    const radius = nodes.length * 30;
    const angleStep = (2 * Math.PI) / nodes.length;
    
    nodes.forEach((nodeId, index) => {
      const angle = index * angleStep;
      positions.set(nodeId, {
        x: radius * Math.cos(angle),
        y: radius * Math.sin(angle)
      });
    });
    
    const bounds = this.calculateBounds(positions);
    return { positions, bounds };
  }

  /**
   * Tree layout
   */
  private treeLayout(): LayoutResult {
    const positions = new Map<string, NodePosition>();
    const roots = this.findRoots();
    const nodeSpacing = 50;
    const levelSpacing = 100;
    let currentX = 0;
    
    // Layout each tree
    roots.forEach(root => {
      const treeWidth = this.layoutSubtree(root, positions, currentX, 0, nodeSpacing, levelSpacing);
      currentX += treeWidth + nodeSpacing * 2;
    });
    
    const bounds = this.calculateBounds(positions);
    return { positions, bounds };
  }

  /**
   * Layout subtree recursively
   */
  private layoutSubtree(
    nodeId: string,
    positions: Map<string, NodePosition>,
    x: number,
    y: number,
    nodeSpacing: number,
    levelSpacing: number
  ): number {
    // Position current node
    positions.set(nodeId, { x, y });
    
    const children = this.graph.successors(nodeId) || [];
    if (children.length === 0) {
      return nodeSpacing;
    }
    
    // Layout children
    let totalWidth = 0;
    let childX = x;
    
    children.forEach(child => {
      const childWidth = this.layoutSubtree(
        child,
        positions,
        childX,
        y + levelSpacing,
        nodeSpacing,
        levelSpacing
      );
      childX += childWidth;
      totalWidth += childWidth;
    });
    
    // Center parent over children
    const centerX = x + totalWidth / 2 - nodeSpacing / 2;
    positions.set(nodeId, { x: centerX, y });
    
    return totalWidth;
  }

  /**
   * Dagre layout (uses simplified version)
   */
  private dagreLayout(): LayoutResult {
    // Simplified dagre-like layout
    return this.hierarchicalLayout();
  }

  /**
   * Render as SVG
   */
  private renderSVG(layout: LayoutResult): VisualizationOutput {
    const { positions, bounds } = layout;
    const width = bounds.width + 100;
    const height = bounds.height + 100;
    const offsetX = -bounds.minX + 50;
    const offsetY = -bounds.minY + 50;
    
    let svg = `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">\n`;
    
    // Add styles
    svg += this.getSVGStyles();
    
    // Add background
    svg += `  <rect width="${width}" height="${height}" fill="${this.theme.backgroundColor || '#f8f9fa'}"/>\n`;
    
    // Render edges
    this.edges.forEach(edge => {
      const sourcePos = positions.get(edge.source);
      const targetPos = positions.get(edge.target);
      
      if (sourcePos && targetPos) {
        const x1 = sourcePos.x + offsetX;
        const y1 = sourcePos.y + offsetY;
        const x2 = targetPos.x + offsetX;
        const y2 = targetPos.y + offsetY;
        
        // Edge line
        svg += `  <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" `;
        svg += `stroke="${this.getEdgeColor(edge)}" `;
        svg += `stroke-width="${edge.weight * 2}" `;
        svg += `marker-end="url(#arrowhead)" `;
        svg += `opacity="${edge.metadata.optional ? 0.5 : 1}"/>\n`;
        
        // Edge label
        if (edge.type !== 'dependency') {
          const midX = (x1 + x2) / 2;
          const midY = (y1 + y2) / 2;
          svg += `  <text x="${midX}" y="${midY}" class="edge-label">${edge.type}</text>\n`;
        }
      }
    });
    
    // Render nodes
    this.nodes.forEach((node, nodeId) => {
      const pos = positions.get(nodeId);
      
      if (pos) {
        const x = pos.x + offsetX;
        const y = pos.y + offsetY;
        
        // Node circle
        svg += `  <circle cx="${x}" cy="${y}" r="30" `;
        svg += `fill="${this.getNodeColor(node)}" `;
        svg += `stroke="${node.metadata.criticalPath ? '#ff0000' : '#333333'}" `;
        svg += `stroke-width="${node.metadata.criticalPath ? 3 : 1}"/>\n`;
        
        // Node label
        svg += `  <text x="${x}" y="${y}" class="node-label">${this.truncateLabel(nodeId)}</text>\n`;
        
        // Status indicator
        if (node.status !== NodeStatus.PENDING) {
          svg += this.renderStatusIndicator(x, y - 20, node.status);
        }
      }
    });
    
    // Add arrow marker definition
    svg += this.getArrowMarker();
    
    svg += '</svg>';
    
    return {
      format: 'svg',
      content: svg,
      metadata: { width, height, nodeCount: this.nodes.size, edgeCount: this.edges.size }
    };
  }

  /**
   * Render as HTML5 Canvas
   */
  private renderCanvas(layout: LayoutResult): VisualizationOutput {
    const { positions, bounds } = layout;
    const width = bounds.width + 100;
    const height = bounds.height + 100;
    
    const html = `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { margin: 0; padding: 20px; font-family: Arial, sans-serif; }
    canvas { border: 1px solid #ddd; }
    .controls { margin-bottom: 10px; }
    button { margin-right: 10px; padding: 5px 10px; }
  </style>
</head>
<body>
  <div class="controls">
    <button onclick="zoomIn()">Zoom In</button>
    <button onclick="zoomOut()">Zoom Out</button>
    <button onclick="resetView()">Reset</button>
  </div>
  <canvas id="graph" width="${width}" height="${height}"></canvas>
  <script>
    const canvas = document.getElementById('graph');
    const ctx = canvas.getContext('2d');
    let scale = 1;
    let offsetX = ${-bounds.minX + 50};
    let offsetY = ${-bounds.minY + 50};
    
    const nodes = ${JSON.stringify(Array.from(this.nodes.entries()))};
    const edges = ${JSON.stringify(Array.from(this.edges.entries()))};
    const positions = ${JSON.stringify(Array.from(positions.entries()))};
    
    function draw() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.save();
      ctx.scale(scale, scale);
      
      // Draw edges
      edges.forEach(([id, edge]) => {
        const sourcePos = positions.find(p => p[0] === edge.source)?.[1];
        const targetPos = positions.find(p => p[0] === edge.target)?.[1];
        
        if (sourcePos && targetPos) {
          ctx.beginPath();
          ctx.moveTo(sourcePos.x + offsetX, sourcePos.y + offsetY);
          ctx.lineTo(targetPos.x + offsetX, targetPos.y + offsetY);
          ctx.strokeStyle = '#666';
          ctx.lineWidth = edge.weight * 2;
          ctx.stroke();
        }
      });
      
      // Draw nodes
      nodes.forEach(([id, node]) => {
        const pos = positions.find(p => p[0] === id)?.[1];
        
        if (pos) {
          const x = pos.x + offsetX;
          const y = pos.y + offsetY;
          
          // Node circle
          ctx.beginPath();
          ctx.arc(x, y, 20, 0, 2 * Math.PI);
          ctx.fillStyle = getNodeColor(node);
          ctx.fill();
          ctx.strokeStyle = node.metadata.criticalPath ? '#ff0000' : '#333';
          ctx.lineWidth = node.metadata.criticalPath ? 3 : 1;
          ctx.stroke();
          
          // Node label
          ctx.fillStyle = '#000';
          ctx.font = '12px Arial';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(id.substring(0, 8), x, y);
        }
      });
      
      ctx.restore();
    }
    
    function getNodeColor(node) {
      switch (node.status) {
        case 'completed': return '#4caf50';
        case 'executing': return '#2196f3';
        case 'failed': return '#f44336';
        case 'blocked': return '#ff9800';
        default: return '#e0e0e0';
      }
    }
    
    function zoomIn() { scale *= 1.2; draw(); }
    function zoomOut() { scale /= 1.2; draw(); }
    function resetView() { scale = 1; draw(); }
    
    draw();
  </script>
</body>
</html>
    `;
    
    return {
      format: 'html',
      content: html,
      metadata: { width, height }
    };
  }

  /**
   * Render as WebGL (Three.js)
   */
  private renderWebGL(layout: LayoutResult): VisualizationOutput {
    // Simplified WebGL rendering
    const html = `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { margin: 0; overflow: hidden; }
  </style>
  <script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>
</head>
<body>
  <script>
    // Three.js 3D graph visualization
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    const renderer = new THREE.WebGLRenderer();
    
    renderer.setSize(window.innerWidth, window.innerHeight);
    document.body.appendChild(renderer.domElement);
    
    // Add nodes and edges (simplified)
    const nodeGeometry = new THREE.SphereGeometry(5, 32, 32);
    const nodeMaterial = new THREE.MeshBasicMaterial({ color: 0x2196f3 });
    
    ${Array.from(this.nodes.keys()).map((nodeId, i) => `
    const node${i} = new THREE.Mesh(nodeGeometry, nodeMaterial);
    node${i}.position.set(${i * 20 - 50}, 0, 0);
    scene.add(node${i});
    `).join('\n')}
    
    camera.position.z = 100;
    
    function animate() {
      requestAnimationFrame(animate);
      renderer.render(scene, camera);
    }
    
    animate();
  </script>
</body>
</html>
    `;
    
    return {
      format: 'html',
      content: html
    };
  }

  /**
   * Render as ASCII art
   */
  private renderASCII(layout: LayoutResult): VisualizationOutput {
    const { positions, bounds } = layout;
    const width = Math.ceil(bounds.width / 10) + 10;
    const height = Math.ceil(bounds.height / 10) + 10;
    const grid: string[][] = Array(height).fill(null).map(() => Array(width).fill(' '));
    
    // Scale and offset positions
    const scale = 0.1;
    const offsetX = -bounds.minX * scale + 5;
    const offsetY = -bounds.minY * scale + 5;
    
    // Draw edges
    this.edges.forEach(edge => {
      const sourcePos = positions.get(edge.source);
      const targetPos = positions.get(edge.target);
      
      if (sourcePos && targetPos) {
        const x1 = Math.round(sourcePos.x * scale + offsetX);
        const y1 = Math.round(sourcePos.y * scale + offsetY);
        const x2 = Math.round(targetPos.x * scale + offsetX);
        const y2 = Math.round(targetPos.y * scale + offsetY);
        
        // Draw line (simplified)
        this.drawASCIILine(grid, x1, y1, x2, y2);
      }
    });
    
    // Draw nodes
    this.nodes.forEach((node, nodeId) => {
      const pos = positions.get(nodeId);
      
      if (pos) {
        const x = Math.round(pos.x * scale + offsetX);
        const y = Math.round(pos.y * scale + offsetY);
        
        if (x >= 0 && x < width && y >= 0 && y < height) {
          // Draw node as letter or symbol
          const symbol = node.metadata.criticalPath ? '*' : 'o';
          grid[y][x] = symbol;
          
          // Add label if space permits
          const label = nodeId.substring(0, 3);
          for (let i = 0; i < label.length && x + i + 1 < width; i++) {
            grid[y][x + i + 1] = label[i];
          }
        }
      }
    });
    
    // Convert grid to string
    const ascii = grid.map(row => row.join('')).join('\n');
    
    return {
      format: 'ascii',
      content: ascii,
      metadata: { width, height }
    };
  }

  /**
   * Draw ASCII line
   */
  private drawASCIILine(grid: string[][], x1: number, y1: number, x2: number, y2: number): void {
    const dx = Math.abs(x2 - x1);
    const dy = Math.abs(y2 - y1);
    const sx = x1 < x2 ? 1 : -1;
    const sy = y1 < y2 ? 1 : -1;
    let err = dx - dy;
    let x = x1;
    let y = y1;
    
    while (true) {
      if (x >= 0 && x < grid[0].length && y >= 0 && y < grid.length) {
        if (grid[y][x] === ' ') {
          // Choose character based on direction
          if (Math.abs(dx) > Math.abs(dy)) {
            grid[y][x] = '-';
          } else if (Math.abs(dy) > Math.abs(dx)) {
            grid[y][x] = '|';
          } else {
            grid[y][x] = dx * sx > 0 && dy * sy > 0 ? '\\' : '/';
          }
        }
      }
      
      if (x === x2 && y === y2) break;
      
      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        x += sx;
      }
      if (e2 < dx) {
        err += dx;
        y += sy;
      }
    }
  }

  /**
   * Render as Graphviz DOT format
   */
  private renderGraphviz(): VisualizationOutput {
    let dot = 'digraph TaskGraph {\n';
    dot += '  rankdir=TB;\n';
    dot += '  node [shape=circle];\n';
    dot += '  edge [dir=forward];\n\n';
    
    // Add nodes
    this.nodes.forEach((node, nodeId) => {
      const color = this.getNodeColor(node);
      const style = node.metadata.criticalPath ? 'bold' : 'solid';
      
      dot += `  "${nodeId}" [label="${this.truncateLabel(nodeId)}", `;
      dot += `color="${color}", style="${style}"];\n`;
    });
    
    dot += '\n';
    
    // Add edges
    this.edges.forEach(edge => {
      const style = edge.metadata.optional ? 'dashed' : 'solid';
      const color = this.getEdgeColor(edge);
      
      dot += `  "${edge.source}" -> "${edge.target}" `;
      dot += `[style="${style}", color="${color}", weight=${edge.weight}];\n`;
    });
    
    dot += '}';
    
    return {
      format: 'dot',
      content: dot,
      metadata: {
        command: 'dot -Tsvg input.dot -o output.svg'
      }
    };
  }

  // Helper methods

  private assignLayers(): Map<number, string[]> {
    const layers = new Map<number, string[]>();
    const depths = new Map<string, number>();
    
    // Calculate depth for each node
    const sorted = this.topologicalSort();
    sorted.forEach(nodeId => {
      const predecessors = this.graph.predecessors(nodeId) || [];
      const maxPredDepth = predecessors.reduce((max, pred) => {
        return Math.max(max, depths.get(pred) || 0);
      }, -1);
      depths.set(nodeId, maxPredDepth + 1);
    });
    
    // Group nodes by depth
    depths.forEach((depth, nodeId) => {
      if (!layers.has(depth)) {
        layers.set(depth, []);
      }
      layers.get(depth)!.push(nodeId);
    });
    
    return layers;
  }

  private minimizeCrossings(layers: Map<number, string[]>, positions: Map<string, NodePosition>): void {
    // Simplified crossing minimization
    // In a real implementation, this would use barycenter or median heuristics
    layers.forEach(layer => {
      layer.sort((a, b) => {
        const posA = positions.get(a)!;
        const posB = positions.get(b)!;
        return posA.x - posB.x;
      });
    });
  }

  private calculateBounds(positions: Map<string, NodePosition>) {
    let minX = Infinity, minY = Infinity;
    let maxX = -Infinity, maxY = -Infinity;
    
    positions.forEach(pos => {
      minX = Math.min(minX, pos.x);
      minY = Math.min(minY, pos.y);
      maxX = Math.max(maxX, pos.x);
      maxY = Math.max(maxY, pos.y);
    });
    
    return {
      minX, minY, maxX, maxY,
      width: maxX - minX,
      height: maxY - minY
    };
  }

  private findRoots(): string[] {
    return Array.from(this.nodes.keys()).filter(nodeId => {
      const predecessors = this.graph.predecessors(nodeId) || [];
      return predecessors.length === 0;
    });
  }

  private topologicalSort(): string[] {
    const visited = new Set<string>();
    const sorted: string[] = [];
    
    const visit = (nodeId: string) => {
      if (visited.has(nodeId)) return;
      visited.add(nodeId);
      
      const successors = this.graph.successors(nodeId) || [];
      successors.forEach(visit);
      
      sorted.unshift(nodeId);
    };
    
    this.nodes.forEach((_, nodeId) => visit(nodeId));
    
    return sorted;
  }

  private getNodeColor(node: GraphNode): string {
    if (this.theme.nodeColors && this.theme.nodeColors[node.status]) {
      return this.theme.nodeColors[node.status];
    }
    
    switch (node.status) {
      case NodeStatus.COMPLETED: return '#4caf50';
      case NodeStatus.EXECUTING: return '#2196f3';
      case NodeStatus.FAILED: return '#f44336';
      case NodeStatus.BLOCKED: return '#ff9800';
      case NodeStatus.READY: return '#8bc34a';
      case NodeStatus.SKIPPED: return '#9e9e9e';
      default: return '#e0e0e0';
    }
  }

  private getEdgeColor(edge: GraphEdge): string {
    if (this.theme.edgeColors && this.theme.edgeColors[edge.type]) {
      return this.theme.edgeColors[edge.type];
    }
    
    switch (edge.type) {
      case 'dependency': return '#666666';
      case 'parallel': return '#2196f3';
      case 'conditional': return '#ff9800';
      case 'optional': return '#9e9e9e';
      default: return '#333333';
    }
  }

  private truncateLabel(label: string): string {
    if (label.length > 10) {
      return label.substring(0, 7) + '...';
    }
    return label;
  }

  private getSVGStyles(): string {
    return `
  <defs>
    <style>
      .node-label {
        font-family: ${this.theme.fontFamily || 'Arial, sans-serif'};
        font-size: ${this.theme.fontSize || 12}px;
        text-anchor: middle;
        dominant-baseline: middle;
        pointer-events: none;
      }
      .edge-label {
        font-family: ${this.theme.fontFamily || 'Arial, sans-serif'};
        font-size: ${(this.theme.fontSize || 12) - 2}px;
        text-anchor: middle;
        dominant-baseline: middle;
        fill: #666;
      }
    </style>
  </defs>
    `;
  }

  private getArrowMarker(): string {
    return `
  <defs>
    <marker id="arrowhead" markerWidth="10" markerHeight="10" 
            refX="10" refY="5" orient="auto">
      <polygon points="0 0, 10 5, 0 10" fill="#666"/>
    </marker>
  </defs>
    `;
  }

  private renderStatusIndicator(x: number, y: number, status: NodeStatus): string {
    const icons: Record<NodeStatus, string> = {
      [NodeStatus.PENDING]: '⏳',
      [NodeStatus.READY]: '✓',
      [NodeStatus.EXECUTING]: '⚡',
      [NodeStatus.COMPLETED]: '✅',
      [NodeStatus.FAILED]: '❌',
      [NodeStatus.SKIPPED]: '⏭️',
      [NodeStatus.BLOCKED]: '🚫'
    };
    
    return `  <text x="${x}" y="${y}" font-size="16">${icons[status] || ''}</text>\n`;
  }

  private getDefaultTheme(): VisualizationTheme {
    return {
      nodeColors: {
        [NodeStatus.PENDING]: '#e0e0e0',
        [NodeStatus.READY]: '#8bc34a',
        [NodeStatus.EXECUTING]: '#2196f3',
        [NodeStatus.COMPLETED]: '#4caf50',
        [NodeStatus.FAILED]: '#f44336',
        [NodeStatus.SKIPPED]: '#9e9e9e',
        [NodeStatus.BLOCKED]: '#ff9800'
      },
      edgeColors: {
        dependency: '#666666',
        parallel: '#2196f3',
        conditional: '#ff9800',
        optional: '#9e9e9e'
      },
      fontSize: 12,
      fontFamily: 'Arial, sans-serif',
      backgroundColor: '#ffffff'
    };
  }
}
