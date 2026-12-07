import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig, type Plugin} from 'vite';

interface DiscoveredGlb {
  id: string;
  name: string;
  fileName: string;
  url: string;
  source: 'root' | 'public';
  sizeBytes: number;
}

const CHARACTER_DISPLAY_NAMES: Record<string, string> = {
  'hero_guinevere_lotus_lobby.glb': 'Maya',
  'hero_vexana_old_model_lobby.glb': 'NYX',
};

function formatGlbDisplayName(fileName: string): string {
  const mapped = CHARACTER_DISPLAY_NAMES[fileName.toLowerCase()];
  if (mapped) return mapped;
  const base = fileName.replace(/\.glb$/i, '');
  const cleaned = base
    .replace(/^hero_/i, '')
    .replace(/_lobby$/i, '')
    .replace(/[_-]+/g, ' ')
    .trim();
  return cleaned
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function scanGlbModels(rootDir: string): DiscoveredGlb[] {
  const seen = new Set<string>();
  const models: DiscoveredGlb[] = [];

  const scanDir = (dirPath: string, source: 'root' | 'public') => {
    if (!fs.existsSync(dirPath)) return;
    const entries = fs.readdirSync(dirPath, {withFileTypes: true});
    for (const entry of entries) {
      if (!entry.isFile() || !entry.name.toLowerCase().endsWith('.glb')) continue;
      if (seen.has(entry.name)) continue;
      seen.add(entry.name);
      const fullPath = path.join(dirPath, entry.name);
      const stat = fs.statSync(fullPath);
      models.push({
        id: `glb:${entry.name}`,
        name: formatGlbDisplayName(entry.name),
        fileName: entry.name,
        url: `/${encodeURIComponent(entry.name)}`,
        source,
        sizeBytes: stat.size,
      });
    }
  };

  scanDir(path.resolve(rootDir, 'public'), 'public');
  scanDir(rootDir, 'root');
  return models.sort((a, b) => a.name.localeCompare(b.name));
}

function discoverGlbModelsPlugin(rootDir: string): Plugin {
  const virtualModuleId = 'virtual:glb-models';
  const resolvedVirtualModuleId = '\0' + virtualModuleId;

  return {
    name: 'discover-glb-models',
    resolveId(id) {
      if (id === virtualModuleId) {
        return resolvedVirtualModuleId;
      }
      return null;
    },
    load(id) {
      if (id === resolvedVirtualModuleId) {
        const models = scanGlbModels(rootDir);
        return `export const DISCOVERED_GLB_MODELS = ${JSON.stringify(models)};`;
      }
      return null;
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const reqPath = (req.url || '').split('?')[0];
        if (!reqPath.toLowerCase().endsWith('.glb')) {
          return next();
        }
        const decodedName = path.basename(decodeURIComponent(reqPath));
        const rootFile = path.resolve(rootDir, decodedName);
        if (fs.existsSync(rootFile) && fs.statSync(rootFile).isFile()) {
          const stat = fs.statSync(rootFile);
          res.setHeader('Content-Type', 'model/gltf-binary');
          res.setHeader('Content-Length', String(stat.size));
          res.setHeader('Cache-Control', 'public, max-age=3600');
          fs.createReadStream(rootFile).pipe(res);
          return;
        }
        return next();
      });
    },
    closeBundle(error?: Error): void {
      if (error) return;
      const distDir = path.resolve(rootDir, 'dist');
      if (!fs.existsSync(distDir)) return;
      const models = scanGlbModels(rootDir);
      for (const model of models) {
        if (model.source === 'root') {
          const srcFile = path.resolve(rootDir, model.fileName);
          const destFile = path.resolve(distDir, model.fileName);
          if (fs.existsSync(srcFile)) {
            fs.copyFileSync(srcFile, destFile);
          }
        }
      }
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      discoverGlbModelsPlugin(__dirname),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
