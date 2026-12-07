export interface CharacterModelEntry {
  id: string;
  name: string;
  fileName: string;
  url: string;
  source: 'root' | 'public' | 'uploaded';
  sizeBytes?: number;
}

export interface WallpaperPreset {
  id: string;
  name: string;
  subtitle: string;
  type: 'image' | 'gradient';
  value: string;
}

export type LightingPreset = 'studio' | 'golden' | 'cyber' | 'moonlight';

export type WallpaperTarget = 'home' | 'lock' | 'both';

export interface ThemePermissions {
  wallpaper: boolean;
  storageMedia: boolean;
  overlayService: boolean;
}

export interface ThemeSettings {
  activeModel: string;
  animationSpeed: number;
  isPlayingAnimation: boolean;
  activeAnimationClip: string;
  tapToAnimate: boolean;
  autoRotate: boolean;
  modelScale: number;
  modelPosX: number;
  modelPosY: number;
  lightingPreset: LightingPreset;
  lightBrightness: number;
  wallpaperId: string;
  wallpaperDim: number;
  deviceFrame: boolean;
  appliedTarget: WallpaperTarget | null;
  appliedAt: string | null;
}
