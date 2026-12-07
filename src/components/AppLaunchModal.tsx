/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { AppItem } from '../types';
import { X, Play, Bell, Shield, Smartphone, Globe, Sparkles } from 'lucide-react';

interface AppLaunchModalProps {
  app: AppItem | null;
  onClose: () => void;
}

export const AppLaunchModal: React.FC<AppLaunchModalProps> = ({ app, onClose }) => {
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (app) {
      setLoading(true);
      const timer = setTimeout(() => setLoading(false), 400);
      return () => clearTimeout(timer);
    }
  }, [app]);

  if (!app) return null;

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-fadeIn">
      <div className="w-full max-w-md bg-slate-900/90 border border-white/15 rounded-3xl shadow-2xl overflow-hidden flex flex-col text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-slate-800/50">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-2xl ${app.color} flex items-center justify-center shadow-lg text-white font-bold`}>
              {app.name.charAt(0)}
            </div>
            <div>
              <h3 className="font-semibold text-base">{app.name}</h3>
              <p className="text-xs text-slate-400 font-mono">{app.packageName}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full hover:bg-white/10 transition-colors text-slate-400 hover:text-white"
            aria-label="Close app"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 flex flex-col items-center justify-center min-h-[280px]">
          {loading ? (
            <div className="flex flex-col items-center gap-3">
              <div className="w-10 h-10 border-4 border-cyan-500 border-t-transparent rounded-full animate-spin" />
              <p className="text-xs text-slate-400 font-medium">Launching {app.name}...</p>
            </div>
          ) : (
            <div className="w-full flex flex-col gap-4">
              <div className="p-6 rounded-2xl bg-gradient-to-br from-slate-800 to-slate-900 border border-white/10 flex flex-col items-center text-center gap-3 shadow-inner">
                <div className={`w-16 h-16 rounded-3xl ${app.color} flex items-center justify-center text-3xl font-bold shadow-xl`}>
                  {app.name.charAt(0)}
                </div>
                <h4 className="text-lg font-bold">{app.name} is running</h4>
                <p className="text-xs text-slate-400 max-w-xs">
                  Sandboxed inside RIDER Launcher environment. Original app package is fully intact and secure.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => alert(`Simulated action: Refreshing ${app.name} data`)}
                  className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium transition-colors"
                >
                  <Sparkles className="w-4 h-4 text-cyan-400" />
                  App Refresh
                </button>
                <button
                  onClick={() => alert(`Package Info: ${app.packageName}\nCategory: ${app.category}`)}
                  className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium transition-colors"
                >
                  <Shield className="w-4 h-4 text-emerald-400" />
                  App Info
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 bg-black/40 border-t border-white/10 flex items-center justify-between text-xs text-slate-400">
          <span>Android HOME Intent Active</span>
          <button
            onClick={onClose}
            className="text-cyan-400 font-medium hover:underline"
          >
            Return to Home
          </button>
        </div>
      </div>
    </div>
  );
};
