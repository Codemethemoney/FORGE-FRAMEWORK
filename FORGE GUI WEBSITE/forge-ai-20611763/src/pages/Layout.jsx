
import React from "react";
import { Link, useLocation } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Zap, Code, Activity, Play, Home, Sparkles, Eye } from "lucide-react";

const navigationItems = [
  { title: "Home", url: createPageUrl("Home"), icon: Home },
  { title: "Features", url: createPageUrl("Features"), icon: Sparkles },
  { title: "Dashboard", url: createPageUrl("Dashboard"), icon: Activity },
  { title: "Playground", url: createPageUrl("Playground"), icon: Play },
  { title: "Observatory", url: createPageUrl("Observatory"), icon: Eye },
];

export default function Layout({ children, currentPageName }) {
  const location = useLocation();

  return (
    <div className="min-h-screen bg-gray-200" style={{
      background: 'linear-gradient(135deg, #e0e0e0 0%, #f5f5f5 50%, #e8e8e8 100%)'
    }}>
      <style>{`
        :root {
          --neu-base: #e0e0e0;
          --neu-light: #ffffff;
          --neu-dark: #bebebe;
          --neu-accent: #6366f1;
          --neu-text: #374151;
          --neu-text-light: #6b7280;
        }

        .neu-card {
          background: var(--neu-base);
          border-radius: 20px;
          box-shadow: 
            8px 8px 16px var(--neu-dark),
            -8px -8px 16px var(--neu-light);
          transition: all 0.3s ease;
        }

        .neu-card:hover {
          box-shadow: 
            12px 12px 24px var(--neu-dark),
            -12px -12px 24px var(--neu-light);
        }

        .neu-inset {
          background: var(--neu-base);
          border-radius: 16px;
          box-shadow: 
            inset 6px 6px 12px var(--neu-dark),
            inset -6px -6px 12px var(--neu-light);
        }

        .neu-button {
          background: var(--neu-base);
          border: none;
          border-radius: 16px;
          box-shadow: 
            6px 6px 12px var(--neu-dark),
            -6px -6px 12px var(--neu-light);
          transition: all 0.2s ease;
          cursor: pointer;
        }

        .neu-button:hover {
          box-shadow: 
            4px 4px 8px var(--neu-dark),
            -4px -4px 8px var(--neu-light);
          transform: translateY(-1px);
        }

        .neu-button:active {
          box-shadow: 
            inset 3px 3px 6px var(--neu-dark),
            inset -3px -3px 6px var(--neu-light);
          transform: translateY(1px);
        }

        .neu-nav-active {
          background: var(--neu-base);
          box-shadow: 
            inset 4px 4px 8px var(--neu-dark),
            inset -4px -4px 8px var(--neu-light);
        }

        .gradient-text {
          background: linear-gradient(135deg, #6366f1, #8b5cf6, #ec4899);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
        }

        .floating-element {
          animation: floating 6s ease-in-out infinite;
        }

        @keyframes floating {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-10px); }
        }

        .glow-effect {
          position: relative;
        }

        .glow-effect::before {
          content: '';
          position: absolute;
          top: -2px;
          left: -2px;
          right: -2px;
          bottom: -2px;
          background: linear-gradient(45deg, #6366f1, #8b5cf6, #ec4899, #6366f1);
          border-radius: 18px;
          opacity: 0;
          z-index: -1;
          filter: blur(10px);
          transition: opacity 0.3s ease;
        }

        .glow-effect:hover::before {
          opacity: 0.7;
        }
      `}</style>

      {/* Navigation Header */}
      <nav className="relative z-50">
        <div className="neu-card mx-4 mt-4 p-4">
          <div className="flex items-center justify-between">
            {/* Logo */}
            <div className="flex items-center gap-3">
              <div className="neu-card p-3 glow-effect">
                <Code className="w-6 h-6 text-indigo-600" />
              </div>
              <div>
                <h1 className="text-xl font-bold gradient-text">FORGE</h1>
                <p className="text-xs text-gray-500">Framework</p>
              </div>
            </div>

            {/* Navigation Items */}
            <div className="hidden md:flex items-center gap-2">
              {navigationItems.map((item) => (
                <Link
                  key={item.title}
                  to={item.url}
                  className={`neu-button px-4 py-2 flex items-center gap-2 text-sm font-medium transition-colors ${
                    location.pathname === item.url 
                      ? 'neu-nav-active text-indigo-600' 
                      : 'text-gray-600 hover:text-indigo-600'
                  }`}
                >
                  <item.icon className="w-4 h-4" />
                  {item.title}
                </Link>
              ))}
            </div>

            {/* Mobile Menu Button */}
            <div className="md:hidden">
              <button className="neu-button p-2">
                <div className="w-5 h-0.5 bg-gray-600 mb-1"></div>
                <div className="w-5 h-0.5 bg-gray-600 mb-1"></div>
                <div className="w-5 h-0.5 bg-gray-600"></div>
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="relative z-10">
        {children}
      </main>

      {/* Footer */}
      <footer className="mt-16 p-8">
        <div className="neu-card p-6 text-center">
          <div className="flex items-center justify-center gap-2 mb-2">
            <Zap className="w-5 h-5 text-indigo-600" />
            <span className="font-semibold gradient-text">FORGE Framework</span>
          </div>
          <p className="text-sm text-gray-500">
            Lightning-Fast • Zero-Mistake • AI Development
          </p>
        </div>
      </footer>
    </div>
  );
}
