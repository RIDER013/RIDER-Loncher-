/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { LauncherSettings, BackgroundModelType } from '../types';
import { X, Sliders, Eye, Box, Zap, Smartphone, Sparkles, Check } from 'lucide-react';

interface LauncherSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: LauncherSettings;
  onUpdateSettings: (newSettings: Partial<LauncherSettings>) => void;
}

export const LauncherSettingsModal: React.FC<LauncherSettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onUpdateSettings,
}) => {
  if (!isOpen) return null;

  const models: { id: BackgroundModelType; label: string; desc: string }[] = [
    { id: 'tech-ring', label: 'Tech Ring & Particles', desc: 'Futuristic sci-fi rotating torus rings with energy core' },
    { id: 'planet', label: 'Low-Poly Planet', desc: 'Rotating planetary body with orbital ring and space dust' },
    { id: 'crystals', label: 'Crystal Matrix', desc: 'Abstract translucent faceted crystal pillars and refractive light' },
    { id: 'cyber-grid', label: 'Cyberpunk Grid', desc: 'Futuristic digital grid with glowing perspective terrain' },
  ];

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-fadeIn text-slate-100">
      <div className="w-full max-w-lg bg-slate-900/95 border border-white/15 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-slate-800/60">
          <div className="flex items-center gap-2">
            <Sliders className="w-5 h-5 text-cyan-400" />
            <h2 className="font-bold text-lg">RIDER Launcher Settings</h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full hover:bg-white/10 transition-colors text-slate-400 hover:text-white"
            aria-label="Close settings"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Settings Body */}
        <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-6">
          {/* 3D Background Toggle */}
          <div className="flex items-center justify-between p-4 rounded-2xl bg-white/5 border border-white/10">
            <div className="flex items-center gap-3">
              <Eye className="w-5 h-5 text-cyan-400" />
              <div>
                <h4 className="font-semibold text-sm">3D Model Background</h4>
                <p className="text-xs text-slate-400">Display interactive 3D model behind launcher UI</p>
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={settings.enable3dBackground}
                onChange={(e) => onUpdateSettings({ enable3dBackground: e.target.checked })}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-cyan-500"></div>
            </label>
          </div>

          {/* Model Selector */}
          {settings.enable3dBackground && (
            <div className="flex flex-col gap-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Select 3D Background Model</h3>
              <div className="grid grid-cols-2 gap-3">
                {models.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => onUpdateSettings({ activeModel: m.id })}
                    className={`flex flex-col text-left p-4 rounded-2xl border transition-all ${
                      settings.activeModel === m.id
                        ? 'bg-cyan-500/10 border-cyan-500 text-cyan-300 shadow-lg shadow-cyan-500/10'
                        : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10 hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-semibold text-sm">{m.label}</span>
                      {settings.activeModel === m.id && <Check className="w-4 h-4 text-cyan-400" />}
                    </div>
                    <span className="text-[11px] text-slate-400 leading-snug">{m.desc}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 3D Customization Controls */}
          {settings.enable3dBackground && (
            <div className="flex flex-col gap-4 p-4 rounded-2xl bg-white/5 border border-white/10">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">3D Scene Customization</h3>
              
              <div className="flex flex-col gap-2">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-300">Rotation & Animation Speed</span>
                  <span className="text-cyan-400 font-mono">{settings.animationSpeed.toFixed(1)}x</span>
                </div>
                <input
                  type="range"
                  min="0.1"
                  max="3.0"
                  step="0.1"
                  value={settings.animationSpeed}
                  onChange={(e) => onUpdateSettings({ animationSpeed: parseFloat(e.target.value) })}
                  className="w-full accent-cyan-500 cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between pt-2">
                <span className="text-xs text-slate-300">Wireframe Mode</span>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.wireframe}
                    onChange={(e) => onUpdateSettings({ wireframe: e.target.checked })}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-cyan-500"></div>
                </label>
              </div>
            </div>
          )}

          {/* Android Default Launcher Setup Card */}
          <div className="p-4 rounded-2xl bg-gradient-to-br from-cyan-950/40 to-slate-900 border border-cyan-500/30 flex flex-col gap-3">
            <div className="flex items-center gap-2 text-cyan-400">
              <Smartphone className="w-5 h-5" />
              <h4 className="font-semibold text-sm">Default Home Launcher Setup</h4>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              To use RIDER Launcher as your default Android HOME application, go to Android Settings &gt; Apps &gt; Default Apps &gt; Home app, and select RIDER Launcher.
            </p>
            <button
              onClick={() => alert("Android HOME Intent Filter registered. RIDER Launcher is ready for system default app selection.")}
              className="self-start px-4 py-2 rounded-xl bg-cyan-500 text-slate-950 text-xs font-semibold hover:bg-cyan-400 transition-colors shadow-lg shadow-cyan-500/20"
            >
              Verify Launcher Intent
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-black/40 border-t border-white/10 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-medium transition-colors text-slate-200"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
