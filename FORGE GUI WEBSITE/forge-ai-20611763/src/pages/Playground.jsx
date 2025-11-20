import React, { useState, useEffect } from "react";
import { 
  Terminal, 
  Play, 
  Square, 
  RefreshCw, 
  Code,
  FileText,
  Zap,
  CheckCircle,
  AlertCircle
} from "lucide-react";

const CommandHistory = ({ commands, onSelectCommand }) => (
  <div className="neu-card p-4 mb-6">
    <h3 className="font-semibold gradient-text mb-3">Recent Commands</h3>
    <div className="space-y-2">
      {commands.slice(-5).map((cmd, index) => (
        <button
          key={index}
          className="neu-button w-full p-2 text-left text-sm font-mono"
          onClick={() => onSelectCommand(cmd)}
        >
          {cmd}
        </button>
      ))}
    </div>
  </div>
);

const OutputPanel = ({ output, isRunning }) => (
  <div className="neu-card p-4">
    <div className="flex items-center justify-between mb-4">
      <h3 className="font-semibold gradient-text">Output</h3>
      <div className="flex items-center gap-2">
        {isRunning && (
          <>
            <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
            <span className="text-xs text-gray-600">Running</span>
          </>
        )}
      </div>
    </div>
    <div className="neu-inset p-4 h-64 overflow-y-auto">
      <pre className="font-mono text-sm text-gray-700 whitespace-pre-wrap">
        {output || (isRunning ? "Processing..." : "No output yet")}
      </pre>
    </div>
  </div>
);

const QuickActions = ({ onAction }) => {
  const actions = [
    { label: 'Initialize T-Code', command: 'forge init tcode', icon: Code },
    { label: 'Generate Contract', command: 'forge contract create', icon: FileText },
    { label: 'Start Agents', command: 'forge agent orchestrate', icon: Zap },
    { label: 'Run Tests', command: 'forge test --all', icon: CheckCircle }
  ];

  return (
    <div className="neu-card p-4 mb-6">
      <h3 className="font-semibold gradient-text mb-3">Quick Actions</h3>
      <div className="grid grid-cols-2 gap-3">
        {actions.map((action, index) => (
          <button
            key={index}
            className="neu-button p-3 text-left glow-effect"
            onClick={() => onAction(action.command)}
          >
            <action.icon className="w-4 h-4 mb-2 text-indigo-600" />
            <div className="text-sm font-medium">{action.label}</div>
          </button>
        ))}
      </div>
    </div>
  );
};

export default function Playground() {
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');
  const [isRunning, setIsRunning] = useState(false);
  const [commandHistory, setCommandHistory] = useState([
    'forge init project-demo',
    'forge tcode retrieve auth/jwt',
    'forge contract create feature/login',
    'forge agent orchestrate'
  ]);

  const simulateCommand = async (command) => {
    setIsRunning(true);
    setOutput('');
    
    // Add to history
    if (command && !commandHistory.includes(command)) {
      setCommandHistory(prev => [...prev, command]);
    }

    // Simulate command execution
    const responses = {
      'forge init': `⚡ Initializing FORGE Framework...
✓ T-Code system initialized
✓ Content-addressable storage ready
✓ Spatial index (HNSW) created
✓ Agent framework activated
✓ Contract engine online

FORGE Framework v2.1.0 ready!
`,
      'forge tcode': `🔍 T-Code Retrieval System
Content Address: QmT4C0d3Xa9vFqA8mPLw2nN5jK7...
Retrieval Time: 1.8ms
Cache Hit: Yes
Size: 2.4KB

function authenticateUser(token) {
  const decoded = jwt.verify(token, process.env.JWT_SECRET);
  return User.findById(decoded.id);
}
`,
      'forge contract': `📝 Generating US-A Contract...
Natural Language Input: "Create user authentication feature"

Generated Contract:
- Login endpoint must return JWT token (binary: pass/fail)
- Password hashing with bcrypt required (binary: pass/fail)  
- Session expiry: 24 hours max (binary: pass/fail)
- Rate limiting: 5 attempts/minute (binary: pass/fail)

✓ Contract validation rules: 12 active
✓ CI gates configured
✓ Rollback conditions defined
`,
      'forge agent': `🤖 Agent Framework Orchestration
• Orchestrator Agent: Analyzing dependencies
• Developer Agent: Code generation in progress
• Test Agent: Creating mutation tests
• Audit Agent: Security validation
• Patent Agent: IP analysis

Execution Graph:
├── Parse requirements (100%)
├── Generate code structure (85%)
├── Implement features (67%)
├── Generate tests (45%)
└── Security audit (20%)

Estimated completion: 4m 32s
`,
      'forge test': `🧪 Running FORGE Test Suite
Test Agent Status: Active
Coverage Target: 95%

✓ Unit Tests: 142/142 passed
✓ Integration Tests: 38/38 passed  
✓ Contract Validation: 12/12 passed
✓ Security Tests: 28/28 passed
✓ Performance Tests: 9/9 passed

Total: 229/229 tests passed
Coverage: 97.2%
Execution Time: 3.4s
`
    };

    // Find matching response
    let response = 'Command not recognized. Type "help" for available commands.';
    for (const [key, value] of Object.entries(responses)) {
      if (command.toLowerCase().startsWith(key)) {
        response = value;
        break;
      }
    }

    // Simulate typing effect
    let currentOutput = '';
    for (let i = 0; i < response.length; i++) {
      currentOutput += response[i];
      setOutput(currentOutput);
      await new Promise(resolve => setTimeout(resolve, 20));
    }

    setIsRunning(false);
  };

  const handleExecute = () => {
    if (input.trim()) {
      simulateCommand(input);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && e.ctrlKey) {
      handleExecute();
    }
  };

  return (
    <div className="py-8 px-4">
      <div className="max-w-7xl mx-auto">
        
        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold gradient-text mb-4">
            FORGE Playground
          </h1>
          <p className="text-xl text-gray-600">
            Interactive console for testing FORGE Framework commands
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          
          {/* Sidebar */}
          <div className="space-y-6">
            <QuickActions onAction={setInput} />
            <CommandHistory 
              commands={commandHistory} 
              onSelectCommand={setInput} 
            />
          </div>

          {/* Main Terminal */}
          <div className="lg:col-span-3">
            <div className="neu-card p-6 mb-6">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Terminal className="w-5 h-5 text-indigo-600" />
                  <span className="font-semibold gradient-text">FORGE Console</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
                  <span className="text-xs text-gray-600">Connected</span>
                </div>
              </div>
              
              {/* Command Input */}
              <div className="neu-inset p-4 mb-4">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-green-600 font-mono text-sm">forge@playground:~$</span>
                  <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyPress={handleKeyPress}
                    placeholder="Enter FORGE command..."
                    className="flex-1 bg-transparent border-none outline-none font-mono text-sm text-gray-800"
                  />
                </div>
                <div className="text-xs text-gray-500">
                  Press Ctrl+Enter to execute | Try: forge init, forge tcode, forge contract, forge agent
                </div>
              </div>

              {/* Control Buttons */}
              <div className="flex gap-3 mb-6">
                <button
                  className="neu-button px-4 py-2 flex items-center gap-2 text-sm font-medium glow-effect"
                  onClick={handleExecute}
                  disabled={isRunning}
                >
                  <Play className="w-4 h-4" />
                  Execute
                </button>
                <button
                  className="neu-button px-4 py-2 flex items-center gap-2 text-sm font-medium"
                  onClick={() => setInput('')}
                >
                  <Square className="w-4 h-4" />
                  Clear
                </button>
                <button
                  className="neu-button px-4 py-2 flex items-center gap-2 text-sm font-medium"
                  onClick={() => {setOutput(''); setInput('');}}
                >
                  <RefreshCw className="w-4 h-4" />
                  Reset
                </button>
              </div>

              <OutputPanel output={output} isRunning={isRunning} />
            </div>

            {/* Help Panel */}
            <div className="neu-card p-6">
              <h3 className="font-semibold gradient-text mb-4">Available Commands</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div className="neu-inset p-3">
                  <code className="text-indigo-600">forge init [project]</code>
                  <div className="text-gray-600 mt-1">Initialize FORGE framework</div>
                </div>
                <div className="neu-inset p-3">
                  <code className="text-indigo-600">forge tcode retrieve [uri]</code>
                  <div className="text-gray-600 mt-1">Retrieve code chunks</div>
                </div>
                <div className="neu-inset p-3">
                  <code className="text-indigo-600">forge contract create [intent]</code>
                  <div className="text-gray-600 mt-1">Generate US-A contracts</div>
                </div>
                <div className="neu-inset p-3">
                  <code className="text-indigo-600">forge agent orchestrate</code>
                  <div className="text-gray-600 mt-1">Start agent framework</div>
                </div>
                <div className="neu-inset p-3">
                  <code className="text-indigo-600">forge test --all</code>
                  <div className="text-gray-600 mt-1">Run test suite</div>
                </div>
                <div className="neu-inset p-3">
                  <code className="text-indigo-600">forge status</code>
                  <div className="text-gray-600 mt-1">System health check</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}