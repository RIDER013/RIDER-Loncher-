/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Capacitor, registerPlugin } from '@capacitor/core';
import { ThemeSettings, WallpaperTarget } from '../types';

export interface LiveThemePayload {
  activeModel: string;
  activeModelName: string;
  activeModelFileName: string;
  wallpaperId: string;
  wallpaperDim: number;
  modelScale: number;
  modelPosX: number;
  modelPosY: number;
  lightingPreset: ThemeSettings['lightingPreset'];
  lightBrightness: number;
  standingPose?: ThemeSettings['standingPose'];
  outfitTheme?: ThemeSettings['outfitTheme'];
  shoesStyle?: ThemeSettings['shoesStyle'];
  animationSpeed: number;
  autoRotate: boolean;
  activeAnimationClip: string;
  target: WallpaperTarget;
}

interface RiderWallpaperPlugin {
  saveThemeConfig(options: {
    configJson: string;
    activeModel?: string;
    activeModelName?: string;
    activeModelFileName?: string;
    wallpaperId?: string;
    customWallpaperBase64?: string;
    previewImageBase64?: string;
  }): Promise<{ saved: boolean }>;
  setStaticWallpaper(options: {
    target: WallpaperTarget;
    imageBase64: string;
  }): Promise<{ applied: boolean; target: WallpaperTarget }>;
  openLiveWallpaperSetter(options: {
    target: WallpaperTarget;
    configJson: string;
    activeModel?: string;
    activeModelName?: string;
    activeModelFileName?: string;
    wallpaperId?: string;
    customWallpaperBase64?: string;
    previewImageBase64?: string;
  }): Promise<{ launched: boolean; target: WallpaperTarget }>;
  loadThemeConfig(): Promise<{
    configJson?: string;
    customWallpaperBase64?: string;
  }>;
  speakGreeting(): Promise<{ spoken: boolean }>;
}

interface RiderNativeBridgeInterface {
  getConfigJson?: () => string;
  getCustomWallpaperDataUrl?: () => string;
}

const RiderWallpaper = registerPlugin<RiderWallpaperPlugin>('RiderWallpaper');

declare global {
  interface Window {
    __RIDER_LIVE_CONFIG__?: Partial<LiveThemePayload>;
    __RIDER_LIVE_WALLPAPER__?: string;
    RiderNativeBridge?: RiderNativeBridgeInterface;
  }
}

export function isNativeAndroid(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

function stripDataUrlPrefix(dataUrl: string | null | undefined): string | undefined {
  if (!dataUrl) return undefined;
  const commaIdx = dataUrl.indexOf(',');
  return commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

/**
 * Composites the active background wallpaper, vignette, user dim scrim, and the
 * live 3D WebGL canvas into a single crisp frame for fallback startup display.
 */
export async function composeWallpaperFrame(options: {
  wallpaperSrc: string;
  dimOpacity: number;
  threeCanvas: HTMLCanvasElement | null;
}): Promise<string> {
  const { wallpaperSrc, dimOpacity, threeCanvas } = options;

  const srcW =
    threeCanvas?.width ||
    Math.round(window.innerWidth * Math.min(window.devicePixelRatio || 1, 2));
  const srcH =
    threeCanvas?.height ||
    Math.round(window.innerHeight * Math.min(window.devicePixelRatio || 1, 2));

  const maxDim = 1440;
  const scale = Math.min(1, maxDim / Math.max(srcW, srcH, 1));
  const outW = Math.max(360, Math.round(srcW * scale));
  const outH = Math.max(640, Math.round(srcH * scale));

  const outCanvas = document.createElement('canvas');
  outCanvas.width = outW;
  outCanvas.height = outH;

  const ctx = outCanvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not create composition canvas.');
  }

  ctx.fillStyle = '#020617';
  ctx.fillRect(0, 0, outW, outH);

  try {
    const bgImg = await loadImage(wallpaperSrc);
    const imgRatio = bgImg.naturalWidth / Math.max(bgImg.naturalHeight, 1);
    const canvasRatio = outW / outH;

    let drawW = outW;
    let drawH = outH;
    let offsetX = 0;
    let offsetY = 0;

    if (imgRatio > canvasRatio) {
      drawH = outH;
      drawW = outH * imgRatio;
      offsetX = (outW - drawW) / 2;
    } else {
      drawW = outW;
      drawH = outW / imgRatio;
      offsetY = (outH - drawH) / 2;
    }

    ctx.drawImage(bgImg, offsetX, offsetY, drawW, drawH);
  } catch {
    // Keep clean slate fallback if wallpaper fails to decode
  }

  const vignette = ctx.createLinearGradient(0, 0, 0, outH);
  vignette.addColorStop(0, 'rgba(2, 6, 23, 0.45)');
  vignette.addColorStop(0.24, 'rgba(2, 6, 23, 0.06)');
  vignette.addColorStop(0.74, 'rgba(2, 6, 23, 0.08)');
  vignette.addColorStop(1, 'rgba(2, 6, 23, 0.52)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, outW, outH);

  const clampedDim = Math.max(0, Math.min(0.75, dimOpacity));
  if (clampedDim > 0) {
    ctx.fillStyle = `rgba(2, 6, 23, ${clampedDim})`;
    ctx.fillRect(0, 0, outW, outH);
  }

  if (threeCanvas && threeCanvas.width > 0 && threeCanvas.height > 0) {
    ctx.drawImage(threeCanvas, 0, 0, outW, outH);
  }

  return outCanvas.toDataURL('image/jpeg', 0.92);
}

export interface ApplyWallpaperResult {
  mode: 'native-live' | 'web-preview';
  message: string;
}

/**
 * Persists the complete 3D character, gallery wallpaper, pose, and lighting
 * configuration into native SharedPreferences via WallpaperPlugin, then launches
 * Android's real Live Wallpaper chooser (ACTION_CHANGE_LIVE_WALLPAPER) pointing
 * directly to LiveWallpaperService for Lock, Home, or Both.
 */
export async function applyThemeWallpaper(options: {
  target: WallpaperTarget;
  settings: ThemeSettings;
  activeModelName: string;
  activeModelFileName: string;
  wallpaperSrc: string;
  customWallpaperUrl: string | null;
  threeCanvas: HTMLCanvasElement | null;
}): Promise<ApplyWallpaperResult> {
  const {
    target,
    settings,
    activeModelName,
    activeModelFileName,
    wallpaperSrc,
    customWallpaperUrl,
    threeCanvas,
  } = options;

  const payload: LiveThemePayload = {
    activeModel: settings.activeModel,
    activeModelName,
    activeModelFileName,
    wallpaperId: settings.wallpaperId,
    wallpaperDim: settings.wallpaperDim,
    modelScale: settings.modelScale,
    modelPosX: settings.modelPosX,
    modelPosY: settings.modelPosY,
    lightingPreset: settings.lightingPreset,
    lightBrightness: settings.lightBrightness,
    standingPose: settings.standingPose,
    outfitTheme: settings.outfitTheme,
    shoesStyle: settings.shoesStyle,
    animationSpeed: settings.animationSpeed,
    autoRotate: settings.autoRotate,
    activeAnimationClip: settings.activeAnimationClip,
    target,
  };

  const configJson = JSON.stringify(payload);

  // Also keep localStorage immediately synchronized for https://localhost/?wallpaperMode=1
  try {
    localStorage.setItem('rider_3d_theme_settings', JSON.stringify({
      ...settings,
      appliedTarget: target,
      appliedAt: new Date().toISOString(),
    }));
  } catch {
    // Ignore storage quota errors
  }

  let previewImageBase64: string | undefined;
  try {
    const frameDataUrl = await composeWallpaperFrame({
      wallpaperSrc,
      dimOpacity: settings.wallpaperDim,
      threeCanvas,
    });
    previewImageBase64 = stripDataUrlPrefix(frameDataUrl);
  } catch {
    previewImageBase64 = undefined;
  }

  const customWallpaperBase64 =
    settings.wallpaperId === 'custom' && customWallpaperUrl
      ? stripDataUrlPrefix(customWallpaperUrl)
      : undefined;

  if (!isNativeAndroid()) {
    const label =
      target === 'lock'
        ? 'Lock screen'
        : target === 'home'
        ? 'Home screen'
        : 'Home & Lock screen';
    return {
      mode: 'web-preview',
      message: `${activeModelName} saved for ${label}. Install the Android APK to apply as a live 3D wallpaper.`,
    };
  }

  // 1. Save full config + custom gallery photo into native SharedPreferences FIRST
  await RiderWallpaper.saveThemeConfig({
    configJson,
    activeModel: settings.activeModel,
    activeModelName,
    activeModelFileName,
    wallpaperId: settings.wallpaperId,
    customWallpaperBase64,
    previewImageBase64,
  });

  // 2. Launch Android's native Live Wallpaper preview/setter pointing to LiveWallpaperService
  await RiderWallpaper.openLiveWallpaperSetter({
    target,
    configJson,
    activeModel: settings.activeModel,
    activeModelName,
    activeModelFileName,
    wallpaperId: settings.wallpaperId,
    customWallpaperBase64,
    previewImageBase64,
  });

  return {
    mode: 'native-live',
    message: `Tap "Set wallpaper" in Android preview to apply live 3D ${activeModelName}.`,
  };
}

/**
 * Synchronously reads injected native Android SharedPreferences config when running
 * inside LiveWallpaperService's WebView (?wallpaperMode=1).
 */
export function readNativeLiveConfigSync(): {
  config: Partial<LiveThemePayload> | null;
  customWallpaperDataUrl: string | null;
} {
  if (typeof window === 'undefined') {
    return { config: null, customWallpaperDataUrl: null };
  }

  let config: Partial<LiveThemePayload> | null = window.__RIDER_LIVE_CONFIG__ ?? null;
  let customWallpaperDataUrl: string | null = window.__RIDER_LIVE_WALLPAPER__ ?? null;

  try {
    if (!config && window.RiderNativeBridge?.getConfigJson) {
      const raw = window.RiderNativeBridge.getConfigJson();
      if (raw && raw.trim().startsWith('{')) {
        config = JSON.parse(raw) as Partial<LiveThemePayload>;
      }
    }
  } catch {
    // Ignore malformed JSON
  }

  try {
    if (!customWallpaperDataUrl && window.RiderNativeBridge?.getCustomWallpaperDataUrl) {
      const dataUrl = window.RiderNativeBridge.getCustomWallpaperDataUrl();
      if (dataUrl && dataUrl.startsWith('data:image/')) {
        customWallpaperDataUrl = dataUrl;
      }
    }
  } catch {
    // Ignore bridge read failure
  }

  return { config, customWallpaperDataUrl };
}

export async function loadNativeLiveConfig(): Promise<{
  config: Partial<LiveThemePayload> | null;
  customWallpaperDataUrl: string | null;
}> {
  const syncResult = readNativeLiveConfigSync();
  if (syncResult.config || syncResult.customWallpaperDataUrl) {
    return syncResult;
  }

  if (!isNativeAndroid()) {
    return { config: null, customWallpaperDataUrl: null };
  }

  try {
    const res = await RiderWallpaper.loadThemeConfig();
    const config = res.configJson ? (JSON.parse(res.configJson) as Partial<LiveThemePayload>) : null;
    const customWallpaperDataUrl = res.customWallpaperBase64
      ? `data:image/jpeg;base64,${res.customWallpaperBase64}`
      : null;
    return { config, customWallpaperDataUrl };
  } catch {
    return { config: null, customWallpaperDataUrl: null };
  }
}

export async function speakGreetingVoice(): Promise<void> {
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const u = new SpeechSynthesisUtterance('Hii Rider!');
      u.pitch = 1.2;
      u.rate = 0.95;
      window.speechSynthesis.speak(u);
    }
  } catch {}

  if (isNativeAndroid()) {
    try {
      await RiderWallpaper.speakGreeting();
    } catch {}
  }
}
