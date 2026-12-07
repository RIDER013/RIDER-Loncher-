/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DISCOVERED_GLB_MODELS } from 'virtual:glb-models';
import {
  CharacterModelEntry,
  ThemePermissions,
  ThemeSettings,
  WallpaperTarget,
} from './types';
import { DEFAULT_WALLPAPER, LAUNCHER_ICON_URL } from './data/wallpapers';
import {
  deleteCustomGlbModel,
  loadCustomGlbModels,
  loadCustomWallpaper,
  saveCustomGlbModel,
  saveCustomWallpaper,
} from './utils/storage';
import { WallpaperLayer } from './components/WallpaperLayer';
import { ThreeBackground } from './components/ThreeBackground';
import { ThemeControlPanel } from './components/ThemeControlPanel';
import { ApplyThemeModal } from './components/ApplyThemeModal';
import {
  PermissionContextReason,
  PermissionPromptModal,
} from './components/PermissionPromptModal';
import { Monitor, Smartphone } from 'lucide-react';

const PREFERRED_DEFAULT_GLB = 'glb:hero_guinevere_lotus_lobby.glb';

const CHARACTER_NAMES: Record<string, string> = {
  'hero_guinevere_lotus_lobby.glb': 'Maya',
  'hero_vexana_old_model_lobby.glb': 'NYX',
};

const ROOT_GLB_MODELS: CharacterModelEntry[] = (() => {
  const discovered: CharacterModelEntry[] = DISCOVERED_GLB_MODELS.map((m) => ({
    id: m.id,
    name: CHARACTER_NAMES[m.fileName.toLowerCase()] ?? m.name,
    fileName: m.fileName,
    url: m.url,
    source: m.source,
    sizeBytes: m.sizeBytes,
  }));
  return discovered.sort((a, b) => {
    if (a.id === PREFERRED_DEFAULT_GLB) return -1;
    if (b.id === PREFERRED_DEFAULT_GLB) return 1;
    return a.name.localeCompare(b.name);
  });
})();

const DEFAULT_MODEL_ID =
  ROOT_GLB_MODELS.find((m) => m.id === PREFERRED_DEFAULT_GLB)?.id ??
  ROOT_GLB_MODELS[0]?.id ??
  PREFERRED_DEFAULT_GLB;

const DEFAULT_SETTINGS: ThemeSettings = {
  activeModel: DEFAULT_MODEL_ID,
  animationSpeed: 1.0,
  isPlayingAnimation: true,
  activeAnimationClip: '',
  tapToAnimate: true,
  autoRotate: false,
  modelScale: 1.0,
  modelPosX: 0,
  modelPosY: 0.14,
  lightingPreset: 'studio',
  lightBrightness: 1.0,
  wallpaperId: DEFAULT_WALLPAPER.id,
  wallpaperDim: 0.1,
  deviceFrame: true,
  appliedTarget: null,
  appliedAt: null,
};

const DEFAULT_PERMISSIONS: ThemePermissions = {
  wallpaper: false,
  storageMedia: false,
  overlayService: false,
};

function formatUploadedGlbName(fileName: string): string {
  const base = fileName.replace(/\.(glb|gltf)$/i, '');
  const cleaned = base
    .replace(/^hero_/i, '')
    .replace(/_lobby$/i, '')
    .replace(/[_-]+/g, ' ')
    .trim();
  return (
    cleaned
      .split(/\s+/)
      .filter(Boolean)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ') || 'Custom'
  );
}

export default function App() {
  const [settings, setSettings] = useState<ThemeSettings>(() => {
    try {
      const saved = localStorage.getItem('rider_3d_theme_settings');
      if (!saved) return DEFAULT_SETTINGS;
      const parsed = JSON.parse(saved) as Partial<ThemeSettings>;
      const merged: ThemeSettings = { ...DEFAULT_SETTINGS, ...parsed };
      if (
        !merged.activeModel ||
        (!merged.activeModel.startsWith('glb:') && !merged.activeModel.startsWith('upload:'))
      ) {
        merged.activeModel = DEFAULT_MODEL_ID;
        merged.activeAnimationClip = '';
      }
      if (merged.wallpaperId !== DEFAULT_WALLPAPER.id && merged.wallpaperId !== 'custom') {
        merged.wallpaperId = DEFAULT_WALLPAPER.id;
      }
      merged.isPlayingAnimation = true;
      merged.tapToAnimate = true;
      return merged;
    } catch {
      return DEFAULT_SETTINGS;
    }
  });

  const [permissions, setPermissions] = useState<ThemePermissions>(() => {
    try {
      const saved = localStorage.getItem('rider_3d_theme_permissions_v2');
      return saved
        ? { ...DEFAULT_PERMISSIONS, ...JSON.parse(saved) }
        : DEFAULT_PERMISSIONS;
    } catch {
      return DEFAULT_PERMISSIONS;
    }
  });

  const [uploadedGlbs, setUploadedGlbs] = useState<CharacterModelEntry[]>([]);
  const [customWallpaperUrl, setCustomWallpaperUrl] = useState<string | null>(null);
  const [reset3dSignal, setReset3dSignal] = useState(0);

  const [isApplyModalOpen, setIsApplyModalOpen] = useState(false);
  const [permissionPromptReason, setPermissionPromptReason] =
    useState<PermissionContextReason | null>(null);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);

  const galleryInputRef = useRef<HTMLInputElement>(null);
  const glbInputRef = useRef<HTMLInputElement>(null);
  const objectUrlsRef = useRef<string[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem('rider_3d_theme_settings', JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors
    }
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem('rider_3d_theme_permissions_v2', JSON.stringify(permissions));
    } catch {
      // Ignore storage quota errors
    }
  }, [permissions]);

  useEffect(() => {
    let active = true;

    loadCustomWallpaper().then((dataUrl) => {
      if (active && dataUrl) {
        setCustomWallpaperUrl(dataUrl);
      }
    });

    loadCustomGlbModels().then((records) => {
      if (!active) return;
      const entries: CharacterModelEntry[] = records.map((rec) => {
        const blob = new Blob([rec.buffer], { type: 'model/gltf-binary' });
        const url = URL.createObjectURL(blob);
        objectUrlsRef.current.push(url);
        return {
          id: rec.id,
          name: rec.name,
          fileName: rec.fileName,
          url,
          source: 'uploaded',
          sizeBytes: rec.sizeBytes,
        };
      });
      setUploadedGlbs(entries);
    });

    return () => {
      active = false;
      for (const url of objectUrlsRef.current) {
        URL.revokeObjectURL(url);
      }
      objectUrlsRef.current = [];
    };
  }, []);

  const allGlbModels = useMemo<CharacterModelEntry[]>(() => {
    return [...ROOT_GLB_MODELS, ...uploadedGlbs];
  }, [uploadedGlbs]);

  const activeModelName = useMemo(() => {
    const glb = allGlbModels.find((m) => m.id === settings.activeModel) ?? allGlbModels[0];
    return glb?.name ?? 'Maya';
  }, [allGlbModels, settings.activeModel]);

  const updateSettings = useCallback((patch: Partial<ThemeSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const updatePermissions = useCallback((patch: Partial<ThemePermissions>) => {
    setPermissions((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleAnimationsLoaded = useCallback((clipNames: string[], defaultClip: string) => {
    if (defaultClip) {
      setSettings((prev) =>
        prev.activeAnimationClip && clipNames.includes(prev.activeAnimationClip)
          ? prev
          : { ...prev, activeAnimationClip: defaultClip }
      );
    }
  }, []);

  const handleRequestGalleryPick = useCallback(() => {
    if (!permissions.storageMedia) {
      setPermissionPromptReason('gallery');
      return;
    }
    galleryInputRef.current?.click();
  }, [permissions.storageMedia]);

  const handleRequestGlbPick = useCallback(() => {
    if (!permissions.storageMedia) {
      setPermissionPromptReason('glb');
      return;
    }
    glbInputRef.current?.click();
  }, [permissions.storageMedia]);

  const handleRequestApplyModal = useCallback(() => {
    if (!permissions.wallpaper || !permissions.storageMedia || !permissions.overlayService) {
      setPermissionPromptReason('apply');
      return;
    }
    setIsApplyModalOpen(true);
  }, [permissions]);

  const handleGrantAndContinue = useCallback(() => {
    const reason = permissionPromptReason;
    setPermissions({
      wallpaper: true,
      storageMedia: true,
      overlayService: true,
    });
    setPermissionPromptReason(null);

    if (reason === 'gallery') {
      galleryInputRef.current?.click();
    } else if (reason === 'glb') {
      glbInputRef.current?.click();
    } else if (reason === 'apply') {
      setIsApplyModalOpen(true);
    }
  }, [permissionPromptReason]);

  const handleGlbInputChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      if (!file.name.toLowerCase().endsWith('.glb') && !file.name.toLowerCase().endsWith('.gltf')) {
        setUploadNotice('Please select a valid .glb or .gltf file.');
        return;
      }
      try {
        setUploadNotice('Loading character...');
        const buffer = await file.arrayBuffer();
        const id = `upload:${Date.now()}-${file.name}`;
        const name = formatUploadedGlbName(file.name);
        const blob = new Blob([buffer], { type: 'model/gltf-binary' });
        const url = URL.createObjectURL(blob);
        objectUrlsRef.current.push(url);

        const entry: CharacterModelEntry = {
          id,
          name,
          fileName: file.name,
          url,
          source: 'uploaded',
          sizeBytes: file.size,
        };

        await saveCustomGlbModel({
          id,
          name,
          fileName: file.name,
          sizeBytes: file.size,
          buffer,
          addedAt: Date.now(),
        });

        setUploadedGlbs((prev) => [entry, ...prev]);
        setSettings((prev) => ({
          ...prev,
          activeModel: id,
          activeAnimationClip: '',
          isPlayingAnimation: true,
        }));
        setUploadNotice(null);
      } catch {
        setUploadNotice('Could not read the selected file.');
      }
    },
    []
  );

  const handleGalleryInputChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      if (!file.type.startsWith('image/')) {
        setUploadNotice('Please choose an image from your gallery.');
        return;
      }
      try {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () =>
            typeof reader.result === 'string'
              ? resolve(reader.result)
              : reject(new Error('Invalid image'));
          reader.onerror = () => reject(reader.error);
          reader.readAsDataURL(file);
        });
        await saveCustomWallpaper(dataUrl);
        setCustomWallpaperUrl(dataUrl);
        setSettings((prev) => ({ ...prev, wallpaperId: 'custom' }));
        setUploadNotice(null);
      } catch {
        setUploadNotice('Could not load the selected gallery photo.');
      }
    },
    []
  );

  const handleDeleteCustomGlb = useCallback((id: string) => {
    setUploadedGlbs((prev) => {
      const target = prev.find((m) => m.id === id);
      if (target) {
        URL.revokeObjectURL(target.url);
      }
      return prev.filter((m) => m.id !== id);
    });
    void deleteCustomGlbModel(id);
    setSettings((prev) =>
      prev.activeModel === id
        ? { ...prev, activeModel: DEFAULT_MODEL_ID, activeAnimationClip: '' }
        : prev
    );
  }, []);

  const handleClearCustomWallpaper = useCallback(() => {
    void saveCustomWallpaper(null);
    setCustomWallpaperUrl(null);
    setUploadNotice(null);
    setSettings((prev) =>
      prev.wallpaperId === 'custom'
        ? { ...prev, wallpaperId: DEFAULT_WALLPAPER.id }
        : prev
    );
  }, []);

  const handleResetPose = useCallback(() => {
    updateSettings({
      modelScale: 1.0,
      modelPosX: 0,
      modelPosY: 0.14,
      lightingPreset: 'studio',
      lightBrightness: 1.0,
      animationSpeed: 1.0,
      autoRotate: false,
    });
    setReset3dSignal((n) => n + 1);
  }, [updateSettings]);

  const handleConfirmApply = useCallback(
    (target: WallpaperTarget) => {
      updateSettings({
        appliedTarget: target,
        appliedAt: new Date().toISOString(),
      });
    },
    [updateSettings]
  );

  return (
    <div className="w-screen h-screen bg-slate-950 flex flex-col items-center justify-center overflow-hidden font-sans select-none relative">
      {/* Hidden native file inputs for Phone Gallery & Custom .glb */}
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        onChange={handleGalleryInputChange}
        className="hidden"
      />
      <input
        ref={glbInputRef}
        type="file"
        accept=".glb,.gltf"
        onChange={handleGlbInputChange}
        className="hidden"
      />

      {/* Desktop Preview Mode Toggle (outside phone frame on large screens only) */}
      <div className="absolute top-4 left-4 z-30 hidden md:flex items-center gap-2 bg-slate-950/75 px-3 py-1.5 rounded-2xl border border-white/12 text-white">
        <img
          src={LAUNCHER_ICON_URL}
          alt="RIDER"
          className="w-5 h-5 rounded-md object-cover"
        />
        <button
          type="button"
          onClick={() => updateSettings({ deviceFrame: !settings.deviceFrame })}
          className="flex items-center gap-1.5 px-2 py-1 rounded-xl hover:bg-white/10 text-xs font-medium transition-colors"
        >
          {settings.deviceFrame ? (
            <Monitor className="w-3.5 h-3.5 text-white/80" />
          ) : (
            <Smartphone className="w-3.5 h-3.5 text-white/80" />
          )}
          <span>{settings.deviceFrame ? 'Fullscreen' : 'Phone Frame'}</span>
        </button>
      </div>

      {/* Main Live Wallpaper Preview Canvas */}
      <div
        className={`relative flex flex-col overflow-hidden transition-all duration-300 ${
          settings.deviceFrame
            ? 'w-full h-full md:max-w-[420px] md:max-h-[880px] md:rounded-[44px] md:border-[3px] md:border-slate-700/80 md:shadow-[0_24px_70px_-15px_rgba(0,0,0,0.65)] bg-slate-950'
            : 'w-full h-full bg-slate-950'
        }`}
      >
        {/* LAYER 1: Default Lotus Sanctuary or Phone Gallery Wallpaper */}
        <WallpaperLayer
          wallpaperId={settings.wallpaperId}
          customWallpaperUrl={customWallpaperUrl}
          dimOpacity={settings.wallpaperDim}
        />

        {/* LAYER 2: Full-Screen Touchable 3D Character (.glb) */}
        <ThreeBackground
          activeModelId={settings.activeModel}
          availableGlbModels={allGlbModels}
          animationSpeed={settings.animationSpeed}
          isPlayingAnimation={true}
          activeAnimationClip={settings.activeAnimationClip}
          tapToAnimate={true}
          autoRotate={settings.autoRotate}
          modelScale={settings.modelScale}
          modelPosX={settings.modelPosX}
          modelPosY={settings.modelPosY}
          lightingPreset={settings.lightingPreset}
          lightBrightness={settings.lightBrightness}
          resetSignal={reset3dSignal}
          triggerActionSignal={0}
          onAnimationsLoaded={handleAnimationsLoaded}
        />

        {/* LAYER 3: Clean Bottom-Only Transparent Controls (No Top Header Bar) */}
        <div className="relative z-20 w-full h-full flex flex-col justify-end pointer-events-none">
          <ThemeControlPanel
            settings={settings}
            activeModelName={activeModelName}
            onUpdateSettings={updateSettings}
            glbModels={allGlbModels}
            customWallpaperUrl={customWallpaperUrl}
            uploadNotice={uploadNotice}
            onRequestGlbPick={handleRequestGlbPick}
            onDeleteCustomGlb={handleDeleteCustomGlb}
            onRequestGalleryPick={handleRequestGalleryPick}
            onClearCustomWallpaper={handleClearCustomWallpaper}
            onResetPose={handleResetPose}
            onOpenApplyModal={handleRequestApplyModal}
          />
        </div>

        {/* Permission Check / One-Tap Grant Modal before Gallery or Set */}
        <PermissionPromptModal
          isOpen={permissionPromptReason !== null}
          reason={permissionPromptReason ?? 'review'}
          permissions={permissions}
          onUpdatePermissions={updatePermissions}
          onGrantAndContinue={handleGrantAndContinue}
          onClose={() => setPermissionPromptReason(null)}
        />

        {/* Apply 3D Theme / Set Live Wallpaper Modal */}
        <ApplyThemeModal
          isOpen={isApplyModalOpen}
          onClose={() => setIsApplyModalOpen(false)}
          settings={settings}
          activeModelName={activeModelName}
          permissions={permissions}
          onUpdatePermissions={updatePermissions}
          onConfirmApply={handleConfirmApply}
        />
      </div>
    </div>
  );
}
