/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  CharacterModelEntry,
  LightingPreset,
  ThemeSettings,
} from '../types';
import { DEFAULT_WALLPAPER } from '../data/wallpapers';
import { ChevronDown, ChevronUp } from 'lucide-react';

interface ThemeControlPanelProps {
  settings: ThemeSettings;
  activeModelName: string;
  onUpdateSettings: (patch: Partial<ThemeSettings>) => void;
  glbModels: CharacterModelEntry[];
  customWallpaperUrl: string | null;
  uploadNotice: string | null;
  onRequestGlbPick: () => void;
  onDeleteCustomGlb: (id: string) => void;
  onRequestGalleryPick: () => void;
  onClearCustomWallpaper: () => void;
  onResetPose: () => void;
  onOpenApplyModal: () => void;
}

type PanelTab = 'character' | 'wallpaper' | 'pose';

export const ThemeControlPanel: React.FC<ThemeControlPanelProps> = ({
  settings,
  activeModelName,
  onUpdateSettings,
  glbModels,
  customWallpaperUrl,
  uploadNotice,
  onRequestGlbPick,
  onDeleteCustomGlb,
  onRequestGalleryPick,
  onClearCustomWallpaper,
  onResetPose,
  onOpenApplyModal,
}) => {
  const [activeTab, setActiveTab] = useState<PanelTab>('character');
  const [isExpanded, setIsExpanded] = useState(true);

  const lightingOptions: { id: LightingPreset; label: string }[] = [
    { id: 'studio', label: 'Studio' },
    { id: 'golden', label: 'Golden' },
    { id: 'cyber', label: 'Cyber' },
    { id: 'moonlight', label: 'Moonlight' },
  ];

  const isDefaultSelected = settings.wallpaperId !== 'custom' || !customWallpaperUrl;

  return (
    <div className="pointer-events-auto w-full px-3.5 pb-4">
      <div className="w-full rounded-3xl bg-transparent border border-white/20 overflow-hidden flex flex-col">
        {/* Minimal Transparent Tab Bar & Collapse Toggle */}
        <div className="flex items-center justify-between gap-1 px-3 pt-2.5 pb-2 border-b border-white/12">
          <div className="grid grid-cols-3 gap-1.5 flex-1">
            {(
              [
                { id: 'character', label: 'Character' },
                { id: 'wallpaper', label: 'Wallpaper' },
                { id: 'pose', label: 'Pose & Light' },
              ] as const
            ).map((tab) => {
              const isActive = activeTab === tab.id && isExpanded;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    setIsExpanded(true);
                  }}
                  className={`min-h-[34px] px-2 rounded-xl text-xs font-medium transition-all border ${
                    isActive
                      ? 'border-white/55 bg-white/10 text-white'
                      : 'border-transparent bg-transparent text-white/75 hover:text-white hover:border-white/20'
                  }`}
                  style={{ textShadow: '0 1px 4px rgba(0,0,0,0.7)' }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setIsExpanded((v) => !v)}
            className="min-h-[34px] min-w-[34px] rounded-xl bg-transparent hover:bg-white/10 text-white/80 hover:text-white flex items-center justify-center transition-colors"
            aria-label={isExpanded ? 'Collapse controls' : 'Expand controls'}
          >
            {isExpanded ? (
              <ChevronDown className="w-4 h-4" />
            ) : (
              <ChevronUp className="w-4 h-4" />
            )}
          </button>
        </div>

        {/* Transparent Customization Body */}
        {isExpanded && (
          <div className="px-3.5 py-3 max-h-[245px] overflow-y-auto flex flex-col gap-3">
            {uploadNotice && (
              <div
                className="px-3 py-1.5 rounded-xl bg-white/8 border border-white/20 text-white text-xs text-center"
                style={{ textShadow: '0 1px 4px rgba(0,0,0,0.75)' }}
              >
                {uploadNotice}
              </div>
            )}

            {/* CHARACTER TAB: Clean Text-Only Cards (Maya / NYX) */}
            {activeTab === 'character' && (
              <div className="flex flex-col gap-2.5">
                <div className="grid grid-cols-2 gap-2">
                  {glbModels.map((model) => {
                    const isSelected = settings.activeModel === model.id;
                    return (
                      <div
                        key={model.id}
                        className={`relative flex items-center justify-center rounded-2xl border transition-all ${
                          isSelected
                            ? 'border-white/75 bg-white/12 text-white'
                            : 'border-white/20 bg-transparent text-white/80 hover:border-white/40 hover:text-white'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateSettings({
                              activeModel: model.id,
                              activeAnimationClip: '',
                              isPlayingAnimation: true,
                            })
                          }
                          className="w-full min-h-[44px] px-3 text-sm font-semibold tracking-wide text-center truncate"
                          style={{ textShadow: '0 1px 5px rgba(0,0,0,0.8)' }}
                        >
                          {model.name}
                        </button>

                        {model.source === 'uploaded' && (
                          <button
                            type="button"
                            onClick={() => onDeleteCustomGlb(model.id)}
                            className="absolute right-2 min-h-[26px] min-w-[26px] rounded-lg text-white/75 hover:text-white text-xs font-medium flex items-center justify-center"
                            aria-label={`Remove ${model.name}`}
                          >
                            ×
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={onRequestGlbPick}
                  className="w-full min-h-[38px] rounded-2xl border border-dashed border-white/30 bg-transparent hover:bg-white/8 text-white/85 hover:text-white text-xs font-medium transition-colors"
                  style={{ textShadow: '0 1px 4px rgba(0,0,0,0.75)' }}
                >
                  + Upload Custom 3D Model
                </button>
              </div>
            )}

            {/* WALLPAPER TAB: Single Lotus Sanctuary Default + Phone Gallery Upload */}
            {activeTab === 'wallpaper' && (
              <>
                <button
                  type="button"
                  onClick={onRequestGalleryPick}
                  className="w-full min-h-[44px] px-4 rounded-2xl border border-white/45 bg-white/10 hover:bg-white/16 active:scale-[0.99] text-white font-medium text-xs flex items-center justify-center transition-all"
                  style={{ textShadow: '0 1px 4px rgba(0,0,0,0.75)' }}
                >
                  {customWallpaperUrl
                    ? 'Change Wallpaper From Gallery'
                    : 'Choose Wallpaper From Phone Gallery'}
                </button>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ wallpaperId: DEFAULT_WALLPAPER.id })}
                    className={`relative h-24 rounded-2xl overflow-hidden border transition-all text-left ${
                      isDefaultSelected
                        ? 'border-white/85 ring-1 ring-white/50'
                        : 'border-white/20 opacity-80 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={DEFAULT_WALLPAPER.value}
                      alt={DEFAULT_WALLPAPER.name}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-x-0 bottom-0 px-2.5 py-1.5 bg-gradient-to-t from-black/70 to-transparent">
                      <p className="text-xs font-medium text-white truncate">
                        {DEFAULT_WALLPAPER.name}
                      </p>
                    </div>
                  </button>

                  {customWallpaperUrl ? (
                    <div
                      className={`relative h-24 rounded-2xl overflow-hidden border transition-all ${
                        !isDefaultSelected
                          ? 'border-white/85 ring-1 ring-white/50'
                          : 'border-white/20 opacity-85 hover:opacity-100'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onUpdateSettings({ wallpaperId: 'custom' })}
                        className="w-full h-full text-left"
                      >
                        <img
                          src={customWallpaperUrl}
                          alt="Gallery Photo"
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-x-0 bottom-0 px-2.5 py-1.5 bg-gradient-to-t from-black/70 to-transparent">
                          <p className="text-xs font-medium text-white truncate">
                            Gallery Photo
                          </p>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={onClearCustomWallpaper}
                        className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/50 hover:bg-black/75 text-white text-xs flex items-center justify-center border border-white/25"
                        aria-label="Remove gallery wallpaper"
                      >
                        ×
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={onRequestGalleryPick}
                      className="h-24 rounded-2xl border border-dashed border-white/30 bg-transparent hover:bg-white/8 flex items-center justify-center px-3 text-center transition-colors"
                    >
                      <span
                        className="text-xs font-medium text-white/90"
                        style={{ textShadow: '0 1px 4px rgba(0,0,0,0.75)' }}
                      >
                        From Gallery
                      </span>
                    </button>
                  )}
                </div>

                <div className="flex flex-col gap-1">
                  <div
                    className="flex justify-between text-[11px] text-white/90"
                    style={{ textShadow: '0 1px 4px rgba(0,0,0,0.8)' }}
                  >
                    <span>Dimming</span>
                    <span className="font-mono">
                      {Math.round(settings.wallpaperDim * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="0.65"
                    step="0.05"
                    value={settings.wallpaperDim}
                    onChange={(e) =>
                      onUpdateSettings({ wallpaperDim: parseFloat(e.target.value) })
                    }
                    className="w-full accent-white cursor-pointer"
                  />
                </div>
              </>
            )}

            {/* POSE & LIGHTING TAB */}
            {activeTab === 'pose' && (
              <>
                <div className="flex items-center justify-between gap-1.5">
                  <div className="grid grid-cols-4 gap-1.5 flex-1">
                    {lightingOptions.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onUpdateSettings({ lightingPreset: opt.id })}
                        className={`min-h-[32px] rounded-xl text-[11px] font-medium border transition-colors ${
                          settings.lightingPreset === opt.id
                            ? 'border-white/75 bg-white/14 text-white'
                            : 'border-white/20 bg-transparent text-white/80 hover:border-white/40'
                        }`}
                        style={{ textShadow: '0 1px 4px rgba(0,0,0,0.8)' }}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={onResetPose}
                    className="min-h-[32px] px-2.5 rounded-xl border border-white/25 bg-transparent hover:bg-white/10 text-white/90 text-[11px] font-medium"
                    style={{ textShadow: '0 1px 4px rgba(0,0,0,0.8)' }}
                  >
                    Reset
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-x-3 gap-y-2">
                  <div className="flex flex-col gap-0.5">
                    <div
                      className="flex justify-between text-[11px] text-white/90"
                      style={{ textShadow: '0 1px 4px rgba(0,0,0,0.8)' }}
                    >
                      <span>Scale</span>
                      <span className="font-mono">
                        {Math.round(settings.modelScale * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0.55"
                      max="1.55"
                      step="0.05"
                      value={settings.modelScale}
                      onChange={(e) =>
                        onUpdateSettings({ modelScale: parseFloat(e.target.value) })
                      }
                      className="w-full accent-white cursor-pointer"
                    />
                  </div>

                  <div className="flex flex-col gap-0.5">
                    <div
                      className="flex justify-between text-[11px] text-white/90"
                      style={{ textShadow: '0 1px 4px rgba(0,0,0,0.8)' }}
                    >
                      <span>Brightness</span>
                      <span className="font-mono">
                        {Math.round(settings.lightBrightness * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0.6"
                      max="1.6"
                      step="0.05"
                      value={settings.lightBrightness}
                      onChange={(e) =>
                        onUpdateSettings({ lightBrightness: parseFloat(e.target.value) })
                      }
                      className="w-full accent-white cursor-pointer"
                    />
                  </div>

                  <div className="flex flex-col gap-0.5">
                    <div
                      className="flex justify-between text-[11px] text-white/90"
                      style={{ textShadow: '0 1px 4px rgba(0,0,0,0.8)' }}
                    >
                      <span>Horizontal</span>
                      <span className="font-mono">{settings.modelPosX.toFixed(2)}</span>
                    </div>
                    <input
                      type="range"
                      min="-1.4"
                      max="1.4"
                      step="0.05"
                      value={settings.modelPosX}
                      onChange={(e) =>
                        onUpdateSettings({ modelPosX: parseFloat(e.target.value) })
                      }
                      className="w-full accent-white cursor-pointer"
                    />
                  </div>

                  <div className="flex flex-col gap-0.5">
                    <div
                      className="flex justify-between text-[11px] text-white/90"
                      style={{ textShadow: '0 1px 4px rgba(0,0,0,0.8)' }}
                    >
                      <span>Vertical</span>
                      <span className="font-mono">{settings.modelPosY.toFixed(2)}</span>
                    </div>
                    <input
                      type="range"
                      min="-1.4"
                      max="1.4"
                      step="0.05"
                      value={settings.modelPosY}
                      onChange={(e) =>
                        onUpdateSettings({ modelPosY: parseFloat(e.target.value) })
                      }
                      className="w-full accent-white cursor-pointer"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="flex-1 flex flex-col gap-0.5">
                    <div
                      className="flex justify-between text-[11px] text-white/90"
                      style={{ textShadow: '0 1px 4px rgba(0,0,0,0.8)' }}
                    >
                      <span>Speed</span>
                      <span className="font-mono">
                        {settings.animationSpeed.toFixed(1)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0.2"
                      max="2.2"
                      step="0.1"
                      value={settings.animationSpeed}
                      onChange={(e) =>
                        onUpdateSettings({ animationSpeed: parseFloat(e.target.value) })
                      }
                      className="w-full accent-white cursor-pointer"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ autoRotate: !settings.autoRotate })}
                    className={`shrink-0 min-h-[32px] px-3 rounded-xl border text-[11px] font-medium transition-colors ${
                      settings.autoRotate
                        ? 'border-white/75 bg-white/14 text-white'
                        : 'border-white/20 bg-transparent text-white/80'
                    }`}
                    style={{ textShadow: '0 1px 4px rgba(0,0,0,0.8)' }}
                  >
                    Rotate: {settings.autoRotate ? 'On' : 'Off'}
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {/* Dynamic Transparent Primary Button: "Set Maya" / "Set NYX" */}
        <div className="px-3.5 py-2.5 border-t border-white/12">
          <button
            type="button"
            onClick={onOpenApplyModal}
            className="w-full min-h-[46px] rounded-2xl bg-white/12 hover:bg-white/20 active:scale-[0.99] border border-white/45 text-white font-semibold text-sm tracking-wide flex items-center justify-center transition-all"
            style={{ textShadow: '0 1px 6px rgba(0,0,0,0.85)' }}
          >
            Set {activeModelName}
          </button>
        </div>
      </div>
    </div>
  );
};
