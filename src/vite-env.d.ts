/// <reference types="vite/client" />

declare module 'virtual:glb-models' {
  export interface DiscoveredGlbModel {
    id: string;
    name: string;
    fileName: string;
    url: string;
    source: 'root' | 'public';
    sizeBytes: number;
  }

  export const DISCOVERED_GLB_MODELS: DiscoveredGlbModel[];
}
