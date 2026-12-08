/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { WallpaperPreset } from '../types';
import riderLauncherIconImg from '../assets/images/rider_launcher_icon_1796633828057.jpg';

export const DEFAULT_WALLPAPER: WallpaperPreset = {
  id: 'pagoda-sanctuary',
  name: 'Pagoda Sanctuary',
  subtitle: 'Japanese moonlit cherry blossom temple',
  type: 'image',
  value: '/assets/aistudio/18cd2aa7176ad38dd50ab15703fb9a1d29f31027af3141fa6e3a6c13de4f954b_715ed0d8.png',
};

export const TWILIGHT_WALLPAPER: WallpaperPreset = {
  id: 'twilight-horizon',
  name: 'Twilight Horizon',
  subtitle: 'Royal indigo & rose-gold gradient',
  type: 'gradient',
  value:
    'radial-gradient(circle at 50% 25%, rgba(226,163,133,0.18) 0%, transparent 65%), linear-gradient(135deg, #07091d 0%, #171235 50%, #291835 100%)',
};

export const WALLPAPER_PRESETS: WallpaperPreset[] = [DEFAULT_WALLPAPER, TWILIGHT_WALLPAPER];

export const LAUNCHER_ICON_URL = riderLauncherIconImg;
