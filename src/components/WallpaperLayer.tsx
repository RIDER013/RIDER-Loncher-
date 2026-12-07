/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { WALLPAPER_PRESETS } from '../data/wallpapers';

interface WallpaperLayerProps {
  wallpaperId: string;
  customWallpaperUrl: string | null;
  dimOpacity: number;
}

export const WallpaperLayer: React.FC<WallpaperLayerProps> = ({
  wallpaperId,
  customWallpaperUrl,
  dimOpacity,
}) => {
  const activePreset =
    WALLPAPER_PRESETS.find((item) => item.id === wallpaperId) ?? WALLPAPER_PRESETS[0];

  const isCustom = wallpaperId === 'custom' && Boolean(customWallpaperUrl);

  return (
    <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none select-none bg-slate-950">
      {isCustom && customWallpaperUrl ? (
        <img
          src={customWallpaperUrl}
          alt="Custom phone wallpaper"
          className="w-full h-full object-cover object-center transition-opacity duration-500"
          draggable={false}
        />
      ) : activePreset.type === 'image' ? (
        <img
          src={activePreset.value}
          alt={activePreset.name}
          className="w-full h-full object-cover object-center transition-opacity duration-500"
          draggable={false}
        />
      ) : (
        <div
          className="w-full h-full transition-all duration-500"
          style={{ background: activePreset.value }}
        />
      )}

      {/* Subtle atmospheric top/bottom vignette for readable status bar & dock */}
      <div
        className="absolute inset-0 transition-opacity duration-300"
        style={{
          background:
            'linear-gradient(180deg, rgba(2,6,23,0.45) 0%, rgba(2,6,23,0.06) 24%, rgba(2,6,23,0.08) 74%, rgba(2,6,23,0.52) 100%)',
        }}
      />

      {/* User-adjustable dim scrim */}
      <div
        className="absolute inset-0 bg-slate-950 transition-opacity duration-200"
        style={{ opacity: Math.max(0, Math.min(0.75, dimOpacity)) }}
      />
    </div>
  );
};
