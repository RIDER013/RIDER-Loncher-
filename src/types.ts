export interface AppItem {
  id: string;
  name: string;
  packageName: string;
  category: 'productivity' | 'media' | 'utilities' | 'social' | 'system';
  iconType: string; // lucide icon name or emoji/color
  color: string;
  badge?: number;
  isCustom?: boolean;
}

export type BackgroundModelType = 'tech-ring' | 'planet' | 'crystals' | 'cyber-grid';

export interface LauncherSettings {
  enable3dBackground: boolean;
  activeModel: BackgroundModelType;
  animationSpeed: number;
  wireframe: boolean;
  particleCount: number;
  gridRows: number;
  gridCols: number;
  iconSize: 'small' | 'medium' | 'large';
  showDock: boolean;
  deviceFrame: boolean;
}

export interface WeatherInfo {
  temp: number;
  condition: string;
  location: string;
  high: number;
  low: number;
}
