/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Capacitor, registerPlugin } from '@capacitor/core';
import { ThemeSettings, WallpaperTarget } from '../types';

export interface LiveThemePayload {
  activeModel: string;
  activeModelFileName: string;
  wallpaperId: string;
  wallpaperDim: number;
  modelScale: number;
  modelPosX: number;
  modelPosY: number;
  lightingPreset: ThemeSettings['lightingPreset'];
  lightBrightness: number;
  animationSpeed: number;
  autoRotate: boolean;
  activeAnimationClip: string;
  target: WallpaperTarget;
}

interface RiderWallpaperPlugin {
  saveThemeConfig(options: {
    configJson: string;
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
    customWallpaperBase64?: string;
    previewImageBase64?: string;
  }): Promise<{ launched: boolean; target: WallpaperTarget }>;
  loadThemeConfig(): Promise<{
    configJson?: string;
    customWallpaperBase64?: string;
  }>;
}

const RiderWallpaper = registerPlugin<RiderWallpaperPlugin>('RiderWallpaper');

declare global {
  interface Window {
    __RIDER_LIVE_CONFIG__?: Partial<LiveThemePayload>;
    __RIDER_LIVE_WALLPAPER__?: string;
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
 * live 3D WebGL canvas into a single crisp frame matching the on-screen preview.
 */
export async function composeWallpaperFrame(options: {
  wallpaperSrc: string;
  dimOpacity: number;
  threeCanvas: HTMLCanvasElement | null;
}): Promise<string> {
  const { wallpaperSrc, dimOpacity, threeCanvas } = options;

  const srcW = threeCanvas?.width || Math.round(window.innerWidth * Math.min(window.devicePixelRatio || 1, 2));
  const srcH = threeCanvas?.height || Math.round(window.innerHeight * Math.min(window.devicePixelRatio || 1, 2));

  // Keep output sharp for phone screens while staying fast over the Capacitor bridge
  const maxDim = 1600;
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

  // 1. Base slate background
  ctx.fillStyle = '#020617';
  ctx.fillRect(0, 0, outW, outH);

  // 2. Draw background wallpaper using object-cover center crop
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

  // 3. Atmospheric top/bottom vignette matching WallpaperLayer
  const vignette = ctx.createLinearGradient(0, 0, 0, outH);
  vignette.addColorStop(0, 'rgba(2, 6, 23, 0.45)');
  vignette.addColorStop(0.24, 'rgba(2, 6, 23, 0.06)');
  vignette.addColorStop(0.74, 'rgba(2, 6, 23, 0.08)');
  vignette.addColorStop(1, 'rgba(2, 6, 23, 0.52)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, outW, outH);

  // 4. User-configured dim scrim
  const clampedDim = Math.max(0, Math.min(0.75, dimOpacity));
  if (clampedDim > 0) {
    ctx.fillStyle = `rgba(2, 6, 23, ${clampedDim})`;
    ctx.fillRect(0, 0, outW, outH);
  }

  // 5. Composite transparent 3D character render on top
  if (threeCanvas && threeCanvas.width > 0 && threeCanvas.height > 0) {
    ctx.drawImage(threeCanvas, 0, 0, outW, outH);
  }

  return outCanvas.toDataURL('image/jpeg', 0.94);
}

export interface ApplyWallpaperResult {
  mode: 'native-lock' | 'native-live' | 'web-preview';
  message: string;
}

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
    activeModelFileName,
    wallpaperId: settings.wallpaperId,
    wallpaperDim: settings.wallpaperDim,
    modelScale: settings.modelScale,
    modelPosX: settings.modelPosX,
    modelPosY: settings.modelPosY,
    lightingPreset: settings.lightingPreset,
    lightBrightness: settings.lightBrightness,
    animationSpeed: settings.animationSpeed,
    autoRotate: settings.autoRotate,
    activeAnimationClip: settings.activeAnimationClip,
    target,
  };

  const configJson = JSON.stringify(payload);
  const frameDataUrl = await composeWallpaperFrame({
    wallpaperSrc,
    dimOpacity: settings.wallpaperDim,
    threeCanvas,
  });
  const previewImageBase64 = stripDataUrlPrefix(frameDataUrl);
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
      message: `${activeModelName} saved for ${label}. Install the Android APK to apply natively.`,
    };
  }

  // Persist active 3D scene settings and fallback snapshot into Android storage
  await RiderWallpaper.saveThemeConfig({
    configJson,
    customWallpaperBase64,
    previewImageBase64,
  });

  // Confirmed Hybrid Behavior:
  // - Lock: Instant high-res 3D render applied directly via WallpaperManager (FLAG_LOCK)
  // - Home / Both: Launch Android's real Live Wallpaper setter targeting LiveWallpaperService
  if (target === 'lock') {
    if (!previewImageBase64) {
      throw new Error('Could not capture 3D frame for Lock screen.');
    }
    await RiderWallpaper.setStaticWallpaper({
      target: 'lock',
      imageBase64: previewImageBase64,
    });
    return {
      mode: 'native-lock',
      message: `${activeModelName} applied to your Lock screen.`,
    };
  }

  await RiderWallpaper.openLiveWallpaperSetter({
    target,
    configJson,
    customWallpaperBase64,
    previewImageBase64,
  });

  return {
    mode: 'native-live',
    message:
      target === 'home'
        ? `Confirm ${activeModelName} in Android Live Wallpaper for your Home screen.`
        : `Confirm ${activeModelName} in Android Live Wallpaper for Home & Lock.`,
  };
}

export async function loadNativeLiveConfig(): Promise<{
  config: Partial<LiveThemePayload> | null;
  customWallpaperDataUrl: string | null;
}> {
  // Prefer direct JS injection when hosted inside Android LiveWallpaperService WebView
  if (typeof window !== 'undefined' && window.__RIDER_LIVE_CONFIG__) {
    return {
      config: window.__RIDER_LIVE_CONFIG__,
      customWallpaperDataUrl: window.__RIDER_LIVE_WALLPAPER__ ?? null,
    };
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
