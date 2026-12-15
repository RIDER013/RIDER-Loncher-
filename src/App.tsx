/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DISCOVERED_GLB_MODELS } from 'virtual:glb-models';
import {
  CharacterModelEntry,
  OutfitThemeId,
  ShoesStyleId,
  StandingPoseId,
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
import { ThreeBackground, ThreeBackgroundHandle } from './components/ThreeBackground';
import { ThemeControlPanel } from './components/ThemeControlPanel';
import {
  applyThemeWallpaper,
  loadNativeLiveConfig,
  readNativeLiveConfigSync,
} from './native/wallpaperBridge';
import { ChevronLeft, Monitor, Smartphone } from 'lucide-react';

const PREFERRED_DEFAULT_GLB = 'glb:hero_guinevere_lotus_lobby.glb';

const CHARACTER_NAMES: Record<string, string> = {
  'hero_guinevere_lotus_lobby.glb': 'Maya',
};

const ROOT_GLB_MODELS: CharacterModelEntry[] = (() => {
  const discovered: CharacterModelEntry[] = DISCOVERED_GLB_MODELS
    .filter((m) => !m.fileName.toLowerCase().includes('vexana'))
    .map((m) => ({
      id: m.id,
      name: 'Maya',
      fileName: m.fileName,
      url: m.url,
      source: m.source,
      sizeBytes: m.sizeBytes,
    }));
  return discovered;
})();

const DEFAULT_MODEL_ID =
  ROOT_GLB_MODELS.find((m) => m.id === PREFERRED_DEFAULT_GLB)?.id ??
  ROOT_GLB_MODELS[0]?.id ??
  PREFERRED_DEFAULT_GLB;

function resolveModelId(candidate: string | null | undefined): string | null {
  if (!candidate) return null;
  const trimmed = candidate.trim();
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();

  const match = ROOT_GLB_MODELS.find(
    (m) =>
      m.id.toLowerCase() === lower ||
      m.fileName.toLowerCase() === lower ||
      m.name.toLowerCase() === lower
  );
  if (match) return match.id;
  if (trimmed.startsWith('glb:') || trimmed.startsWith('upload:')) {
    return trimmed;
  }
  return null;
}

const VALID_POSES: readonly StandingPoseId[] = ['default', 'simple', 'hand_on_hip', 'crossed_arms'];
const VALID_OUTFITS: readonly OutfitThemeId[] = [
  'lotus_princess',
  'royal_crimson',
];
const VALID_SHOES: readonly ShoesStyleId[] = [
  'classic_gold',
  'neon_cyber',
  'crystal_white',
  'obsidian_black',
];

function normalizeStandingPose(_val: unknown): StandingPoseId {
  return 'default';
}

function normalizeOutfitTheme(val: unknown): OutfitThemeId {
  if (typeof val === 'string') {
    if ((VALID_OUTFITS as readonly string[]).includes(val)) return val as OutfitThemeId;
  }
  return 'lotus_princess';
}

function normalizeShoesStyle(val: unknown): ShoesStyleId {
  if (typeof val === 'string') {
    if (val === 'cyber_boots') return 'neon_cyber';
    if (val === 'combat_boots') return 'obsidian_black';
    if (val === 'white_sneakers') return 'crystal_white';
    if ((VALID_SHOES as readonly string[]).includes(val)) return val as ShoesStyleId;
  }
  return 'classic_gold';
}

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
  standingPose: 'default',
  outfitTheme: 'lotus_princess',
  shoesStyle: 'classic_gold',
  wallpaperId: DEFAULT_WALLPAPER.id,
  wallpaperDim: 0.1,
  deviceFrame: true,
  appliedTarget: null,
  appliedAt: null,
};

const PREVIEW_TARGETS: { id: WallpaperTarget; label: string }[] = [
  { id: 'lock', label: 'Lock' },
  { id: 'home', label: 'Home' },
  { id: 'both', label: 'Both' },
];

export default function App() {
  const { isLiveWallpaperMode, urlModelParam } = useMemo(() => {
    if (typeof window === 'undefined') {
      return { isLiveWallpaperMode: false, urlModelParam: null as string | null };
    }
    const params = new URLSearchParams(window.location.search);
    const wallpaperMode =
      params.get('wallpaperMode') === '1' || params.get('liveWallpaper') === '1';
    return {
      isLiveWallpaperMode: wallpaperMode,
      urlModelParam: params.get('model'),
    };
  }, []);

  const [settings, setSettings] = useState<ThemeSettings>(() => {
    let base: ThemeSettings = { ...DEFAULT_SETTINGS };

    try {
      const saved = localStorage.getItem('rider_3d_theme_settings');
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<ThemeSettings>;
        base = { ...base, ...parsed };
      }
    } catch {
      // Ignore storage read errors
    }

    if (isLiveWallpaperMode) {
      const { config } = readNativeLiveConfigSync();
      if (config) {
        const nativeModel =
          resolveModelId(config.activeModel) ??
          resolveModelId(config.activeModelFileName) ??
          resolveModelId(config.activeModelName);
        base = {
          ...base,
          activeModel: nativeModel ?? base.activeModel,
          wallpaperId: config.wallpaperId ?? base.wallpaperId,
          wallpaperDim: config.wallpaperDim ?? base.wallpaperDim,
          modelScale: config.modelScale ?? base.modelScale,
          modelPosX: config.modelPosX ?? base.modelPosX,
          modelPosY: config.modelPosY ?? base.modelPosY,
          lightingPreset: config.lightingPreset ?? base.lightingPreset,
          lightBrightness: config.lightBrightness ?? base.lightBrightness,
          standingPose: config.standingPose ?? base.standingPose,
          outfitTheme: config.outfitTheme ?? base.outfitTheme,
          shoesStyle: config.shoesStyle ?? base.shoesStyle,
          animationSpeed: config.animationSpeed ?? base.animationSpeed,
          autoRotate: config.autoRotate ?? base.autoRotate,
          activeAnimationClip: config.activeAnimationClip ?? base.activeAnimationClip,
        };
      }

      const queryModel = resolveModelId(urlModelParam);
      if (queryModel) {
        base.activeModel = queryModel;
      }
    }

    if (
      !base.activeModel ||
      (!base.activeModel.startsWith('glb:') && !base.activeModel.startsWith('upload:'))
    ) {
      base.activeModel = DEFAULT_MODEL_ID;
      base.activeAnimationClip = '';
    }
    if (base.wallpaperId !== DEFAULT_WALLPAPER.id && base.wallpaperId !== 'custom') {
      base.wallpaperId = DEFAULT_WALLPAPER.id;
    }
    base.standingPose = normalizeStandingPose(base.standingPose);
    base.outfitTheme = normalizeOutfitTheme(base.outfitTheme);
    base.shoesStyle = normalizeShoesStyle(base.shoesStyle);
    base.isPlayingAnimation = true;
    base.tapToAnimate = true;
    return base;
  });

  const [uploadedGlbs, setUploadedGlbs] = useState<CharacterModelEntry[]>([]);
  const [customWallpaperUrl, setCustomWallpaperUrl] = useState<string | null>(() => {
    if (isLiveWallpaperMode) {
      return readNativeLiveConfigSync().customWallpaperDataUrl;
    }
    return null;
  });
  const [reset3dSignal, setReset3dSignal] = useState(0);
  const [isWavingHi, setIsWavingHi] = useState(false);

  const [viewMode, setViewMode] = useState<'customize' | 'preview'>('customize');
  const [selectedTarget, setSelectedTarget] = useState<WallpaperTarget>('both');
  const [isApplying, setIsApplying] = useState(false);
  const [applyFeedback, setApplyFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);

  const galleryInputRef = useRef<HTMLInputElement>(null);
  const threeRef = useRef<ThreeBackgroundHandle>(null);
  const objectUrlsRef = useRef<string[]>([]);

  useEffect(() => {
    if (isLiveWallpaperMode) return;
    try {
      localStorage.setItem('rider_3d_theme_settings', JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors
    }
  }, [settings, isLiveWallpaperMode]);

  useEffect(() => {
    let active = true;

    const hydrate = async () => {
      if (isLiveWallpaperMode) {
        const { config, customWallpaperDataUrl } = await loadNativeLiveConfig();
        if (!active) return;
        if (config) {
          const nativeModel =
            resolveModelId(config.activeModel) ??
            resolveModelId(config.activeModelFileName) ??
            resolveModelId(config.activeModelName);
          setSettings((prev) => ({
            ...prev,
            activeModel: nativeModel ?? prev.activeModel,
            wallpaperId: config.wallpaperId ?? prev.wallpaperId,
            wallpaperDim: config.wallpaperDim ?? prev.wallpaperDim,
            modelScale: config.modelScale ?? prev.modelScale,
            modelPosX: config.modelPosX ?? prev.modelPosX,
            modelPosY: config.modelPosY ?? prev.modelPosY,
            lightingPreset: config.lightingPreset ?? prev.lightingPreset,
            lightBrightness: config.lightBrightness ?? prev.lightBrightness,
            standingPose: normalizeStandingPose(config.standingPose ?? prev.standingPose),
            outfitTheme: normalizeOutfitTheme(config.outfitTheme ?? prev.outfitTheme),
            shoesStyle: normalizeShoesStyle(config.shoesStyle ?? prev.shoesStyle),
            animationSpeed: config.animationSpeed ?? prev.animationSpeed,
            autoRotate: config.autoRotate ?? prev.autoRotate,
            activeAnimationClip: config.activeAnimationClip ?? prev.activeAnimationClip,
            isPlayingAnimation: true,
            tapToAnimate: true,
          }));
        }
        if (customWallpaperDataUrl) {
          setCustomWallpaperUrl(customWallpaperDataUrl);
          return;
        }
        if (config && config.wallpaperId !== 'custom') {
          setCustomWallpaperUrl(null);
          return;
        }
      }

      const dataUrl = await loadCustomWallpaper();
      if (active && dataUrl) {
        setCustomWallpaperUrl(dataUrl);
      }
    };

    void hydrate();

    // Allow Android LiveWallpaperService to push fresh settings without reloading
    const onNativeConfigUpdate = () => {
      if (isLiveWallpaperMode) {
        void hydrate();
      }
    };
    window.addEventListener('rider-live-config-update', onNativeConfigUpdate);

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
      window.removeEventListener('rider-live-config-update', onNativeConfigUpdate);
      for (const url of objectUrlsRef.current) {
        URL.revokeObjectURL(url);
      }
      objectUrlsRef.current = [];
    };
  }, [isLiveWallpaperMode]);

  const allGlbModels = useMemo<CharacterModelEntry[]>(() => {
    return [...ROOT_GLB_MODELS, ...uploadedGlbs];
  }, [uploadedGlbs]);

  const activeModelEntry = useMemo(() => {
    return allGlbModels.find((m) => m.id === settings.activeModel) ?? allGlbModels[0];
  }, [allGlbModels, settings.activeModel]);

  const activeModelName = activeModelEntry?.name ?? 'Maya';

  const activeWallpaperSrc =
    settings.wallpaperId === 'custom' && customWallpaperUrl
      ? customWallpaperUrl
      : DEFAULT_WALLPAPER.value;

  const updateSettings = useCallback((patch: Partial<ThemeSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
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

  // Direct native file/gallery trigger — zero fake permission modals
  const handleRequestGalleryPick = useCallback(() => {
    galleryInputRef.current?.click();
  }, []);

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

  const handleUploadGlb = useCallback(async (file: File) => {
    try {
      const buffer = await file.arrayBuffer();
      const id = `upload:${Date.now()}:${file.name}`;
      const record = {
        id,
        name: file.name.replace(/\.[^/.]+$/, ''),
        fileName: file.name,
        sizeBytes: file.size,
        buffer,
        addedAt: Date.now(),
      };
      await saveCustomGlbModel(record);
      const blob = new Blob([buffer], { type: 'model/gltf-binary' });
      const url = URL.createObjectURL(blob);
      objectUrlsRef.current.push(url);

      const newEntry: CharacterModelEntry = {
        id,
        name: record.name,
        fileName: file.name,
        url,
        source: 'uploaded',
        sizeBytes: file.size,
      };

      setUploadedGlbs((prev) => [newEntry, ...prev]);
      setSettings((prev) => ({
        ...prev,
        activeModel: id,
        activeAnimationClip: '',
        isPlayingAnimation: true,
      }));
      setUploadNotice(`Successfully loaded character ${file.name}`);
      setTimeout(() => setUploadNotice(null), 3000);
    } catch {
      setUploadNotice('Failed to load .glb character model');
      setTimeout(() => setUploadNotice(null), 3000);
    }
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
      standingPose: 'default',
      animationSpeed: 1.0,
      autoRotate: false,
    });
    setReset3dSignal((n) => n + 1);
  }, [updateSettings]);

  const handleTriggerWaveHi = useCallback(() => {
    threeRef.current?.triggerWaveHi();
  }, []);

  const handleEnterPreview = useCallback(() => {
    setApplyFeedback(null);
    setSelectedTarget(settings.appliedTarget ?? 'both');
    setViewMode('preview');
  }, [settings.appliedTarget]);

  const handleExitPreview = useCallback(() => {
    if (isApplying) return;
    setApplyFeedback(null);
    setViewMode('customize');
  }, [isApplying]);

  const handleConfirmDone = useCallback(async () => {
    if (isApplying) return;
    setIsApplying(true);
    setApplyFeedback(null);

    try {
      const threeCanvas = threeRef.current?.captureCanvas() ?? null;
      const result = await applyThemeWallpaper({
        target: selectedTarget,
        settings,
        activeModelName,
        activeModelFileName: activeModelEntry?.fileName ?? 'hero_guinevere_lotus_lobby.glb',
        wallpaperSrc: activeWallpaperSrc,
        customWallpaperUrl,
        threeCanvas,
      });

      updateSettings({
        appliedTarget: selectedTarget,
        appliedAt: new Date().toISOString(),
      });

      setApplyFeedback({ type: 'success', text: result.message });
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'Could not apply wallpaper. Please try again.';
      setApplyFeedback({ type: 'error', text: message });
    } finally {
      setIsApplying(false);
    }
  }, [
    isApplying,
    selectedTarget,
    settings,
    activeModelName,
    activeModelEntry,
    activeWallpaperSrc,
    customWallpaperUrl,
    updateSettings,
  ]);

  // Headless Live Wallpaper surface rendered inside Android WallpaperService
  if (isLiveWallpaperMode) {
    return (
      <div className="w-screen h-screen bg-slate-950 overflow-hidden select-none relative">
        <WallpaperLayer
          wallpaperId={settings.wallpaperId}
          customWallpaperUrl={customWallpaperUrl}
          dimOpacity={settings.wallpaperDim}
        />
        <ThreeBackground
          ref={threeRef}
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
          standingPose={settings.standingPose}
          outfitTheme={settings.outfitTheme}
          shoesStyle={settings.shoesStyle}
          resetSignal={reset3dSignal}
          triggerActionSignal={0}
          onAnimationsLoaded={handleAnimationsLoaded}
        />
      </div>
    );
  }

  return (
    <div className="w-screen h-screen bg-slate-950 flex flex-col items-center justify-center overflow-hidden font-sans select-none relative">
      {/* Direct native file/gallery input */}
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        onChange={handleGalleryInputChange}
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
          ref={threeRef}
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
          standingPose={settings.standingPose}
          outfitTheme={settings.outfitTheme}
          shoesStyle={settings.shoesStyle}
          resetSignal={reset3dSignal}
          triggerActionSignal={0}
          onAnimationsLoaded={handleAnimationsLoaded}
          onWaveHiStateChange={setIsWavingHi}
        />

        {/* LAYER 3: Interactive Overlay (Customize Mode OR Full-Screen Preview Mode) */}
        <div className="relative z-20 w-full h-full flex flex-col justify-between pointer-events-none">
          {/* Top Action Zone */}
          <div className="w-full px-4 pt-4 flex items-center justify-between">
            {viewMode === 'preview' ? (
              <button
                type="button"
                onClick={handleExitPreview}
                disabled={isApplying}
                className="pointer-events-auto min-h-[44px] px-3.5 rounded-2xl bg-transparent hover:bg-white/12 active:scale-[0.98] border border-white/35 text-white text-xs font-medium tracking-wide flex items-center gap-1 whitespace-nowrap shrink-0 transition-all disabled:opacity-50"
                style={{ textShadow: '0 1px 6px rgba(0,0,0,0.85)' }}
                aria-label="Back to customization"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Back</span>
              </button>
            ) : (
              <a
                href="https://youtube.com/@me_rider_07_yt?si=FgAGA7V6oI4ScnY0"
                target="_blank"
                rel="noopener noreferrer"
                className="pointer-events-auto flex items-center gap-2 py-1 px-1 rounded-xl hover:bg-white/10 transition-all group"
              >
                <img
                  src={LAUNCHER_ICON_URL}
                  alt="RIDER"
                  className="w-7 h-7 rounded-xl object-cover shadow-md border border-white/20 group-hover:scale-105 transition-transform"
                />
                <span
                  className="text-sm font-bold tracking-wider text-white animate-pulse"
                  style={{
                    textShadow: '2px 2px 8px rgba(56, 189, 248, 1), 0 0 18px rgba(56, 189, 248, 0.85), 0 2px 4px rgba(0, 0, 0, 0.9)',
                  }}
                >
                  尺丨ᗪ乇尺
                </span>
              </a>
            )}

            {viewMode === 'customize' && (
              <button
                type="button"
                onClick={handleEnterPreview}
                className="pointer-events-auto min-h-[44px] px-5 rounded-2xl bg-white/12 hover:bg-white/20 active:scale-[0.98] border border-white/55 text-white font-semibold text-sm tracking-wide flex items-center justify-center whitespace-nowrap shrink-0 transition-all"
                style={{ textShadow: '0 1px 6px rgba(0,0,0,0.85)' }}
              >
                Set {activeModelName}
              </button>
            )}
          </div>

          {/* Bottom Zone: Customization Panel OR Full-Screen Preview Lock / Home / Both + Done */}
          {viewMode === 'customize' ? (
            <ThemeControlPanel
              settings={settings}
              onUpdateSettings={updateSettings}
              glbModels={allGlbModels}
              customWallpaperUrl={customWallpaperUrl}
              uploadNotice={uploadNotice}
              onDeleteCustomGlb={handleDeleteCustomGlb}
              onRequestGalleryPick={handleRequestGalleryPick}
              onClearCustomWallpaper={handleClearCustomWallpaper}
              onResetPose={handleResetPose}
              onTriggerWaveHi={handleTriggerWaveHi}
              isWavingHi={isWavingHi}
              onUploadGlb={handleUploadGlb}
            />
          ) : (
            <div className="pointer-events-auto w-full px-4 pb-6 flex flex-col gap-3">
              {applyFeedback && (
                <div
                  className={`px-3.5 py-2.5 rounded-2xl border bg-transparent text-xs text-center font-medium transition-opacity ${
                    applyFeedback.type === 'error'
                      ? 'border-rose-300/60 text-rose-100'
                      : 'border-white/40 text-white'
                  }`}
                  style={{ textShadow: '0 1px 6px rgba(0,0,0,0.9)' }}
                >
                  {applyFeedback.text}
                </div>
              )}

              <div className="grid grid-cols-3 gap-2.5">
                {PREVIEW_TARGETS.map((option) => {
                  const isSelected = selectedTarget === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      disabled={isApplying}
                      onClick={() => {
                        setSelectedTarget(option.id);
                        setApplyFeedback(null);
                      }}
                      className={`min-h-[46px] px-3 rounded-2xl border text-sm font-medium tracking-wide whitespace-nowrap transition-all ${
                        isSelected
                          ? 'border-white/85 bg-white/16 text-white'
                          : 'border-white/30 bg-transparent text-white/85 hover:border-white/55 hover:text-white'
                      }`}
                      style={{ textShadow: '0 1px 6px rgba(0,0,0,0.85)' }}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                disabled={isApplying}
                onClick={handleConfirmDone}
                className="w-full min-h-[48px] rounded-2xl bg-white/14 hover:bg-white/22 active:scale-[0.99] border border-white/60 text-white font-semibold text-sm tracking-wide flex items-center justify-center transition-all disabled:opacity-60"
                style={{ textShadow: '0 1px 6px rgba(0,0,0,0.85)' }}
              >
                {isApplying ? 'Applying...' : 'Done'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
