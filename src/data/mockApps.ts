import { AppItem } from '../types';

export const INITIAL_INSTALLED_APPS: AppItem[] = [
  { id: 'phone', name: 'Phone', packageName: 'com.android.dialer', category: 'system', iconType: 'Phone', color: 'bg-emerald-500' },
  { id: 'messages', name: 'Messages', packageName: 'com.google.android.apps.messaging', category: 'social', iconType: 'MessageSquare', color: 'bg-blue-500', badge: 3 },
  { id: 'chrome', name: 'Chrome', packageName: 'com.android.chrome', category: 'utilities', iconType: 'Globe', color: 'bg-amber-500' },
  { id: 'camera', name: 'Camera', packageName: 'com.android.camera', category: 'system', iconType: 'Camera', color: 'bg-slate-700' },
  
  // Row 1 Home
  { id: 'youtube', name: 'YouTube', packageName: 'com.google.android.youtube', category: 'media', iconType: 'Youtube', color: 'bg-red-600', badge: 1 },
  { id: 'spotify', name: 'Spotify', packageName: 'com.spotify.music', category: 'media', iconType: 'Music', color: 'bg-emerald-600' },
  { id: 'maps', name: 'Maps', packageName: 'com.google.android.apps.maps', category: 'utilities', iconType: 'MapPin', color: 'bg-emerald-500' },
  { id: 'photos', name: 'Photos', packageName: 'com.google.android.apps.photos', category: 'media', iconType: 'Image', color: 'bg-blue-600' },

  // Row 2 Home
  { id: 'whatsapp', name: 'WhatsApp', packageName: 'com.whatsapp', category: 'social', iconType: 'MessageCircle', color: 'bg-emerald-500', badge: 5 },
  { id: 'discord', name: 'Discord', packageName: 'com.discord', category: 'social', iconType: 'Hash', color: 'bg-indigo-600' },
  { id: 'github', name: 'GitHub', packageName: 'com.github.android', category: 'productivity', iconType: 'GitBranch', color: 'bg-zinc-800' },
  { id: 'figma', name: 'Figma', packageName: 'com.figma.mirror', category: 'productivity', iconType: 'PenTool', color: 'bg-purple-600' },

  // Row 3 Home
  { id: 'netflix', name: 'Netflix', packageName: 'com.netflix.mediaclient', category: 'media', iconType: 'Tv', color: 'bg-red-700' },
  { id: 'settings', name: 'Settings', packageName: 'com.android.settings', category: 'system', iconType: 'Settings', color: 'bg-slate-600' },
  { id: 'playstore', name: 'Play Store', packageName: 'com.android.vending', category: 'system', iconType: 'ShoppingBag', color: 'bg-blue-600' },
  { id: 'calculator', name: 'Calculator', packageName: 'com.android.calculator2', category: 'utilities', iconType: 'Calculator', color: 'bg-orange-600' },

  // Drawer Apps
  { id: 'notes', name: 'Keep Notes', packageName: 'com.google.android.keep', category: 'productivity', iconType: 'FileText', color: 'bg-amber-400' },
  { id: 'clock', name: 'Clock', packageName: 'com.android.deskclock', category: 'utilities', iconType: 'Clock', color: 'bg-cyan-600' },
  { id: 'weather', name: 'Weather', packageName: 'com.google.android.apps.weather', category: 'utilities', iconType: 'CloudSun', color: 'bg-sky-500' },
  { id: 'telegram', name: 'Telegram', packageName: 'org.telegram.messenger', category: 'social', iconType: 'Send', color: 'bg-sky-600', badge: 2 },
  { id: 'reddit', name: 'Reddit', packageName: 'com.reddit.frontpage', category: 'social', iconType: 'MessageSquareCode', color: 'bg-orange-500' },
  { id: 'twitch', name: 'Twitch', packageName: 'tv.twitch.android.app', category: 'media', iconType: 'Video', color: 'bg-purple-700' },
  { id: 'gmail', name: 'Gmail', packageName: 'com.google.android.gm', category: 'productivity', iconType: 'Mail', color: 'bg-red-500', badge: 12 },
  { id: 'calendar', name: 'Calendar', packageName: 'com.google.android.calendar', category: 'productivity', iconType: 'Calendar', color: 'bg-blue-500' }
];
