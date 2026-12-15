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

export type StandingPoseId = 'default' | 'simple' | 'hand_on_hip' | 'crossed_arms';

export type OutfitThemeId = 'lotus_princess' | 'royal_crimson';

export type ShoesStyleId =
  | 'classic_gold'
  | 'neon_cyber'
  | 'crystal_white'
  | 'obsidian_black';

export type WallpaperTarget = 'home' | 'lock' | 'both';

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
  standingPose: StandingPoseId;
  outfitTheme: OutfitThemeId;
  shoesStyle: ShoesStyleId;
  wallpaperId: string;
  wallpaperDim: number;
  deviceFrame: boolean;
  appliedTarget: WallpaperTarget | null;
  appliedAt: string | null;
}
