import { WallpaperPreset } from '../types';
import lotusSanctuaryImg from '../assets/images/wallpaper_lotus_sanctuary_1796633826190.jpg';
import riderLauncherIconImg from '../assets/images/rider_launcher_icon_1796633828057.jpg';

export const DEFAULT_WALLPAPER: WallpaperPreset = {
  id: 'lotus-sanctuary',
  name: 'Lotus Sanctuary',
  subtitle: 'Default celestial background',
  type: 'image',
  value: lotusSanctuaryImg,
};

export const WALLPAPER_PRESETS: WallpaperPreset[] = [DEFAULT_WALLPAPER];

export const LAUNCHER_ICON_URL = riderLauncherIconImg;
