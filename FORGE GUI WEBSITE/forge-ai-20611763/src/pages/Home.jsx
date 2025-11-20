
import React, { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { 
  Zap, 
  Code, 
  Brain, 
  Activity, 
  ChevronRight, 
  Play,
  Terminal,
  Sparkles,
  Clock,
  CheckCircle
} from "lucide-react";

const TerminalDemo = () => {
  const [currentLine, setCurrentLine] = useState(0);
  const [currentChar, setCurrentChar] = useState(0);
  const [displayText, setDisplayText] = useState([]);

  const commands = useMemo(() => [
    { text: '$ forge init project-quantum', delay: 100 },
    { text: '⚡ Initializing T-Code system...', delay: 500 },
    { text: '✓ Content-addressable storage: READY', delay: 300 },
    { text: '✓ Spatial index (HNSW): INITIALIZED', delay: 300 },
    { text: '✓ Retrieval latency: 2ms (target: <8ms)', delay: 400 },
    { text: '', delay: 200 },
    { text: '$ forge contract create feature/auth', delay: 100 },
    { text: '📝 Generating US-A contract...', delay: 500 },
    { text: '✓ Scope boundaries: DEFINED', delay: 300 },
    { text: '✓ Acceptance criteria: 12 rules', delay: 300 },
    { text: '✓ CI gates: CONFIGURED', delay: 300 },
    { text: '', delay: 200 },
    { text: '$ forge agent orchestrate', delay: 100 },
    { text: '🤖 Activating agent framework...', delay: 500 },
    { text: '• Orchestrator: Planning execution graph', delay: 400 },
    { text: '• Developer: Generating code incrementally', delay: 400 },
    { text: '• Test Agent: Creating mutation tests', delay: 400 },
    { text: '✓ All systems operational', delay: 500 }
  ], []); // Empty dependency array ensures this array is created only once

  useEffect(() => {
    if (currentLine >= commands.length) return;

    const command = commands[currentLine];
    
    if (currentChar <= command.text.length) {
      const timer = setTimeout(() => {
        const newDisplay = [...displayText];
        if (!newDisplay[currentLine]) newDisplay[currentLine] = '';
        newDisplay[currentLine] = command.text.substring(0, currentChar);
        setDisplayText(newDisplay);
        setCurrentChar(currentChar + 1);
      }, 50);
      return () => clearTimeout(timer);
    } else {
      const timer = setTimeout(() => {
        setCurrentLine(currentLine + 1);
        setCurrentChar(0);
      }, command.delay);
      return () => clearTimeout(timer);
    }
  }, [currentLine, currentChar, displayText, commands]); // Added 'commands' to dependencies

  return (
    <div className="neu-inset p-6 font-mono text-sm">
      <div className="flex items-center gap-2 mb-4">
        <div className="flex gap-1">
          <div className="w-3 h-3 bg-red-400 rounded-full"></div>
          <div className="w-3 h-3 bg-yellow-400 rounded-full"></div>
          <div className="w-3 h-3 bg-green-400 rounded-full"></div>
        </div>
        <span className="text-gray-500 text-xs">FORGE Console</span>
      </div>
      <div className="text-gray-700 leading-relaxed min-h-64">
        {displayText.map((line, index) => (
          <div key={index} className="mb-1">
            {line}
            {index === currentLine && currentChar <= commands[currentLine]?.text.length && (
              <span className="animate-pulse bg-indigo-500 w-2 h-4 inline-block ml-1"></span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

const MetricCard = ({ title, value, unit, icon: Icon, trend }) => (
  <div className="neu-card p-4 glow-effect floating-element">
    <div className="flex items-center justify-between mb-2">
      <Icon className="w-5 h-5 text-indigo-600" />
      <span className="text-xs text-green-600 font-medium">{trend}</span>
    </div>
    <div className="text-2xl font-bold text-gray-800 mb-1">
      {value}<span className="text-sm font-normal text-gray-500">{unit}</span>
    </div>
    <div className="text-xs text-gray-500">{title}</div>
  </div>
);

const FeatureCard = ({ title, description, icon: Icon, color }) => (
  <div className="neu-card p-6 glow-effect group cursor-pointer">
    <div className={`neu-card p-3 w-fit mb-4 group-hover:shadow-lg transition-all ${color}`}>
      <Icon className="w-6 h-6 text-white" />
    </div>
    <h3 className="text-lg font-semibold text-gray-800 mb-2">{title}</h3>
    <p className="text-gray-600 text-sm">{description}</p>
  </div>
);

export default function Home() {
  return (
    <div className="py-8 px-4">
      <div className="max-w-7xl mx-auto">
        
        {/* Hero Section */}
        <div className="text-center mb-16">
          <div className="neu-card px-4 py-2 w-fit mx-auto mb-6">
            <div className="flex items-center gap-2 text-sm">
              <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
              <span className="text-gray-600">AI-Powered Development OS</span>
            </div>
          </div>
          
          <h1 className="text-4xl md:text-6xl font-bold mb-6">
            <span className="gradient-text">FORGE Framework</span>
            <br />
            <span className="text-2xl md:text-3xl text-gray-600 font-normal">
              Lightning-Fast Zero-Mistake AI Development
            </span>
          </h1>
          
          <p className="text-lg text-gray-600 mb-8 max-w-3xl mx-auto">
            Revolutionary content-addressable code system with &lt;8ms retrieval,
            deterministic validation contracts, and autonomous agent orchestration
          </p>
          
          <div className="flex flex-col sm:flex-row gap-4 justify-center mb-12">
            <Link to={createPageUrl("Playground")}>
              <button className="neu-button px-8 py-4 flex items-center gap-3 text-lg font-medium text-gray-800 glow-effect">
                <Zap className="w-5 h-5" />
                Start Building
                <span className="text-sm text-gray-500">~2ms</span>
              </button>
            </Link>
            <Link to={createPageUrl("Features")}>
              <button className="neu-button px-8 py-4 flex items-center gap-3 text-lg font-medium text-gray-600">
                <Sparkles className="w-5 h-5" />
                View Features
                <ChevronRight className="w-4 h-4" />
              </button>
            </Link>
          </div>
        </div>

        {/* Live Demo Terminal */}
        <div className="mb-16">
          <div className="text-center mb-8">
            <h2 className="text-2xl font-bold gradient-text mb-2">Live Demo</h2>
            <p className="text-gray-600">Watch FORGE Framework in action</p>
          </div>
          <div className="max-w-4xl mx-auto">
            <div className="neu-card p-2">
              <TerminalDemo />
            </div>
          </div>
        </div>

        {/* Real-time Metrics */}
        <div className="mb-16">
          <div className="text-center mb-8">
            <h2 className="text-2xl font-bold gradient-text mb-2">Live Performance Metrics</h2>
            <p className="text-gray-600">Real-time system performance</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-4xl mx-auto">
            <MetricCard 
              title="Retrieval Speed" 
              value="2" 
              unit="ms" 
              icon={Clock} 
              trend="+95%" 
            />
            <MetricCard 
              title="Contract Validation" 
              value="100" 
              unit="%" 
              icon={CheckCircle} 
              trend="Perfect" 
            />
            <MetricCard 
              title="Agent Efficiency" 
              value="95" 
              unit="%" 
              icon={Brain} 
              trend="+12%" 
            />
          </div>
        </div>

        {/* Feature Highlights */}
        <div className="mb-16">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold gradient-text mb-4">Core Features</h2>
            <p className="text-gray-600 max-w-2xl mx-auto">
              Discover the revolutionary technologies that power the FORGE Framework
            </p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <FeatureCard
              title="T-Code System"
              description="Content-addressable code retrieval with lightning-fast &lt;8ms response times and spatial indexing."
              icon={Code}
              color="bg-gradient-to-br from-blue-500 to-blue-600"
            />
            <FeatureCard
              title="US-A Contracts"
              description="Zero-ambiguity development contracts with deterministic validation and automatic CI gates."
              icon={CheckCircle}
              color="bg-gradient-to-br from-green-500 to-green-600"
            />
            <FeatureCard
              title="Agent Framework"
              description="Autonomous development orchestration with multi-agent collaboration and B-Mad integration."
              icon={Brain}
              color="bg-gradient-to-br from-purple-500 to-purple-600"
            />
          </div>
        </div>

        {/* CTA Section */}
        <div className="text-center">
          <div className="neu-card p-12 glow-effect">
            <h2 className="text-3xl font-bold gradient-text mb-4">
              Ready to Transform Your Development?
            </h2>
            <p className="text-gray-600 mb-8 max-w-2xl mx-auto">
              Join thousands of developers who are building faster, smarter, and more reliably with FORGE Framework.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link to={createPageUrl("Dashboard")}>
                <button className="neu-button px-8 py-4 flex items-center gap-3 text-lg font-medium text-gray-800 glow-effect">
                  <Activity className="w-5 h-5" />
                  View Dashboard
                </button>
              </Link>
              <Link to={createPageUrl("Playground")}>
                <button className="neu-button px-8 py-4 flex items-center gap-3 text-lg font-medium text-gray-600">
                  <Play className="w-5 h-5" />
                  Try Playground
                </button>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
