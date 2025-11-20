import React, { useState } from "react";
import { 
  Code, 
  CheckCircle, 
  Brain, 
  Zap, 
  Database, 
  Network,
  Play,
  Activity,
  Clock,
  Target,
  Layers,
  GitBranch
} from "lucide-react";

const FeatureDemo = ({ title, description, children, isActive, onActivate }) => (
  <div 
    className={`neu-card p-6 cursor-pointer transition-all ${isActive ? 'glow-effect' : ''}`}
    onClick={onActivate}
  >
    <div className="mb-4">
      <h3 className="text-xl font-semibold gradient-text mb-2">{title}</h3>
      <p className="text-gray-600">{description}</p>
    </div>
    {isActive && (
      <div className="neu-inset p-4 mt-4">
        {children}
      </div>
    )}
  </div>
);

const TCodeDemo = () => (
  <div className="space-y-4">
    <div className="flex items-center justify-between text-sm">
      <span className="text-gray-600">Content Address:</span>
      <code className="neu-inset px-2 py-1 text-xs font-mono">QmT4C0d3...</code>
    </div>
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-gray-600">Retrieval Speed</span>
        <div className="flex items-center gap-2">
          <div className="neu-inset w-32 h-2">
            <div className="bg-gradient-to-r from-green-500 to-green-400 h-full w-4/5 rounded"></div>
          </div>
          <span className="text-sm font-medium text-green-600">2ms</span>
        </div>
      </div>
      <div className="flex items-center justify-between">
        <span className="text-gray-600">Cache Hit Rate</span>
        <div className="flex items-center gap-2">
          <div className="neu-inset w-32 h-2">
            <div className="bg-gradient-to-r from-blue-500 to-blue-400 h-full w-full rounded"></div>
          </div>
          <span className="text-sm font-medium text-blue-600">99.2%</span>
        </div>
      </div>
      <div className="flex items-center justify-between">
        <span className="text-gray-600">Index Size</span>
        <span className="text-sm font-medium">10M+ entries</span>
      </div>
    </div>
    <div className="neu-inset p-3 font-mono text-xs text-gray-700">
      <div className="text-green-600">✓ Spatial index (HNSW) initialized</div>
      <div className="text-green-600">✓ Content-addressable storage ready</div>
      <div className="text-blue-600">→ Retrieving code chunk: auth/jwt-middleware</div>
      <div className="text-gray-600">  Latency: 1.8ms | Size: 2.4KB</div>
    </div>
  </div>
);

const ContractDemo = () => (
  <div className="space-y-4">
    <div className="neu-inset p-4">
      <h4 className="font-semibold text-gray-800 mb-3">Generated Contract: User Authentication</h4>
      <div className="space-y-2 text-sm">
        <div className="flex items-center gap-2">
          <CheckCircle className="w-4 h-4 text-green-500" />
          <span>Login endpoint returns JWT token</span>
        </div>
        <div className="flex items-center gap-2">
          <CheckCircle className="w-4 h-4 text-green-500" />
          <span>Password must be hashed with bcrypt</span>
        </div>
        <div className="flex items-center gap-2">
          <CheckCircle className="w-4 h-4 text-green-500" />
          <span>Session expires after 24 hours</span>
        </div>
        <div className="flex items-center gap-2">
          <CheckCircle className="w-4 h-4 text-green-500" />
          <span>Failed login attempts rate limited</span>
        </div>
      </div>
    </div>
    <div className="flex justify-between items-center text-sm">
      <span className="text-gray-600">Validation Rules:</span>
      <span className="neu-inset px-3 py-1 font-medium text-green-600">12 active</span>
    </div>
    <div className="flex justify-between items-center text-sm">
      <span className="text-gray-600">CI Gates:</span>
      <span className="neu-inset px-3 py-1 font-medium text-blue-600">Configured</span>
    </div>
  </div>
);

const AgentDemo = () => {
  const [activeAgent, setActiveAgent] = useState('orchestrator');
  
  const agents = {
    orchestrator: { name: 'Orchestrator', status: 'Planning', color: 'blue' },
    developer: { name: 'Developer', status: 'Coding', color: 'green' },
    test: { name: 'Test Agent', status: 'Testing', color: 'yellow' },
    audit: { name: 'Audit Agent', status: 'Validating', color: 'purple' }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        {Object.entries(agents).map(([key, agent]) => (
          <button
            key={key}
            className={`neu-button p-3 text-left transition-all ${
              activeAgent === key ? 'glow-effect' : ''
            }`}
            onClick={() => setActiveAgent(key)}
          >
            <div className="flex items-center gap-2">
              <div className={`w-2 h-2 bg-${agent.color}-400 rounded-full animate-pulse`}></div>
              <span className="text-sm font-medium">{agent.name}</span>
            </div>
            <div className="text-xs text-gray-500 mt-1">{agent.status}</div>
          </button>
        ))}
      </div>
      <div className="neu-inset p-4">
        <h4 className="font-semibold mb-2">{agents[activeAgent].name} Activity</h4>
        <div className="space-y-1 text-sm text-gray-700">
          <div>→ Analyzing task dependencies</div>
          <div>→ Generating execution graph</div>
          <div>→ Optimizing parallel workflows</div>
          <div className="text-green-600">✓ Strategy deployed</div>
        </div>
      </div>
    </div>
  );
};

export default function Features() {
  const [activeFeature, setActiveFeature] = useState('tcode');

  const features = [
    {
      id: 'tcode',
      title: 'T-Code System',
      description: 'Lightning-fast content-addressable code retrieval with <8ms response times',
      icon: Code,
      demo: <TCodeDemo />
    },
    {
      id: 'contracts',
      title: 'US-A Contracts',
      description: 'Zero-ambiguity development contracts with deterministic validation',
      icon: CheckCircle,
      demo: <ContractDemo />
    },
    {
      id: 'agents',
      title: 'Agent Framework',
      description: 'Autonomous development orchestration with multi-agent collaboration',
      icon: Brain,
      demo: <AgentDemo />
    }
  ];

  const capabilities = [
    {
      icon: Database,
      title: 'Content-Addressable Storage',
      description: 'Immutable code storage with cryptographic hashing'
    },
    {
      icon: Network,
      title: 'Spatial Indexing',
      description: 'HNSW algorithm for ultra-fast semantic search'
    },
    {
      icon: Zap,
      title: 'Real-time Updates',
      description: 'WebSocket-powered live code synchronization'
    },
    {
      icon: Target,
      title: 'Deterministic Validation',
      description: 'Binary pass/fail contract verification'
    },
    {
      icon: Layers,
      title: 'Multi-Agent Orchestration',
      description: 'Parallel agent execution with dependency management'
    },
    {
      icon: GitBranch,
      title: 'CI/CD Integration',
      description: 'Automatic pipeline generation and deployment'
    }
  ];

  return (
    <div className="py-8 px-4">
      <div className="max-w-7xl mx-auto">
        
        {/* Header */}
        <div className="text-center mb-16">
          <h1 className="text-4xl font-bold gradient-text mb-4">
            FORGE Features
          </h1>
          <p className="text-xl text-gray-600 max-w-3xl mx-auto">
            Explore the revolutionary technologies that make FORGE the fastest, 
            most reliable AI development framework ever built.
          </p>
        </div>

        {/* Interactive Feature Demos */}
        <div className="mb-16">
          <h2 className="text-2xl font-bold gradient-text mb-8 text-center">
            Interactive Demos
          </h2>
          <div className="grid gap-6">
            {features.map((feature) => (
              <FeatureDemo
                key={feature.id}
                title={feature.title}
                description={feature.description}
                isActive={activeFeature === feature.id}
                onActivate={() => setActiveFeature(feature.id)}
              >
                {feature.demo}
              </FeatureDemo>
            ))}
          </div>
        </div>

        {/* Technical Capabilities Grid */}
        <div className="mb-16">
          <h2 className="text-2xl font-bold gradient-text mb-8 text-center">
            Technical Capabilities
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {capabilities.map((capability, index) => (
              <div 
                key={index} 
                className="neu-card p-6 glow-effect floating-element"
                style={{animationDelay: `${index * 0.2}s`}}
              >
                <div className="neu-card p-3 w-fit mb-4 bg-gradient-to-br from-indigo-500 to-purple-600">
                  <capability.icon className="w-6 h-6 text-white" />
                </div>
                <h3 className="text-lg font-semibold text-gray-800 mb-2">
                  {capability.title}
                </h3>
                <p className="text-gray-600 text-sm">
                  {capability.description}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Performance Metrics */}
        <div className="neu-card p-8 glow-effect">
          <h2 className="text-2xl font-bold gradient-text mb-6 text-center">
            Performance Benchmarks
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <div className="text-center">
              <div className="neu-inset p-4 mb-2">
                <Clock className="w-8 h-8 text-indigo-600 mx-auto mb-2" />
                <div className="text-2xl font-bold text-gray-800">2ms</div>
              </div>
              <div className="text-sm text-gray-600">Average Retrieval</div>
            </div>
            <div className="text-center">
              <div className="neu-inset p-4 mb-2">
                <Activity className="w-8 h-8 text-green-600 mx-auto mb-2" />
                <div className="text-2xl font-bold text-gray-800">99.9%</div>
              </div>
              <div className="text-sm text-gray-600">Uptime</div>
            </div>
            <div className="text-center">
              <div className="neu-inset p-4 mb-2">
                <Target className="w-8 h-8 text-purple-600 mx-auto mb-2" />
                <div className="text-2xl font-bold text-gray-800">100%</div>
              </div>
              <div className="text-sm text-gray-600">Contract Accuracy</div>
            </div>
            <div className="text-center">
              <div className="neu-inset p-4 mb-2">
                <Zap className="w-8 h-8 text-yellow-600 mx-auto mb-2" />
                <div className="text-2xl font-bold text-gray-800">10k</div>
              </div>
              <div className="text-sm text-gray-600">Ops/Second</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}