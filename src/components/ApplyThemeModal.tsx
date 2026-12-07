/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  ThemePermissions,
  ThemeSettings,
  WallpaperTarget,
} from '../types';
import { DEFAULT_WALLPAPER } from '../data/wallpapers';

interface ApplyThemeModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: ThemeSettings;
  activeModelName: string;
  permissions: ThemePermissions;
  onUpdatePermissions: (patch: Partial<ThemePermissions>) => void;
  onConfirmApply: (target: WallpaperTarget) => void;
}

export const ApplyThemeModal: React.FC<ApplyThemeModalProps> = ({
  isOpen,
  onClose,
  settings,
  activeModelName,
  onUpdatePermissions,
  onConfirmApply,
}) => {
  const [selectedTarget, setSelectedTarget] = useState<WallpaperTarget>(
    settings.appliedTarget ?? 'both'
  );
  const [appliedSuccess, setAppliedSuccess] = useState(false);

  if (!isOpen) return null;

  const activeWallpaperLabel =
    settings.wallpaperId === 'custom'
      ? 'Gallery Photo'
      : DEFAULT_WALLPAPER.name;

  const targets: { id: WallpaperTarget; label: string }[] = [
    { id: 'home', label: 'Home' },
    { id: 'lock', label: 'Lock' },
    { id: 'both', label: 'Both' },
  ];

  const handleApply = () => {
    onUpdatePermissions({
      wallpaper: true,
      storageMedia: true,
      overlayService: true,
    });
    onConfirmApply(selectedTarget);
    setAppliedSuccess(true);
  };

  return (
    <div className="absolute inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-black/15">
      <div className="w-full max-w-sm rounded-3xl bg-white/[0.06] border border-white/25 overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-5 py-3.5 border-b border-white/15">
          <h2
            className="font-semibold text-sm text-white"
            style={{ textShadow: '0 1px 6px rgba(0,0,0,0.85)' }}
          >
            Set {activeModelName}
          </h2>
          <button
            type="button"
            onClick={() => {
              setAppliedSuccess(false);
              onClose();
            }}
            className="min-h-[32px] min-w-[32px] rounded-xl bg-transparent hover:bg-white/10 text-white/80 hover:text-white text-base leading-none flex items-center justify-center transition-colors"
            aria-label="Close"
          >
            ×
          </button>
        </div>

        {/* Body */}
        <div className="p-4 flex flex-col gap-3.5">
          {appliedSuccess ? (
            <div className="py-3 flex flex-col items-center text-center gap-3">
              <p
                className="text-base font-semibold text-white"
                style={{ textShadow: '0 1px 6px rgba(0,0,0,0.85)' }}
              >
                {activeModelName} Applied
              </p>
              <p
                className="text-xs text-white/85"
                style={{ textShadow: '0 1px 5px rgba(0,0,0,0.85)' }}
              >
                {activeWallpaperLabel} ·{' '}
                {selectedTarget === 'both'
                  ? 'Home & Lock Screen'
                  : selectedTarget === 'home'
                    ? 'Home Screen'
                    : 'Lock Screen'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setAppliedSuccess(false);
                  onClose();
                }}
                className="w-full min-h-[42px] rounded-2xl bg-white/14 hover:bg-white/22 border border-white/50 text-white font-semibold text-sm transition-colors"
                style={{ textShadow: '0 1px 6px rgba(0,0,0,0.85)' }}
              >
                Done
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-2">
                {targets.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedTarget(t.id)}
                    className={`min-h-[42px] rounded-2xl border text-xs font-medium transition-all ${
                      selectedTarget === t.id
                        ? 'border-white/75 bg-white/16 text-white'
                        : 'border-white/20 bg-transparent text-white/80 hover:border-white/40 hover:text-white'
                    }`}
                    style={{ textShadow: '0 1px 5px rgba(0,0,0,0.85)' }}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleApply}
                className="w-full min-h-[44px] rounded-2xl bg-white/14 hover:bg-white/22 active:scale-[0.99] border border-white/50 text-white font-semibold text-sm transition-all"
                style={{ textShadow: '0 1px 6px rgba(0,0,0,0.85)' }}
              >
                Set {activeModelName}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
