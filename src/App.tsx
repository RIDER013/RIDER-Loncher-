/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { AppItem, LauncherSettings } from './types';
import { INITIAL_INSTALLED_APPS } from './data/mockApps';
import { ThreeBackground } from './components/ThreeBackground';
import { HomeScreen } from './components/HomeScreen';
import { AppDrawer } from './components/AppDrawer';
import { LauncherSettingsModal } from './components/LauncherSettings';
import { AppLaunchModal } from './components/AppLaunchModal';
import { Smartphone, Monitor, Sparkles, Sliders } from 'lucide-react';

export default function App() {
  const [apps, setApps] = useState<AppItem[]>(() => {
    const saved = localStorage.getItem('rider_launcher_apps');
    return saved ? JSON.parse(saved) : INITIAL_INSTALLED_APPS;
  });

  const [settings, setSettings] = useState<LauncherSettings>(() => {
    const saved = localStorage.getItem('rider_launcher_settings');
    return saved
      ? JSON.parse(saved)
      : {
          enable3dBackground: true,
          activeModel: 'tech-ring',
          animationSpeed: 1.0,
          wireframe: false,
          particleCount: 300,
          gridRows: 4,
          gridCols: 5,
          iconSize: 'medium',
          showDock: true,
          deviceFrame: true,
        };
  });

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [launchedApp, setLaunchedApp] = useState<AppItem | null>(null);

  useEffect(() => {
    localStorage.setItem('rider_launcher_settings', JSON.stringify(settings));
  }, [settings]);

  useEffect(() => {
    localStorage.setItem('rider_launcher_apps', JSON.stringify(apps));
  }, [apps]);

  const updateSettings = (newSettings: Partial<LauncherSettings>) => {
    setSettings((prev) => ({ ...prev, ...newSettings }));
  };

  return (
    <div className="w-screen h-screen bg-slate-950 flex flex-col items-center justify-center overflow-hidden font-sans select-none relative">
      {/* Top Bar Controls for Web Preview / Device Mode */}
      <div className="absolute top-4 left-4 z-30 hidden md:flex items-center gap-3 bg-black/60 backdrop-blur-md px-4 py-2 rounded-2xl border border-white/10 text-white shadow-xl">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-cyan-400 animate-pulse" />
          <span className="font-bold text-sm tracking-tight text-cyan-400">RIDER Launcher</span>
        </div>
        <div className="w-px h-4 bg-white/20" />
        <button
          onClick={() => updateSettings({ deviceFrame: !settings.deviceFrame })}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-medium transition-colors"
        >
          {settings.deviceFrame ? <Monitor className="w-3.5 h-3.5 text-cyan-400" /> : <Smartphone className="w-3.5 h-3.5 text-cyan-400" />}
          <span>{settings.deviceFrame ? 'Fullscreen Mode' : 'Phone Frame'}</span>
        </button>
        <button
          onClick={() => setIsSettingsOpen(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-500/20 text-cyan-300 hover:bg-cyan-500/30 text-xs font-medium transition-colors border border-cyan-500/30"
        >
          <Sliders className="w-3.5 h-3.5" />
          <span>3D & Settings</span>
        </button>
      </div>

      {/* Main Container (Phone Frame or Fullscreen) */}
      <div
        className={`relative flex flex-col overflow-hidden transition-all duration-500 ${
          settings.deviceFrame
            ? 'w-full max-w-[412px] h-full max-h-[880px] md:rounded-[48px] border-4 border-slate-800 shadow-[0_25px_60px_-15px_rgba(0,240,255,0.2)] bg-slate-950'
            : 'w-full h-full bg-slate-950'
        }`}
      >
        {/* 3D Background Layer */}
        {settings.enable3dBackground && (
          <ThreeBackground
            modelType={settings.activeModel}
            animationSpeed={settings.animationSpeed}
            wireframe={settings.wireframe}
            particleCount={settings.particleCount}
          />
        )}

        {/* Android Home Screen UI */}
        <HomeScreen
          apps={apps}
          settings={settings}
          onLaunchApp={(app) => setLaunchedApp(app)}
          onOpenDrawer={() => setIsDrawerOpen(true)}
          onOpenSettings={() => setIsSettingsOpen(true)}
        />

        {/* App Drawer Overlay */}
        <AppDrawer
          isOpen={isDrawerOpen}
          onClose={() => setIsDrawerOpen(false)}
          apps={apps}
          onLaunchApp={(app) => setLaunchedApp(app)}
        />

        {/* Launcher Settings Modal */}
        <LauncherSettingsModal
          isOpen={isSettingsOpen}
          onClose={() => setIsSettingsOpen(false)}
          settings={settings}
          onUpdateSettings={updateSettings}
        />

        {/* App Launch Simulator Modal */}
        <AppLaunchModal
          app={launchedApp}
          onClose={() => setLaunchedApp(null)}
        />
      </div>
    </div>
  );
}
