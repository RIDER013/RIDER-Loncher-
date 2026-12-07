/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { AppItem, LauncherSettings, WeatherInfo } from '../types';
import {
  Phone,
  MessageSquare,
  Globe,
  Camera,
  Youtube,
  Music,
  MapPin,
  Image,
  MessageCircle,
  Hash,
  GitBranch,
  PenTool,
  Tv,
  Settings,
  ShoppingBag,
  Calculator,
  Grid,
  Search,
  CloudSun,
  Battery,
  Wifi,
  Signal,
  Sliders
} from 'lucide-react';

interface HomeScreenProps {
  apps: AppItem[];
  settings: LauncherSettings;
  onLaunchApp: (app: AppItem) => void;
  onOpenDrawer: () => void;
  onOpenSettings: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  apps,
  settings,
  onLaunchApp,
  onOpenDrawer,
  onOpenSettings,
}) => {
  const [currentTime, setCurrentTime] = useState<string>('');

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setCurrentTime(
        now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })
      );
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, []);

  // Icon mapping helper
  const renderAppIcon = (iconType: string) => {
    switch (iconType) {
      case 'Phone': return <Phone className="w-6 h-6 text-white" />;
      case 'MessageSquare': return <MessageSquare className="w-6 h-6 text-white" />;
      case 'Globe': return <Globe className="w-6 h-6 text-white" />;
      case 'Camera': return <Camera className="w-6 h-6 text-white" />;
      case 'Youtube': return <Youtube className="w-6 h-6 text-white" />;
      case 'Music': return <Music className="w-6 h-6 text-white" />;
      case 'MapPin': return <MapPin className="w-6 h-6 text-white" />;
      case 'Image': return <Image className="w-6 h-6 text-white" />;
      case 'MessageCircle': return <MessageCircle className="w-6 h-6 text-white" />;
      case 'Hash': return <Hash className="w-6 h-6 text-white" />;
      case 'GitBranch': return <GitBranch className="w-6 h-6 text-white" />;
      case 'PenTool': return <PenTool className="w-6 h-6 text-white" />;
      case 'Tv': return <Tv className="w-6 h-6 text-white" />;
      case 'Settings': return <Settings className="w-6 h-6 text-white" />;
      case 'ShoppingBag': return <ShoppingBag className="w-6 h-6 text-white" />;
      case 'Calculator': return <Calculator className="w-6 h-6 text-white" />;
      default: return <Grid className="w-6 h-6 text-white" />;
    }
  };

  // 4x5 Home screen apps (first 16 apps from installed apps or specific layout)
  const homeApps = apps.slice(0, 16);
  const dockApps = apps.slice(0, 4); // Phone, Messages, Chrome, Camera

  return (
    <div className="relative z-10 w-full h-full flex flex-col justify-between p-4 md:p-6 select-none pointer-events-none">
      {/* Top Status Bar & Widgets */}
      <div className="flex flex-col gap-4 pointer-events-auto">
        {/* Status Bar */}
        <div className="flex items-center justify-between text-white text-xs font-mono bg-black/30 backdrop-blur-md px-4 py-1.5 rounded-full border border-white/10 shadow-lg">
          <span className="font-semibold text-cyan-400">{currentTime || '12:00'}</span>
          <div className="flex items-center gap-3">
            <button
              onClick={onOpenSettings}
              className="p-1 rounded-full hover:bg-white/20 transition-colors text-slate-300 hover:text-white"
              title="Launcher Settings"
            >
              <Sliders className="w-4 h-4 text-cyan-400" />
            </button>
            <div className="flex items-center gap-1.5 text-slate-300">
              <Signal className="w-3.5 h-3.5" />
              <Wifi className="w-3.5 h-3.5" />
              <Battery className="w-3.5 h-3.5 text-emerald-400" />
            </div>
          </div>
        </div>

        {/* At-a-Glance Weather & Search Widget */}
        <div className="flex flex-col gap-3 p-4 rounded-3xl bg-black/40 backdrop-blur-xl border border-white/15 shadow-2xl text-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-2xl bg-cyan-500/20 text-cyan-400 border border-cyan-500/30">
                <CloudSun className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-bold text-lg leading-tight">24°C · Sunny</h3>
                <p className="text-xs text-slate-300">San Francisco, CA</p>
              </div>
            </div>
            <div className="text-right text-xs text-slate-300 font-mono">
              <p className="font-bold">Sat, Dec 6</p>
              <p className="text-slate-400">H: 26° L: 14°</p>
            </div>
          </div>

          {/* Google Search Bar Widget */}
          <button
            onClick={() => {
              const query = prompt("Search Google or type URL:");
              if (query) window.open(`https://www.google.com/search?q=${encodeURIComponent(query)}`, '_blank');
            }}
            className="flex items-center gap-3 w-full bg-white/10 hover:bg-white/15 border border-white/10 rounded-2xl px-4 py-3 transition-all text-left group"
          >
            <Search className="w-4 h-4 text-cyan-400 group-hover:scale-110 transition-transform" />
            <span className="text-xs text-slate-300 group-hover:text-white">Search apps, web & widgets...</span>
          </button>
        </div>
      </div>

      {/* 4x5 App Icon Grid */}
      <div className="grid grid-cols-4 gap-4 px-2 py-4 pointer-events-auto my-auto">
        {homeApps.map((app) => (
          <button
            key={app.id}
            onClick={() => onLaunchApp(app)}
            className="group flex flex-col items-center gap-2 p-2 rounded-2xl hover:bg-white/10 backdrop-blur-sm transition-all text-center focus:outline-none"
          >
            <div className="relative">
              <div className={`w-14 h-14 md:w-16 md:h-16 rounded-3xl ${app.color} flex items-center justify-center shadow-xl group-hover:scale-110 group-hover:shadow-cyan-500/30 transition-all border border-white/20`}>
                {renderAppIcon(app.iconType)}
              </div>
              {app.badge && app.badge > 0 && (
                <span className="absolute -top-1 -right-1 px-1.5 py-0.5 bg-red-500 text-white text-[10px] font-bold rounded-full shadow-lg border border-slate-900 animate-pulse">
                  {app.badge}
                </span>
              )}
            </div>
            <span className="text-xs text-white font-medium drop-shadow-md truncate w-full tracking-wide">
              {app.name}
            </span>
          </button>
        ))}
      </div>

      {/* Bottom Dock & Drawer Trigger */}
      <div className="flex flex-col gap-3 pointer-events-auto pb-2">
        {settings.showDock && (
          <div className="flex items-center justify-around p-3 rounded-3xl bg-black/50 backdrop-blur-2xl border border-white/15 shadow-2xl mx-2">
            {dockApps.map((app) => (
              <button
                key={`dock-${app.id}`}
                onClick={() => onLaunchApp(app)}
                className="group relative p-2 rounded-2xl hover:bg-white/15 transition-all"
                title={app.name}
              >
                <div className={`w-12 h-12 md:w-14 md:h-14 rounded-2xl ${app.color} flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform border border-white/20`}>
                  {renderAppIcon(app.iconType)}
                </div>
                {app.badge && app.badge > 0 && (
                  <span className="absolute 0 top-1 right-1 px-1 py-0.5 bg-red-500 text-white text-[9px] font-bold rounded-full">
                    {app.badge}
                  </span>
                )}
              </button>
            ))}

            {/* App Drawer Trigger Button */}
            <button
              onClick={onOpenDrawer}
              className="group p-2 rounded-2xl hover:bg-cyan-500/20 transition-all"
              title="Open App Drawer"
            >
              <div className="w-12 h-12 md:w-14 md:h-14 rounded-2xl bg-cyan-500/20 border border-cyan-500/40 flex items-center justify-center shadow-lg group-hover:scale-110 group-hover:bg-cyan-500/30 transition-all text-cyan-400">
                <Grid className="w-6 h-6" />
              </div>
            </button>
          </div>
        )}

        {/* Swipe up gesture handle */}
        <div
          onClick={onOpenDrawer}
          className="w-full flex flex-col items-center justify-center py-2 cursor-pointer group"
        >
          <div className="w-16 h-1.5 bg-white/40 group-hover:bg-cyan-400 rounded-full transition-colors shadow-md" />
        </div>
      </div>
    </div>
  );
};
