/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ThemePermissions } from '../types';

export type PermissionContextReason = 'gallery' | 'glb' | 'apply' | 'review';

interface PermissionPromptModalProps {
  isOpen: boolean;
  reason: PermissionContextReason;
  permissions: ThemePermissions;
  onUpdatePermissions: (patch: Partial<ThemePermissions>) => void;
  onGrantAndContinue: () => void;
  onClose: () => void;
}

export const PermissionPromptModal: React.FC<PermissionPromptModalProps> = ({
  isOpen,
  reason,
  permissions,
  onUpdatePermissions,
  onGrantAndContinue,
  onClose,
}) => {
  if (!isOpen) return null;

  const headingByReason: Record<PermissionContextReason, { title: string; cta: string }> = {
    gallery: {
      title: 'Allow Gallery Access',
      cta: 'Grant & Open Gallery',
    },
    glb: {
      title: 'Allow Storage Access',
      cta: 'Grant & Continue',
    },
    apply: {
      title: 'Allow 3D Live Wallpaper Permissions',
      cta: 'Grant All & Continue',
    },
    review: {
      title: 'Permissions',
      cta: 'Grant All',
    },
  };

  const copy = headingByReason[reason];

  const rows: { key: keyof ThemePermissions; title: string }[] = [
    { key: 'wallpaper', title: 'Wallpaper Access' },
    { key: 'storageMedia', title: 'Gallery & Storage' },
    { key: 'overlayService', title: 'Interactive Touch' },
  ];

  const allGranted =
    permissions.wallpaper && permissions.storageMedia && permissions.overlayService;

  return (
    <div className="absolute inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-black/15">
      <div className="w-full max-w-sm rounded-3xl bg-white/[0.06] border border-white/25 overflow-hidden flex flex-col">
        {/* Minimal Header */}
        <div className="flex items-center justify-between gap-2 px-5 py-3.5 border-b border-white/15">
          <h2
            className="font-semibold text-sm text-white truncate"
            style={{ textShadow: '0 1px 6px rgba(0,0,0,0.85)' }}
          >
            {copy.title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[32px] min-w-[32px] rounded-xl bg-transparent hover:bg-white/10 text-white/80 hover:text-white text-base leading-none flex items-center justify-center transition-colors"
            aria-label="Close"
          >
            ×
          </button>
        </div>

        {/* Clean Text-Only Transparent Permission Rows */}
        <div className="p-4 flex flex-col gap-2.5">
          {rows.map((row) => {
            const granted = permissions[row.key];
            return (
              <div
                key={row.key}
                className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-transparent border border-white/20"
              >
                <span
                  className="text-sm font-medium text-white"
                  style={{ textShadow: '0 1px 5px rgba(0,0,0,0.85)' }}
                >
                  {row.title}
                </span>
                <button
                  type="button"
                  onClick={() => onUpdatePermissions({ [row.key]: !granted })}
                  className={`min-h-[32px] px-3.5 rounded-xl border text-xs font-medium transition-colors ${
                    granted
                      ? 'border-white/75 bg-white/18 text-white'
                      : 'border-white/30 bg-transparent text-white/85 hover:bg-white/10 hover:text-white'
                  }`}
                  style={{ textShadow: '0 1px 4px rgba(0,0,0,0.8)' }}
                >
                  {granted ? 'Allowed' : 'Allow'}
                </button>
              </div>
            );
          })}
        </div>

        {/* Minimal Transparent Actions */}
        <div className="px-4 pb-4 pt-1 flex flex-col gap-2">
          <button
            type="button"
            onClick={onGrantAndContinue}
            className="w-full min-h-[44px] rounded-2xl bg-white/14 hover:bg-white/22 active:scale-[0.99] border border-white/50 text-white font-semibold text-sm transition-all"
            style={{ textShadow: '0 1px 6px rgba(0,0,0,0.85)' }}
          >
            {allGranted && reason === 'review' ? 'Done' : copy.cta}
          </button>

          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[36px] rounded-xl bg-transparent hover:bg-white/10 text-white/80 hover:text-white text-xs font-medium transition-colors"
            style={{ textShadow: '0 1px 4px rgba(0,0,0,0.8)' }}
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};
