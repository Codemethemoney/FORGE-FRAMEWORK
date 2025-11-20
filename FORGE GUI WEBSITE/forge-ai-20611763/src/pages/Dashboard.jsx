import React, { useState, useEffect } from "react";
import { 
  Activity, 
  Clock, 
  CheckCircle, 
  Brain,
  Code,
  Database,
  Zap,
  TrendingUp,
  AlertCircle
} from "lucide-react";

const MetricCard = ({ title, value, unit, icon: Icon, trend, color = "indigo" }) => (
  <div className="neu-card p-6 glow-effect">
    <div className="flex items-center justify-between mb-4">
      <div className={`neu-card p-3 bg-gradient-to-br from-${color}-500 to-${color}-600`}>
        <Icon className="w-6 h-6 text-white" />
      </div>
      <div className="flex items-center gap-1 text-sm text-green-600">
        <TrendingUp className="w-4 h-4" />
        {trend}
      </div>
    </div>
    <div className="text-3xl font-bold text-gray-800 mb-1">
      {value}<span className="text-lg text-gray-500">{unit}</span>
    </div>
    <div className="text-sm text-gray-600">{title}</div>
  </div>
);

const RealtimeChart = ({ title, data, color = "indigo" }) => {
  return (
    <div className="neu-card p-6">
      <h3 className="text-lg font-semibold gradient-text mb-4">{title}</h3>
      <div className="neu-inset p-4 h-32 flex items-end gap-1">
        {data.map((value, index) => (
          <div
            key={index}
            className={`bg-gradient-to-t from-${color}-600 to-${color}-400 rounded-t`}
            style={{
              height: `${value}%`,
              width: '8px',
              marginRight: '2px'
            }}
          />
        ))}
      </div>
      <div className="flex justify-between text-xs text-gray-500 mt-2">
        <span>00:00</span>
        <span>Now</span>
      </div>
    </div>
  );
};

const SystemStatus = ({ name, status, latency, icon: Icon }) => {
  const statusColors = {
    operational: 'green',
    warning: 'yellow',
    error: 'red'
  };

  return (
    <div className="neu-card p-4 flex items-center justify-between">
      <div className="flex items-center gap-3">
        <Icon className="w-5 h-5 text-gray-600" />
        <span className="font-medium text-gray-800">{name}</span>
      </div>
      <div className="flex items-center gap-3">
        {latency && <span className="text-sm text-gray-600">{latency}ms</span>}
        <div className={`w-3 h-3 bg-${statusColors[status]}-400 rounded-full animate-pulse`} />
      </div>
    </div>
  );
};

const AgentActivity = () => {
  const [activeAgents] = useState([
    { name: 'Orchestrator', task: 'Planning execution graph', progress: 85 },
    { name: 'Developer', task: 'Generating auth module', progress: 92 },
    { name: 'Test Agent', task: 'Creating unit tests', progress: 67 },
    { name: 'Audit Agent', task: 'Security validation', progress: 78 }
  ]);

  return (
    <div className="neu-card p-6">
      <h3 className="text-lg font-semibold gradient-text mb-4">Active Agents</h3>
      <div className="space-y-4">
        {activeAgents.map((agent, index) => (
          <div key={index} className="neu-inset p-3">
            <div className="flex items-center justify-between mb-2">
              <span className="font-medium text-sm">{agent.name}</span>
              <span className="text-xs text-gray-500">{agent.progress}%</span>
            </div>
            <div className="text-xs text-gray-600 mb-2">{agent.task}</div>
            <div className="neu-inset h-2">
              <div 
                className="bg-gradient-to-r from-indigo-500 to-purple-500 h-full rounded"
                style={{ width: `${agent.progress}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default function Dashboard() {
  const [metrics, setMetrics] = useState({
    retrievalSpeed: 2,
    contractValidation: 100,
    agentEfficiency: 95,
    systemLoad: 34
  });

  const [chartData] = useState({
    retrieval: Array.from({ length: 20 }, () => Math.random() * 80 + 20),
    validation: Array.from({ length: 20 }, () => Math.random() * 30 + 70),
    agents: Array.from({ length: 20 }, () => Math.random() * 40 + 60)
  });

  useEffect(() => {
    // Simulate real-time updates
    const interval = setInterval(() => {
      setMetrics(prev => ({
        ...prev,
        retrievalSpeed: 1.5 + Math.random() * 1,
        agentEfficiency: 90 + Math.random() * 10,
        systemLoad: 20 + Math.random() * 30
      }));
    }, 3000);

    return () => clearInterval(interval);
  }, []);

  return (
    <div className="py-8 px-4">
      <div className="max-w-7xl mx-auto">
        
        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold gradient-text mb-4">
            System Dashboard
          </h1>
          <p className="text-xl text-gray-600">
            Real-time monitoring and performance metrics
          </p>
        </div>

        {/* Main Metrics */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <MetricCard
            title="Retrieval Speed"
            value={metrics.retrievalSpeed.toFixed(1)}
            unit="ms"
            icon={Clock}
            trend="+12%"
            color="blue"
          />
          <MetricCard
            title="Contract Validation"
            value={metrics.contractValidation}
            unit="%"
            icon={CheckCircle}
            trend="Perfect"
            color="green"
          />
          <MetricCard
            title="Agent Efficiency"
            value={Math.round(metrics.agentEfficiency)}
            unit="%"
            icon={Brain}
            trend="+8%"
            color="purple"
          />
          <MetricCard
            title="System Load"
            value={Math.round(metrics.systemLoad)}
            unit="%"
            icon={Activity}
            trend="-5%"
            color="orange"
          />
        </div>

        {/* Charts and Activity */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          <RealtimeChart 
            title="Retrieval Latency" 
            data={chartData.retrieval} 
            color="blue" 
          />
          <RealtimeChart 
            title="Validation Rate" 
            data={chartData.validation} 
            color="green" 
          />
          <AgentActivity />
        </div>

        {/* System Status */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          <div className="neu-card p-6">
            <h3 className="text-lg font-semibold gradient-text mb-4">System Health</h3>
            <div className="space-y-3">
              <SystemStatus 
                name="T-Code Retrieval" 
                status="operational" 
                latency={2.1} 
                icon={Code} 
              />
              <SystemStatus 
                name="Contract Engine" 
                status="operational" 
                latency={0.8} 
                icon={CheckCircle} 
              />
              <SystemStatus 
                name="Agent Framework" 
                status="operational" 
                latency={5.2} 
                icon={Brain} 
              />
              <SystemStatus 
                name="Database Cluster" 
                status="operational" 
                latency={1.2} 
                icon={Database} 
              />
            </div>
          </div>

          <div className="neu-card p-6">
            <h3 className="text-lg font-semibold gradient-text mb-4">Recent Activity</h3>
            <div className="space-y-3">
              <div className="neu-inset p-3 flex items-center gap-3">
                <Zap className="w-4 h-4 text-yellow-500" />
                <div>
                  <div className="text-sm font-medium">T-Code retrieval optimized</div>
                  <div className="text-xs text-gray-500">2 minutes ago</div>
                </div>
              </div>
              <div className="neu-inset p-3 flex items-center gap-3">
                <CheckCircle className="w-4 h-4 text-green-500" />
                <div>
                  <div className="text-sm font-medium">Contract validation completed</div>
                  <div className="text-xs text-gray-500">5 minutes ago</div>
                </div>
              </div>
              <div className="neu-inset p-3 flex items-center gap-3">
                <Brain className="w-4 h-4 text-purple-500" />
                <div>
                  <div className="text-sm font-medium">Agent orchestration started</div>
                  <div className="text-xs text-gray-500">8 minutes ago</div>
                </div>
              </div>
              <div className="neu-inset p-3 flex items-center gap-3">
                <AlertCircle className="w-4 h-4 text-orange-500" />
                <div>
                  <div className="text-sm font-medium">System update available</div>
                  <div className="text-xs text-gray-500">1 hour ago</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Performance Overview */}
        <div className="neu-card p-8 glow-effect">
          <h2 className="text-2xl font-bold gradient-text mb-6 text-center">
            Performance Overview
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="text-center">
              <div className="text-3xl font-bold gradient-text mb-2">10M+</div>
              <div className="text-gray-600 mb-4">Code Chunks Indexed</div>
              <div className="neu-inset h-2">
                <div className="bg-gradient-to-r from-blue-500 to-blue-400 h-full w-4/5 rounded"></div>
              </div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold gradient-text mb-2">99.9%</div>
              <div className="text-gray-600 mb-4">System Uptime</div>
              <div className="neu-inset h-2">
                <div className="bg-gradient-to-r from-green-500 to-green-400 h-full w-full rounded"></div>
              </div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold gradient-text mb-2">1.2K</div>
              <div className="text-gray-600 mb-4">Active Contracts</div>
              <div className="neu-inset h-2">
                <div className="bg-gradient-to-r from-purple-500 to-purple-400 h-full w-3/4 rounded"></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}