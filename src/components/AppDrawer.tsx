/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { AppItem } from '../types';
import { Search, X, Grid, Filter, Smartphone } from 'lucide-react';

interface AppDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  apps: AppItem[];
  onLaunchApp: (app: AppItem) => void;
}

export const AppDrawer: React.FC<AppDrawerProps> = ({
  isOpen,
  onClose,
  apps,
  onLaunchApp,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  if (!isOpen) return null;

  const categories = [
    { id: 'all', label: 'All Apps' },
    { id: 'productivity', label: 'Productivity' },
    { id: 'media', label: 'Media' },
    { id: 'utilities', label: 'Utilities' },
    { id: 'social', label: 'Social' },
    { id: 'system', label: 'System' },
  ];

  const filteredApps = apps.filter((app) => {
    const matchesSearch = app.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      app.packageName.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === 'all' || app.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  return (
    <div className="absolute inset-0 z-40 bg-slate-950/80 backdrop-blur-xl flex flex-col animate-slideUp text-slate-100">
      {/* Drawer Handle Bar */}
      <div className="w-full flex justify-center pt-3 pb-1" onClick={onClose}>
        <div className="w-12 h-1.5 bg-white/30 rounded-full cursor-pointer hover:bg-white/50 transition-colors" />
      </div>

      {/* Header & Search */}
      <div className="px-6 py-4 flex flex-col gap-4 border-b border-white/10 bg-slate-900/50">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Smartphone className="w-5 h-5 text-cyan-400" />
            <h2 className="font-bold text-lg">App Drawer</h2>
            <span className="text-xs text-slate-400 font-mono">({apps.length} installed)</span>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full hover:bg-white/10 transition-colors text-slate-400 hover:text-white"
            aria-label="Close app drawer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search Bar */}
        <div className="relative">
          <Search className="absolute left-4 top-3.5 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search installed apps..."
            className="w-full bg-white/5 border border-white/10 rounded-2xl pl-11 pr-4 py-3 text-sm text-slate-100 placeholder-slate-400 focus:outline-none focus:border-cyan-500/50 focus:ring-2 focus:ring-cyan-500/20 transition-all"
            autoFocus
          />
        </div>

        {/* Categories Filter Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-colors ${
                selectedCategory === cat.id
                  ? 'bg-cyan-500 text-slate-950 font-semibold shadow-lg shadow-cyan-500/20'
                  : 'bg-white/5 text-slate-400 hover:text-white hover:bg-white/10'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Apps Grid */}
      <div className="flex-1 overflow-y-auto p-6">
        {filteredApps.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-center gap-2 text-slate-400">
            <Search className="w-8 h-8 opacity-40" />
            <p className="text-sm">No applications found matching "{searchQuery}"</p>
          </div>
        ) : (
          <div className="grid grid-cols-4 gap-6">
            {filteredApps.map((app) => (
              <button
                key={app.id}
                onClick={() => {
                  onClose();
                  onLaunchApp(app);
                }}
                className="group flex flex-col items-center gap-2 p-2 rounded-2xl hover:bg-white/10 transition-all text-center focus:outline-none"
              >
                <div className="relative">
                  <div className={`w-14 h-14 rounded-2xl ${app.color} flex items-center justify-center text-white shadow-xl group-hover:scale-105 transition-transform`}>
                    <span className="text-xl font-bold">{app.name.charAt(0)}</span>
                  </div>
                  {app.badge && app.badge > 0 && (
                    <span className="absolute -top-1 -right-1 px-1.5 py-0.5 bg-red-500 text-white text-[10px] font-bold rounded-full shadow-md">
                      {app.badge}
                    </span>
                  )}
                </div>
                <span className="text-xs text-slate-200 group-hover:text-cyan-400 transition-colors font-medium truncate w-full">
                  {app.name}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
