/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  CharacterModelEntry,
  LightingPreset,
  OutfitThemeId,
  ShoesStyleId,
  ThemeSettings,
} from '../types';
import { DEFAULT_WALLPAPER } from '../data/wallpapers';
import { ChevronDown, ChevronUp, Hand } from 'lucide-react';

interface ThemeControlPanelProps {
  settings: ThemeSettings;
  onUpdateSettings: (patch: Partial<ThemeSettings>) => void;
  glbModels: CharacterModelEntry[];
  customWallpaperUrl: string | null;
  uploadNotice: string | null;
  onDeleteCustomGlb: (id: string) => void;
  onRequestGalleryPick: () => void;
  onClearCustomWallpaper: () => void;
  onResetPose: () => void;
  onTriggerWaveHi: () => void;
  isWavingHi: boolean;
  onUploadGlb?: (file: File) => void;
}

type PanelTab = 'character' | 'wallpaper' | 'pose';
type CharacterSubTab = 'outfit' | 'shoes';

const OUTFIT_THEME_OPTIONS: {
  id: OutfitThemeId;
  label: string;
  swatch: string;
}[] = [
  {
    id: 'lotus_princess',
    label: 'Lotus Princess',
    swatch: 'linear-gradient(135deg, #f9a8d4 0%, #fbbf24 100%)',
  },
  {
    id: 'royal_crimson',
    label: 'Royal Crimson',
    swatch: 'linear-gradient(135deg, #881337 0%, #f59e0b 100%)',
  },
];

const SHOES_STYLE_OPTIONS: {
  id: ShoesStyleId;
  label: string;
  swatch: string;
}[] = [
  {
    id: 'classic_gold',
    label: 'Classic Gold Heels',
    swatch: 'linear-gradient(135deg, #fde68a 0%, #d97706 100%)',
  },
  {
    id: 'neon_cyber',
    label: 'Neon Cyber Boots',
    swatch: 'linear-gradient(135deg, #0f172a 0%, #00f0ff 55%, #ff2bd6 100%)',
  },
  {
    id: 'crystal_white',
    label: 'Crystal White',
    swatch: 'linear-gradient(135deg, #ffffff 0%, #bae6fd 100%)',
  },
  {
    id: 'obsidian_black',
    label: 'Obsidian Black',
    swatch: 'linear-gradient(135deg, #09090b 0%, #52525b 100%)',
  },
];


export const ThemeControlPanel: React.FC<ThemeControlPanelProps> = ({
  settings,
  onUpdateSettings,
  glbModels,
  customWallpaperUrl,
  uploadNotice,
  onDeleteCustomGlb,
  onRequestGalleryPick,
  onClearCustomWallpaper,
  onResetPose,
  onTriggerWaveHi,
  isWavingHi,
}) => {
  const [activeTab, setActiveTab] = useState<PanelTab>('character');
  const [characterSubTab, setCharacterSubTab] = useState<CharacterSubTab>('outfit');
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
                { id: 'pose', label: 'Lighting' },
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
          <div className="px-3.5 py-3 max-h-[255px] overflow-y-auto flex flex-col gap-2.5">
            {uploadNotice && (
              <div
                className="px-3 py-1.5 rounded-xl bg-white/8 border border-white/20 text-white text-xs text-center"
                style={{ textShadow: '0 1px 4px rgba(0,0,0,0.75)' }}
              >
                {uploadNotice}
              </div>
            )}

            {/* CHARACTER TAB: Maya + Wave Hi + Pose / Outfit / Shoes / Hair Customization */}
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
                          className="w-full min-h-[38px] px-3 text-xs font-semibold tracking-wide text-center truncate"
                          style={{ textShadow: '0 1px 5px rgba(0,0,0,0.8)' }}
                        >
                          {model.name}
                        </button>

                        {model.source === 'uploaded' && (
                          <button
                            type="button"
                            onClick={() => onDeleteCustomGlb(model.id)}
                            className="absolute right-2 min-h-[24px] min-w-[24px] rounded-lg text-white/75 hover:text-white text-xs font-medium flex items-center justify-center"
                            aria-label={`Remove ${model.name}`}
                          >
                            ×
                          </button>
                        )}
                      </div>
                    );
                  })}

                  <button
                    type="button"
                    onClick={onTriggerWaveHi}
                    className={`min-h-[38px] px-3 rounded-2xl border text-xs font-semibold tracking-wide flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] ${
                      isWavingHi
                        ? 'border-sky-300/85 bg-sky-400/20 text-white'
                        : 'border-white/35 bg-white/8 hover:bg-white/16 hover:border-white/60 text-white'
                    }`}
                    style={{ textShadow: '0 1px 5px rgba(0,0,0,0.8)' }}
                  >
                    <Hand className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">
                      {isWavingHi ? 'Waving Hi...' : 'Wave Hi'}
                    </span>
                  </button>
                </div>

                {/* Compact Customization Category Selector: Outfit / Shoes */}
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: 'outfit', label: 'Outfit' },
                      { id: 'shoes', label: 'Shoes' },
                    ] as const
                  ).map((sub) => {
                    const active = characterSubTab === sub.id;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => setCharacterSubTab(sub.id)}
                        className={`min-h-[30px] rounded-xl text-[11px] font-medium border transition-colors ${
                          active
                            ? 'border-white/70 bg-white/14 text-white'
                            : 'border-white/18 bg-transparent text-white/75 hover:border-white/35 hover:text-white'
                        }`}
                        style={{ textShadow: '0 1px 4px rgba(0,0,0,0.8)' }}
                      >
                        {sub.label}
                      </button>
                    );
                  })}
                </div>

                {/* 1. Outfits / Clothes Themes */}
                {characterSubTab === 'outfit' && (
                  <div className="grid grid-cols-2 gap-1.5">
                    {OUTFIT_THEME_OPTIONS.map((opt) => {
                      const active = settings.outfitTheme === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onUpdateSettings({ outfitTheme: opt.id })}
                          className={`min-h-[40px] px-2.5 py-1.5 rounded-xl border transition-all flex items-center gap-2 ${
                            active
                              ? 'border-white/80 bg-white/14 text-white'
                              : 'border-white/20 bg-transparent text-white/80 hover:border-white/40 hover:text-white'
                          }`}
                          style={{ textShadow: '0 1px 4px rgba(0,0,0,0.85)' }}
                        >
                          <span
                            className="w-4 h-4 rounded-full shrink-0 border border-white/50"
                            style={{ background: opt.swatch }}
                          />
                          <span className="text-[11px] font-semibold leading-tight truncate">
                            {opt.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* 3. Shoes & Footwear Style */}
                {characterSubTab === 'shoes' && (
                  <div className="grid grid-cols-2 gap-1.5">
                    {SHOES_STYLE_OPTIONS.map((opt) => {
                      const active = settings.shoesStyle === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onUpdateSettings({ shoesStyle: opt.id })}
                          className={`min-h-[40px] px-2.5 py-1.5 rounded-xl border transition-all flex items-center gap-2 ${
                            active
                              ? 'border-white/80 bg-white/14 text-white'
                              : 'border-white/20 bg-transparent text-white/80 hover:border-white/40 hover:text-white'
                          }`}
                          style={{ textShadow: '0 1px 4px rgba(0,0,0,0.85)' }}
                        >
                          <span
                            className="w-4 h-4 rounded-full shrink-0 border border-white/50"
                            style={{ background: opt.swatch }}
                          />
                          <span className="text-[11px] font-semibold leading-tight truncate">
                            {opt.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

              </div>
            )}

            {/* WALLPAPER TAB: Single Lotus Sanctuary Default + Phone Gallery Upload */}
            {activeTab === 'wallpaper' && (
              <>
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
                    onClick={onTriggerWaveHi}
                    className={`shrink-0 min-h-[32px] px-2.5 rounded-xl border text-[11px] font-medium flex items-center gap-1 transition-colors active:scale-[0.98] ${
                      isWavingHi
                        ? 'border-sky-300/85 bg-sky-400/20 text-white'
                        : 'border-white/30 bg-white/8 hover:bg-white/14 text-white'
                    }`}
                    style={{ textShadow: '0 1px 4px rgba(0,0,0,0.8)' }}
                  >
                    <Hand className="w-3.5 h-3.5" />
                    <span>Wave Hi</span>
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
