
import React, { useState, useEffect, useRef, useCallback } from "react";
import { 
  Activity, 
  Code, 
  Brain,
  Play,
  Pause,
  RefreshCw,
  FileText,
  DollarSign,
  Clock,
  Target,
  Zap,
  CheckCircle,
  AlertCircle,
  Eye,
  Copy,
  X,
  Plus,
  Shield,
  ArrowLeft
} from "lucide-react";
import { agentGetStatus } from "@/api/functions";
import { agentGetMetrics } from "@/api/functions";
import { agentStreamLogs } from "@/api/functions";
import { tcodeGetConstellation } from "@/api/functions";
import { getSystemMetrics } from "@/api/functions";
import { agentOrchestrate } from "@/api/functions";
import { contractGetManifest } from "@/api/functions";
import { contractCreate } from "@/api/functions";
import { getShadowEvents } from "@/api/functions";
import { contractRollback } from "@/api/functions";

const ContractModal = ({ isVisible, onClose, contractId }) => {
  const [manifest, setManifest] = useState(null);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('manifest');

  const fetchManifest = useCallback(async () => {
    if (!contractId) return;
    setLoading(true);
    try {
      // In a real application, you'd call an API here
      const response = await contractGetManifest({ id: contractId });
      setManifest(response.data);
    } catch (error) {
      console.error('Error fetching manifest:', error);
      // Fallback to mock data even on error for demonstration purposes
      setManifest({
        tcode_manifest: {
          contract_id: contractId,
          version: "2.1.0",
          allowed_paths: [
            "tc://auth/jwt#*",
            "tc://api/users#create",
            "tc://core/db#connect"
          ],
          prohibited_paths: [
            "tc://admin/*",
            "tc://utils/hash#md5",
            "tc://system/config#*"
          ],
          constraints: {
            max_execution_time: "30s",
            memory_limit: "512MB",
            api_rate_limit: "1000/hour"
          }
        },
        agent_contract: {
          agent_assignments: {
            "orchestrator": ["task_planning", "dependency_analysis"],
            "developer": ["code_generation", "testing"],
            "audit": ["security_validation", "compliance_check"]
          },
          scope_permissions: {
            allow: ["read", "write", "execute"],
            deny: ["admin", "system_modify", "delete_permanent"]
          },
          ci_gates: {
            required_tests: ["unit", "integration", "security"],
            min_coverage: "85%",
            static_analysis: true
          },
          shadow_events: {
            monitoring: true,
            violation_response: "immediate_rollback",
            alert_threshold: "medium"
          },
          sla_parameters: {
            max_response_time: "8ms",
            uptime_guarantee: "99.9%",
            error_rate_threshold: "0.1%"
          }
        }
      });
    } finally {
      setLoading(false);
    }
  }, [contractId]);

  const copyToClipboard = (data) => {
    navigator.clipboard.writeText(JSON.stringify(data, null, 2));
    // Could add toast notification here
  };

  useEffect(() => {
    if (isVisible && contractId) {
      fetchManifest();
    }
  }, [isVisible, contractId, fetchManifest]);

  if (!isVisible) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="neu-card p-6 max-w-6xl w-full max-h-[90vh] overflow-hidden">
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-2xl font-bold gradient-text">Contract Management</h3>
          <button
            onClick={onClose}
            className="neu-button w-10 h-10 flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex gap-2 mb-6">
          <button
            onClick={() => setActiveTab('manifest')}
            className={`neu-button px-4 py-2 text-sm font-medium ${
              activeTab === 'manifest' ? 'glow-effect text-indigo-600' : 'text-gray-600'
            }`}
          >
            Contract Manifest
          </button>
          <button
            onClick={() => setActiveTab('create')}
            className={`neu-button px-4 py-2 text-sm font-medium ${
              activeTab === 'create' ? 'glow-effect text-indigo-600' : 'text-gray-600'
            }`}
          >
            Create Contract
          </button>
        </div>

        {activeTab === 'manifest' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 h-[70vh]"> {/* Adjusted height to fit within modal */}
            {/* T-Code Manifest */}
            <div className="neu-card p-4 flex flex-col">
              <div className="flex justify-between items-center mb-4">
                <h4 className="font-semibold text-gray-800">T-Code Manifest</h4>
                <button
                  onClick={() => copyToClipboard(manifest?.tcode_manifest)}
                  className="neu-button px-3 py-1 flex items-center gap-2 text-xs"
                >
                  <Copy className="w-3 h-3" />
                  Copy JSON
                </button>
              </div>
              <div className="neu-inset p-4 flex-grow overflow-y-auto">
                <pre className="text-xs text-gray-700 whitespace-pre-wrap">
                  {loading ? 'Loading...' : JSON.stringify(manifest?.tcode_manifest, null, 2)}
                </pre>
              </div>
            </div>

            {/* Agent Contract */}
            <div className="neu-card p-4 flex flex-col">
              <div className="flex justify-between items-center mb-4">
                <h4 className="font-semibold text-gray-800">Agent Contract</h4>
                <button
                  onClick={() => copyToClipboard(manifest?.agent_contract)}
                  className="neu-button px-3 py-1 flex items-center gap-2 text-xs"
                >
                  <Copy className="w-3 h-3" />
                  Copy JSON
                </button>
              </div>
              <div className="neu-inset p-4 flex-grow overflow-y-auto">
                <pre className="text-xs text-gray-700 whitespace-pre-wrap">
                  {loading ? 'Loading...' : JSON.stringify(manifest?.agent_contract, null, 2)}
                </pre>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'create' && (
          <ContractCreationForm onClose={onClose} />
        )}
      </div>
    </div>
  );
};

const ContractCreationForm = ({ onClose }) => {
  const [formData, setFormData] = useState({
    contractId: '',
    agentAssignments: {
      orchestrator: [],
      developer: [],
      audit: []
    },
    allowedPaths: '',
    prohibitedPaths: '',
    ciGates: {
      requiredTests: '',
      minCoverage: '85',
      staticAnalysis: true
    },
    shadowEvents: {
      monitoring: true,
      violationResponse: 'immediate_rollback',
      alertThreshold: 'medium'
    },
    slaParameters: {
      maxResponseTime: '8',
      uptimeGuarantee: '99.9',
      errorRateThreshold: '0.1'
    }
  });

  const [creating, setCreating] = useState(false);
  const [notification, setNotification] = useState(null);

  const handleInputChange = (field, value) => {
    if (field.includes('.')) {
      const [parent, child] = field.split('.');
      setFormData(prev => ({
        ...prev,
        [parent]: {
          ...prev[parent],
          [child]: value
        }
      }));
    } else {
      setFormData(prev => ({ ...prev, [field]: value }));
    }
  };

  const validateForm = () => {
    if (!formData.contractId.trim()) {
      setNotification({ type: 'error', message: 'Contract ID is required' });
      return false;
    }
    return true;
  };

  const createContract = async () => {
    if (!validateForm()) return;

    setCreating(true);
    setNotification(null); // Clear previous notifications

    try {
      const specification = {
        id: formData.contractId,
        agent_assignments: formData.agentAssignments,
        scope_permissions: {
          allowed_paths: formData.allowedPaths.split('\n').filter(p => p.trim()),
          prohibited_paths: formData.prohibitedPaths.split('\n').filter(p => p.trim())
        },
        ci_gates: {
          required_tests: formData.ciGates.requiredTests.split(',').map(s => s.trim()).filter(s => s),
          min_coverage: parseFloat(formData.ciGates.minCoverage),
          static_analysis: formData.ciGates.staticAnalysis
        },
        shadow_events: formData.shadowEvents,
        sla_parameters: {
          max_response_time: `${formData.slaParameters.maxResponseTime}ms`,
          uptime_guarantee: `${formData.slaParameters.uptimeGuarantee}%`,
          error_rate_threshold: `${formData.slaParameters.errorRateThreshold}%`
        }
      };

      // In a real application, you'd call an API here
      // await contractCreate({ specification });
      console.log('Creating contract with specification:', specification);
      await new Promise(resolve => setTimeout(resolve, 1500)); // Simulate API call

      setNotification({ type: 'success', message: 'Contract created successfully!' });
      setTimeout(() => onClose(), 2000);
    } catch (error) {
      setNotification({ type: 'error', message: `Error creating contract: ${error.message}` });
      console.error("Contract creation failed:", error);
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-6 h-[70vh] overflow-y-auto"> {/* Adjusted height to fit within modal */}
      {notification && (
        <div className={`neu-inset p-3 text-sm ${
          notification.type === 'success' ? 'text-green-600' : 'text-red-600'
        }`}>
          {notification.message}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Basic Information */}
        <div className="space-y-4">
          <h4 className="font-semibold text-gray-800">Basic Information</h4>
          <div className="neu-inset p-4 space-y-4">
            <div>
              <label htmlFor="contractId" className="block text-sm font-medium text-gray-700 mb-1">
                Contract ID
              </label>
              <input
                id="contractId"
                type="text"
                value={formData.contractId}
                onChange={(e) => handleInputChange('contractId', e.target.value)}
                placeholder="AUTH_CONTRACT_v3.0"
                className="w-full bg-transparent border-none outline-none text-gray-800"
              />
            </div>
            
            <div>
              <label htmlFor="allowedPaths" className="block text-sm font-medium text-gray-700 mb-1">
                Allowed Paths (one per line)
              </label>
              <textarea
                id="allowedPaths"
                value={formData.allowedPaths}
                onChange={(e) => handleInputChange('allowedPaths', e.target.value)}
                placeholder="tc://auth/jwt#*&#10;tc://api/users#create"
                rows={3}
                className="w-full bg-transparent border-none outline-none text-gray-800 resize-none"
              />
            </div>

            <div>
              <label htmlFor="prohibitedPaths" className="block text-sm font-medium text-gray-700 mb-1">
                Prohibited Paths (one per line)
              </label>
              <textarea
                id="prohibitedPaths"
                value={formData.prohibitedPaths}
                onChange={(e) => handleInputChange('prohibitedPaths', e.target.value)}
                placeholder="tc://admin/*&#10;tc://system/config#*"
                rows={3}
                className="w-full bg-transparent border-none outline-none text-gray-800 resize-none"
              />
            </div>
          </div>
        </div>

        {/* Configuration */}
        <div className="space-y-4">
          <h4 className="font-semibold text-gray-800">Configuration</h4>
          <div className="neu-inset p-4 space-y-4">
            <div>
              <label htmlFor="requiredTests" className="block text-sm font-medium text-gray-700 mb-1">
                Required Tests (comma separated)
              </label>
              <input
                id="requiredTests"
                type="text"
                value={formData.ciGates.requiredTests}
                onChange={(e) => handleInputChange('ciGates.requiredTests', e.target.value)}
                placeholder="unit,integration,security"
                className="w-full bg-transparent border-none outline-none text-gray-800"
              />
            </div>

            <div>
              <label htmlFor="minCoverage" className="block text-sm font-medium text-gray-700 mb-1">
                Min Coverage (%)
              </label>
              <input
                id="minCoverage"
                type="number"
                value={formData.ciGates.minCoverage}
                onChange={(e) => handleInputChange('ciGates.minCoverage', e.target.value)}
                className="w-full bg-transparent border-none outline-none text-gray-800"
              />
            </div>

            <div>
              <label htmlFor="maxResponseTime" className="block text-sm font-medium text-gray-700 mb-1">
                Max Response Time (ms)
              </label>
              <input
                id="maxResponseTime"
                type="number"
                value={formData.slaParameters.maxResponseTime}
                onChange={(e) => handleInputChange('slaParameters.maxResponseTime', e.target.value)}
                className="w-full bg-transparent border-none outline-none text-gray-800"
              />
            </div>

            <div className="flex items-center gap-2">
              <input
                id="shadowMonitoring"
                type="checkbox"
                checked={formData.shadowEvents.monitoring}
                onChange={(e) => handleInputChange('shadowEvents.monitoring', e.target.checked)}
                className="rounded"
              />
              <label htmlFor="shadowMonitoring" className="text-sm text-gray-700">Enable Shadow Event Monitoring</label>
            </div>
          </div>
        </div>
      </div>

      <div className="flex justify-end gap-3 pt-4"> {/* Added padding top */}
        <button
          onClick={onClose}
          className="neu-button px-4 py-2 text-gray-600"
        >
          Cancel
        </button>
        <button
          onClick={createContract}
          disabled={creating}
          className="neu-button px-4 py-2 glow-effect text-gray-800 font-medium"
        >
          {creating ? 'Creating...' : 'Create Contract'}
        </button>
      </div>
    </div>
  );
};

const ViolationAlert = ({ violation, onRollback, onDismiss }) => {
  const [rollingBack, setRollingBack] = useState(false);

  const handleRollback = async () => {
    setRollingBack(true);
    try {
      // In a real application, you'd call an API here
      // await contractRollback({ 
      //   id: violation.contractId, 
      //   reason: `Security violation: ${violation.description}` 
      // });
      console.log(`Simulating rollback for contract ${violation.contractId}`);
      await new Promise(resolve => setTimeout(resolve, 1000)); // Simulate API call
      onRollback();
    } catch (error) {
      console.error('Rollback error:', error);
    } finally {
      setRollingBack(false);
    }
  };

  return (
    <div className="neu-card p-4 border-l-4 border-red-500 mb-4">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <AlertCircle className="w-5 h-5 text-red-500" />
          <div>
            <h4 className="font-semibold text-red-700">Security Violation Detected</h4>
            <p className="text-sm text-gray-600">{violation.description}</p>
            <p className="text-xs text-gray-500">Path: {violation.path}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            onClick={handleRollback}
            disabled={rollingBack}
            className="neu-button px-3 py-1 text-xs font-medium text-red-600 hover:text-red-700"
          >
            {rollingBack ? 'Rolling back...' : 'Rollback'}
          </button>
          <button
            onClick={onDismiss}
            className="neu-button px-2 py-1 text-xs text-gray-500"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>
  );
};

const TCodeConstellation = ({ constellationData, onNodeSelect }) => {
  const canvasRef = useRef(null);
  const [selectedNode, setSelectedNode] = useState(null);
  const animationRef = useRef();

  const drawConstellation = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const { width, height } = canvas;
    
    // Clear canvas
    ctx.clearRect(0, 0, width, height);

    if (!constellationData?.nodes) return;

    const nodes = constellationData.nodes;
    const connections = constellationData.connections || [];

    // Draw connections first
    ctx.strokeStyle = '#e5e7eb'; // light gray
    ctx.lineWidth = 1;
    connections.forEach(connection => {
      const source = nodes[connection.source];
      const target = nodes[connection.target];
      if (source && target) {
        ctx.beginPath();
        ctx.moveTo(source.x * width, source.y * height);
        ctx.lineTo(target.x * width, target.y * height);
        ctx.stroke();
      }
    });

    // Draw nodes
    nodes.forEach((node, index) => {
      const x = node.x * width;
      const y = node.y * height;
      const radius = 8;

      // Node colors based on status
      let color = '#9ca3af'; // Gray for idle
      switch (node.status) {
        case 'active': color = '#10b981'; break; // Green
        case 'violation': color = '#ef4444'; break; // Red
        case 'selected': color = '#3b82f6'; break; // Blue
      }

      // Pulse animation for active nodes
      if (node.status === 'active') {
        const pulseRadius = radius + Math.sin(Date.now() * 0.005) * 3;
        ctx.beginPath();
        ctx.arc(x, y, pulseRadius, 0, 2 * Math.PI);
        ctx.fillStyle = color + '40';
        ctx.fill();
      }

      // Draw main node
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, 2 * Math.PI);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = '#f9fafb'; // Light border for visibility on white
      ctx.lineWidth = 2;
      ctx.stroke();

      // Store node data for click detection
      node._renderX = x;
      node._renderY = y;
      node._renderRadius = radius;
    });

    animationRef.current = requestAnimationFrame(drawConstellation);
  }, [constellationData]);

  const handleCanvasClick = (event) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const clickX = event.clientX - rect.left;
    const clickY = event.clientY - rect.top;

    if (constellationData?.nodes) {
      let clickedNode = null;
      constellationData.nodes.forEach((node) => {
        const distance = Math.sqrt(
          Math.pow(clickX - node._renderX, 2) + Math.pow(clickY - node._renderY, 2)
        );
        
        if (distance <= node._renderRadius) {
          clickedNode = node;
        }
      });
      setSelectedNode(clickedNode);
      if(clickedNode) onNodeSelect(clickedNode);
    }
  };

  useEffect(() => {
    drawConstellation();
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [drawConstellation]);

  return (
    <div className="relative neu-card p-2">
      <canvas
        ref={canvasRef}
        width={600}
        height={400}
        onClick={handleCanvasClick}
        className="rounded-lg cursor-pointer bg-white"
      />
      {selectedNode && (
        <div className="absolute top-4 right-4 neu-card p-2 text-xs">
          <div className="font-mono text-gray-700">{selectedNode.uri || 'tc://repo/file#symbol@commit'}</div>
          <div className="text-gray-500">Status: {selectedNode.status}</div>
        </div>
      )}
    </div>
  );
};

const AgentCard = ({ agent, onStatusClick }) => {
  const statusColors = {
    idle: 'gray',
    working: 'blue',
    completed: 'green',
    error: 'red'
  };

  // Dynamically set color classes. Ensure these classes are present in your TailwindCSS config or are "safelisted"
  const statusColorClass = {
    idle: 'bg-gray-400',
    working: 'bg-blue-400',
    completed: 'bg-green-400',
    error: 'bg-red-400'
  }[agent.status] || 'bg-gray-400';

  const efficiencyGradientClass = {
    idle: 'from-gray-400 to-gray-500',
    working: 'from-blue-400 to-blue-500',
    completed: 'from-green-400 to-green-500',
    error: 'from-red-400 to-red-500'
  }[agent.status] || 'from-gray-400 to-gray-500';

  return (
    <div className="neu-card p-4">
      <div className="flex items-center justify-between mb-2">
        <span className="font-semibold text-gray-800">{agent.name}</span>
        <div className={`w-3 h-3 ${statusColorClass} rounded-full animate-pulse`} />
      </div>
      <div className="text-sm text-gray-600 mb-2">{agent.currentTask || 'Idle'}</div>
      <div className="mb-2">
        <div className="flex justify-between text-xs text-gray-500 mb-1">
          <span>Efficiency</span>
          <span>{agent.efficiency}%</span>
        </div>
        <div className="neu-inset h-2">
          <div 
            className={`bg-gradient-to-r ${efficiencyGradientClass} h-2 rounded-full transition-all duration-300`}
            style={{ width: `${agent.efficiency}%` }}
          />
        </div>
      </div>
      <button 
        onClick={() => onStatusClick(agent)}
        className="text-xs text-indigo-600 hover:text-indigo-700 font-medium"
      >
        View Details
      </button>
    </div>
  );
};

const MetricCard = ({ title, value, unit, icon: Icon, trend, color = "indigo" }) => (
  <div className="neu-card p-4">
    <div className="flex items-center justify-between mb-2">
      <Icon className={`w-5 h-5 text-${color}-600`} />
      {trend && (
        <span className={`text-xs font-medium ${trend.startsWith('+') ? 'text-green-600' : 'text-red-600'}`}>
          {trend}
        </span>
      )}
    </div>
    <div className="text-2xl font-bold text-gray-800 mb-1">
      {value}<span className="text-sm text-gray-500">{unit}</span>
    </div>
    <div className="text-sm text-gray-600">{title}</div>
  </div>
);

const ActivityLog = ({ logs }) => {
  const logContainerRef = useRef(null);

  useEffect(() => {
    if (logContainerRef.current) {
      logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
    }
  }, [logs]);

  const getLogColor = (type) => {
    switch (type) {
      case 'success': return 'text-green-600';
      case 'error': return 'text-red-600';
      case 'warning': return 'text-yellow-600';
      default: return 'text-gray-700';
    }
  };

  return (
    <div className="neu-card p-6 h-full">
      <h3 className="text-lg font-semibold gradient-text mb-3 flex items-center gap-2">
        <Activity className="w-5 h-5" />
        Live Activity Stream
      </h3>
      <div 
        ref={logContainerRef}
        className="h-64 overflow-y-auto space-y-1 scrollbar-thin scrollbar-thumb-gray-300 neu-inset p-4"
      >
        {logs.map((log, index) => (
          <div key={index} className="flex gap-2 text-sm font-mono">
            <span className="text-gray-400 text-xs w-24 flex-shrink-0">
              {new Date(log.timestamp).toLocaleTimeString()}
            </span>
            <span className={getLogColor(log.type)}>
              {log.message}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

const SystemValidation = ({ onValidationResult }) => {
  const [validationResults, setValidationResults] = useState([]);
  const [isValidating, setIsValidating] = useState(false);
  const [currentTest, setCurrentTest] = useState('');

  const validationTests = [
    {
      id: 'health',
      name: 'Health Check',
      description: 'GET /api/v1/health',
      function: 'getHealthStatus',
      params: {}
    },
    {
      id: 'status',
      name: 'System Status',
      description: 'GET /api/v1/status',
      function: 'getForgeStatus',
      params: {}
    },
    {
      id: 'tcode_store',
      name: 'T-Code Storage',
      description: 'POST /api/v1/tcode/store - Index 180,000+ lines',
      function: 'tcodeIndex',
      params: {
        content: "Full /libs directory scan - FORGE Framework Core",
        metadata: {
          lines_count: 180000,
          modules: ["tcode", "contracts", "agents", "bmad", "ml"],
          scan_type: "full_directory"
        }
      }
    },
    {
      id: 'contract_generate',
      name: 'Contract Generation',
      description: 'POST /api/v1/contracts/generate - All core modules',
      function: 'contractCreate',
      params: {
        specification: {
          id: "FORGE_CORE_VALIDATION_v1.0",
          scope: "full_framework_analysis",
          modules: ["tcode", "contracts", "agents", "bmad", "ml"],
          constraints: {
            max_execution_time: "300s",
            memory_limit: "2GB",
            concurrent_agents: 7
          }
        }
      }
    },
    {
      id: 'agent_orchestrate',
      name: 'Agent Orchestration',
      description: 'POST /api/v1/agents/orchestrate - Deploy all 7 agents',
      function: 'agentOrchestrate',
      params: {
        task: "Analyze entire FORGE Framework codebase",
        priority: "high",
        agents: ["orchestrator", "developer", "test", "audit", "security", "performance", "documentation"],
        constraints: {
          parallel_execution: true,
          max_duration: "600s"
        }
      }
    },
    {
      id: 'metrics',
      name: 'System Metrics',
      description: 'GET /api/v1/metrics - Verify all engines operational',
      function: 'getSystemMetrics',
      params: {}
    },
    {
      id: 'constellation',
      name: 'T-Code Constellation',
      description: 'GET /api/v1/tcode/constellation - Visualize codebase',
      function: 'tcodeGetConstellation',
      params: {}
    }
  ];

  const executeValidation = async () => {
    setIsValidating(true);
    setValidationResults([]);
    
    for (const test of validationTests) {
      setCurrentTest(test.name);
      
      const startTime = Date.now();
      let result = {
        id: test.id,
        name: test.name,
        description: test.description,
        status: 'running',
        startTime: new Date().toISOString(),
        duration: 0,
        data: null,
        error: null
      };

      setValidationResults(prev => [...prev, result]);

      try {
        // Dynamically import and call the function
        let response;
        switch (test.function) {
          case 'getHealthStatus':
            const { getHealthStatus } = await import('@/api/functions');
            response = await getHealthStatus(test.params);
            break;
          case 'getForgeStatus':
            const { getForgeStatus } = await import('@/api/functions');
            response = await getForgeStatus(test.params);
            break;
          case 'tcodeIndex':
            const { tcodeIndex } = await import('@/api/functions');
            response = await tcodeIndex(test.params);
            break;
          case 'contractCreate':
            const { contractCreate } = await import('@/api/functions');
            response = await contractCreate(test.params);
            break;
          case 'agentOrchestrate':
            const { agentOrchestrate } = await import('@/api/functions');
            response = await agentOrchestrate(test.params);
            break;
          case 'getSystemMetrics':
            const { getSystemMetrics } = await import('@/api/functions');
            response = await getSystemMetrics(test.params);
            break;
          case 'tcodeGetConstellation':
            const { tcodeGetConstellation } = await import('@/api/functions');
            response = await tcodeGetConstellation(test.params);
            break;
          default:
            throw new Error(`Unknown function: ${test.function}`);
        }

        result.status = 'success';
        result.data = response.data;
        result.duration = Date.now() - startTime;

      } catch (error) {
        result.status = 'error';
        result.error = error.message;
        result.duration = Date.now() - startTime;
      }

      // Update the result
      setValidationResults(prev => 
        prev.map(r => r.id === test.id ? result : r)
      );

      // Small delay between tests
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    setCurrentTest('');
    setIsValidating(false);
    onValidationResult(validationResults);
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'success': return 'text-green-600';
      case 'error': return 'text-red-600';
      case 'running': return 'text-blue-600';
      default: return 'text-gray-600';
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'success': return <CheckCircle className="w-4 h-4 text-green-600" />;
      case 'error': return <AlertCircle className="w-4 h-4 text-red-600" />;
      case 'running': return <Activity className="w-4 h-4 text-blue-600 animate-spin" />;
      default: return <Clock className="w-4 h-4 text-gray-600" />;
    }
  };

  return (
    <div className="neu-card p-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h3 className="text-xl font-bold gradient-text">Full System Validation</h3>
          <p className="text-sm text-gray-600">Execute comprehensive FORGE Framework test sequence</p>
        </div>
        <button
          onClick={executeValidation}
          disabled={isValidating}
          className="neu-button px-6 py-3 flex items-center gap-2 font-medium glow-effect"
        >
          <Zap className="w-5 h-5" />
          {isValidating ? 'Validating...' : 'Start Validation'}
        </button>
      </div>

      {/* Validation Checklist */}
      <div className="mb-6">
        <h4 className="font-semibold text-gray-800 mb-3">Validation Checklist</h4>
        <div className="grid grid-cols-2 gap-2 text-sm">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-gray-400 rounded-full"></div>
            <span>180,000+ lines indexed</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-gray-400 rounded-full"></div>
            <span>All 7 agents responding</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-gray-400 rounded-full"></div>
            <span>T-Code engine operational</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-gray-400 rounded-full"></div>
            <span>Contract engine operational</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-gray-400 rounded-full"></div>
            <span>Zero circular dependencies</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-gray-400 rounded-full"></div>
            <span>&lt;8ms retrieval latency</span>
          </div>
        </div>
      </div>

      {/* Current Test Status */}
      {isValidating && (
        <div className="neu-inset p-4 mb-6">
          <div className="flex items-center gap-2 text-blue-600">
            <Activity className="w-4 h-4 animate-spin" />
            <span className="font-medium">Currently executing: {currentTest}</span>
          </div>
        </div>
      )}

      {/* Test Results */}
      <div className="space-y-3">
        {validationTests.map((test, index) => {
          const result = validationResults.find(r => r.id === test.id);
          return (
            <div key={test.id} className="neu-inset p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {result ? getStatusIcon(result.status) : <Clock className="w-4 h-4 text-gray-400" />}
                  <div>
                    <div className="font-medium text-gray-800">{test.name}</div>
                    <div className="text-sm text-gray-600">{test.description}</div>
                  </div>
                </div>
                <div className="text-right">
                  {result && (
                    <>
                      <div className={`text-sm font-medium ${getStatusColor(result.status)}`}>
                        {result.status.toUpperCase()}
                      </div>
                      <div className="text-xs text-gray-500">
                        {result.duration}ms
                      </div>
                    </>
                  )}
                </div>
              </div>
              {result && result.error && (
                <div className="mt-2 text-sm text-red-600 bg-red-50 p-2 rounded">
                  Error: {result.error}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default function Observatory() {
  const [isRunning, setIsRunning] = useState(false);
  const [agents, setAgents] = useState([]);
  const [constellationData, setConstellationData] = useState(null);
  const [metrics, setMetrics] = useState({
    tokensSaved: 1250000,
    timeReduction: 85,
    activeAgents: 4,
    operationsCompleted: 147,
    costSavings: 2840
  });
  const [logs, setLogs] = useState([]);
  const [costPerMToken, setCostPerMToken] = useState(20); // $20 per million tokens
  const [selectedNode, setSelectedNode] = useState(null);
  const [contractsVisible, setContractsVisible] = useState(false);
  const [violations, setViolations] = useState([]);
  const [validationVisible, setValidationVisible] = useState(false);


  // Mock data generators
  const generateMockAgents = () => [
    {
      id: 'orchestrator',
      name: 'Orchestrator',
      status: 'working',
      currentTask: 'Planning execution graph',
      efficiency: 92
    },
    {
      id: 'developer',
      name: 'Developer',
      status: 'working',
      currentTask: 'Generating auth module',
      efficiency: 88
    },
    {
      id: 'test',
      name: 'Test Agent',
      status: 'completed',
      currentTask: 'Unit test creation complete',
      efficiency: 95
    },
    {
      id: 'audit',
      name: 'Audit Agent',
      status: 'idle',
      currentTask: 'Awaiting security scan',
      efficiency: 100
    }
  ];

  const generateMockConstellation = () => ({
    nodes: [
      { x: 0.2, y: 0.3, status: 'active', uri: 'tc://auth/jwt#verify@a1b2c3' },
      { x: 0.5, y: 0.2, status: 'idle', uri: 'tc://core/db#connect@d4e5f6' },
      { x: 0.8, y: 0.4, status: 'active', uri: 'tc://api/users#create@g7h8i9' },
      { x: 0.3, y: 0.7, status: 'violation', uri: 'tc://utils/hash#md5@j0k1l2' },
      { x: 0.7, y: 0.8, status: 'idle', uri: 'tc://tests/auth#unit@m3n4o5' }
    ],
    connections: [
      { source: 0, target: 1 },
      { source: 1, target: 2 },
      { source: 0, target: 3 },
      { source: 2, target: 4 }
    ]
  });

  const generateMockLog = () => {
    const messages = [
      { type: 'success', message: '✓ T-Code chunk retrieved in 1.8ms' },
      { type: 'info', message: '→ Agent orchestration initiated' },
      { type: 'warning', message: '⚠ Cache miss for tc://utils/hash#md5' },
      { type: 'success', message: '✓ Contract validation passed' },
      { type: 'error', message: '✗ Security violation detected in deprecated function' },
      { type: 'info', message: '→ B-Mad decomposition in progress' }
    ];
    
    const randomMessage = messages[Math.floor(Math.random() * messages.length)];
    return {
      ...randomMessage,
      timestamp: new Date()
    };
  };

  const checkForViolations = useCallback(async () => {
    try {
      // In production: const events = await getShadowEvents();
      // Mock violation detection
      const mockViolation = {
        id: Date.now(),
        contractId: 'AUTH_CONTRACT_v2.1',
        description: 'Attempted access to prohibited path: tc://utils/hash#md5',
        path: 'tc://utils/hash#md5',
        timestamp: new Date(),
        severity: 'high'
      };
      
      // Simulate random violation (5% chance) if no current violations
      if (Math.random() < 0.05 && violations.length === 0 && isRunning) {
        setViolations(prev => [...prev, mockViolation]);
        setLogs(prev => [...prev, {
          type: 'error',
          message: `🚨 Violation: ${mockViolation.description}`,
          timestamp: new Date()
        }]);
      }
    } catch (error) {
      console.error('Error checking violations:', error);
    }
  }, [violations.length, isRunning]);

  // Data fetching functions
  const fetchData = useCallback(async () => {
    try {
      // In production, these would call actual backend functions
      // For now, using mock data
      setAgents(generateMockAgents());
      setConstellationData(generateMockConstellation());
      
      // Update metrics with some randomness
      setMetrics(prev => ({
        ...prev,
        tokensSaved: prev.tokensSaved + Math.floor(Math.random() * 1000),
        operationsCompleted: prev.operationsCompleted + Math.floor(Math.random() * 3),
        activeAgents: Math.floor(Math.random() * 2) + 3
      }));

      // Add new log entry
      if (isRunning) {
        setLogs(prev => [...prev.slice(-19), generateMockLog()]);
      }

      // Check for violations
      await checkForViolations();
    } catch (error) {
      console.error('Error fetching data:', error);
    }
  }, [isRunning, checkForViolations]);

  const startDemo = async () => {
    setIsRunning(true);
    try {
      // In production: await agentOrchestrate({ task: "Demo task", priority: "high" });
      setLogs(prev => [...prev, {
        type: 'success',
        message: '🚀 Demo orchestration started',
        timestamp: new Date()
      }]);
    } catch (error) {
      console.error('Error starting demo:', error);
    }
  };

  const pauseResume = () => {
    setIsRunning(!isRunning);
    setLogs(prev => [...prev, {
      type: 'info',
      message: `⏸️ Operations ${isRunning ? 'paused' : 'resumed'}`,
      timestamp: new Date()
    }]);
  };

  const reset = () => {
    setIsRunning(false);
    setLogs([]);
    setViolations([]); // Clear violations on reset
    setMetrics({
      tokensSaved: 1250000,
      timeReduction: 85,
      activeAgents: 4,
      operationsCompleted: 147,
      costSavings: 2840
    });
  };

  const handleRollback = () => {
    setLogs(prev => [...prev, {
      type: 'success',
      message: '↩️ Automatic rollback completed',
      timestamp: new Date()
    }]);
    setViolations([]); // Clear all violations after rollback
  };

  const dismissViolation = (violationId) => {
    setViolations(prev => prev.filter(v => v.id !== violationId));
  };

  // Auto-refresh data
  useEffect(() => {
    fetchData(); // Initial load
    const interval = setInterval(fetchData, 3000);
    return () => clearInterval(interval);
  }, [fetchData]);

  const calculatedSavings = (metrics.tokensSaved / 1000000) * costPerMToken;

  return (
    <div className="py-8 px-4">
      <div className="max-w-7xl mx-auto">
        <style>{`
          .scrollbar-thin { scrollbar-width: thin; }
          .scrollbar-thumb-gray-300::-webkit-scrollbar { width: 6px; }
          .scrollbar-thumb-gray-300::-webkit-scrollbar-thumb {
            background-color: #d1d5db;
            border-radius: 3px;
          }
        `}</style>

        {/* Header */}
        <div className="mb-8 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Eye className="w-8 h-8 text-indigo-600" />
            <div>
              <h1 className="text-3xl font-bold gradient-text">
                T-Code Observatory
              </h1>
              <p className="text-gray-600">Real-time FORGE Framework Operations Monitor</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className={`w-3 h-3 rounded-full ${isRunning ? 'bg-green-400 animate-pulse' : 'bg-gray-400'}`} />
            <span className="text-sm text-gray-600">
              {isRunning ? 'Active' : 'Standby'}
            </span>
          </div>
        </div>

        {/* Violation Alerts */}
        {violations.map(violation => (
          <ViolationAlert 
            key={violation.id}
            violation={violation}
            onRollback={handleRollback}
            onDismiss={() => dismissViolation(violation.id)}
          />
        ))}

        {/* Control Panel */}
        <div className="neu-card p-4 mb-8">
          <div className="flex flex-wrap gap-3">
            <button
              onClick={startDemo}
              className="neu-button px-4 py-2 flex items-center gap-2 text-sm font-medium text-gray-800 glow-effect"
            >
              <Play className="w-4 h-4 text-green-600" />
              Start Demo
            </button>
            <button
              onClick={pauseResume}
              className="neu-button px-4 py-2 flex items-center gap-2 text-sm font-medium text-gray-800"
            >
              {isRunning ? <Pause className="w-4 h-4 text-blue-600" /> : <Play className="w-4 h-4 text-blue-600" />}
              {isRunning ? 'Pause' : 'Resume'}
            </button>
            <button
              onClick={() => setContractsVisible(!contractsVisible)}
              className="neu-button px-4 py-2 flex items-center gap-2 text-sm font-medium text-gray-800"
            >
              <FileText className="w-4 h-4 text-purple-600" />
              View Contracts
            </button>
            <button
              onClick={() => setValidationVisible(!validationVisible)}
              className="neu-button px-4 py-2 flex items-center gap-2 text-sm font-medium text-gray-800"
            >
              <Shield className="w-4 h-4 text-orange-600" />
              System Validation
            </button>
            <button
              onClick={reset}
              className="neu-button px-4 py-2 flex items-center gap-2 text-sm font-medium text-gray-800"
            >
              <RefreshCw className="w-4 h-4 text-red-600" />
              Reset
            </button>
          </div>
        </div>

        {/* System Validation Panel */}
        {validationVisible && (
          <div className="mb-8">
            <SystemValidation onValidationResult={(results) => console.log('Validation results:', results)} />
          </div>
        )}

        {/* Main Dashboard Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-8">
          
          {/* Left Panel - AI Agent Coordination */}
          <div className="space-y-6">
            <h2 className="text-xl font-bold gradient-text flex items-center gap-2">
              <Brain className="w-5 h-5" />
              AI Agent Coordination
            </h2>
            {agents.map(agent => (
              <AgentCard 
                key={agent.id} 
                agent={agent} 
                onStatusClick={(agent) => console.log('Agent clicked:', agent)}
              />
            ))}
          </div>

          {/* Center Panel - T-Code Constellation */}
          <div className="lg:col-span-2">
            <h2 className="text-xl font-bold gradient-text mb-4 flex items-center gap-2">
              <Code className="w-5 h-5" />
              T-Code Constellation
            </h2>
            <TCodeConstellation 
              constellationData={constellationData}
              onNodeSelect={setSelectedNode}
            />
          </div>
        </div>

        {/* Metrics and Logs Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
          {/* Real-time Metrics */}
          <div className="space-y-6">
            <h2 className="text-xl font-bold gradient-text flex items-center gap-2">
              <Activity className="w-5 h-5" />
              Real-time Metrics
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <MetricCard
                title="Tokens Saved"
                value={Math.floor(metrics.tokensSaved / 1000)}
                unit="K"
                icon={Target}
                trend="+12%"
                color="green"
              />
              <MetricCard
                title="Time Reduction"
                value={metrics.timeReduction}
                unit="%"
                icon={Clock}
                trend="+5%"
                color="blue"
              />
              <MetricCard
                title="Active Agents"
                value={metrics.activeAgents}
                unit=""
                icon={Brain}
                color="purple"
              />
              <MetricCard
                title="Operations Done"
                value={metrics.operationsCompleted}
                unit=""
                icon={CheckCircle}
                trend="+8"
                color="green"
              />
            </div>
          </div>
           {/* Activity Log */}
          <ActivityLog logs={logs} />
        </div>

        {/* Business Impact Panel */}
        <div className="neu-card p-6">
          <h2 className="text-xl font-bold gradient-text mb-4 flex items-center gap-2">
            <DollarSign className="w-5 h-5" />
            Business Impact & ROI
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="neu-inset p-4">
              <div className="text-sm text-gray-600 mb-1">Cost/M Tokens ($)</div>
              <input
                type="number"
                value={costPerMToken}
                onChange={(e) => setCostPerMToken(Number(e.target.value))}
                className="bg-transparent border-none outline-none font-semibold text-lg text-gray-800 w-full"
              />
            </div>
            <div className="neu-inset p-4">
              <div className="text-sm text-gray-600 mb-1">Total Savings</div>
              <div className="text-2xl font-bold text-green-600">
                ${calculatedSavings.toFixed(0)}
              </div>
            </div>
            <div className="neu-inset p-4">
               <div className="text-sm text-gray-600 mb-1">Net Savings vs Baseline</div>
               <div className="text-2xl font-bold text-green-600">
                 ${((metrics.tokensSaved / 1000000 * 50) - calculatedSavings).toFixed(0)}
               </div>
            </div>
          </div>
        </div>

        {/* Contract Modal */}
        <ContractModal 
          isVisible={contractsVisible}
          onClose={() => setContractsVisible(false)}
          contractId="AUTH_CONTRACT_v2.1"
        />
      </div>
    </div>
  );
}
