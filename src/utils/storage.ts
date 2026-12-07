const DB_NAME = 'rider_launcher_assets_db';
const DB_VERSION = 1;
const STORE_WALLPAPER = 'wallpapers';
const STORE_GLB = 'custom_glb_models';

export interface StoredCustomGlb {
  id: string;
  name: string;
  fileName: string;
  sizeBytes: number;
  buffer: ArrayBuffer;
  addedAt: number;
}

function openAssetsDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_WALLPAPER)) {
        db.createObjectStore(STORE_WALLPAPER);
      }
      if (!db.objectStoreNames.contains(STORE_GLB)) {
        db.createObjectStore(STORE_GLB, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveCustomWallpaper(dataUrl: string | null): Promise<void> {
  try {
    const db = await openAssetsDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_WALLPAPER, 'readwrite');
      const store = tx.objectStore(STORE_WALLPAPER);
      if (dataUrl) {
        store.put(dataUrl, 'active_wallpaper');
      } else {
        store.delete('active_wallpaper');
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Fallback gracefully if IndexedDB is unavailable
  }
}

export async function loadCustomWallpaper(): Promise<string | null> {
  try {
    const db = await openAssetsDb();
    const result = await new Promise<string | null>((resolve, reject) => {
      const tx = db.transaction(STORE_WALLPAPER, 'readonly');
      const req = tx.objectStore(STORE_WALLPAPER).get('active_wallpaper');
      req.onsuccess = () => resolve(typeof req.result === 'string' ? req.result : null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return result;
  } catch {
    return null;
  }
}

export async function saveCustomGlbModel(record: StoredCustomGlb): Promise<void> {
  try {
    const db = await openAssetsDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_GLB, 'readwrite');
      tx.objectStore(STORE_GLB).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export async function loadCustomGlbModels(): Promise<StoredCustomGlb[]> {
  try {
    const db = await openAssetsDb();
    const items = await new Promise<StoredCustomGlb[]>((resolve, reject) => {
      const tx = db.transaction(STORE_GLB, 'readonly');
      const req = tx.objectStore(STORE_GLB).getAll();
      req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return items.sort((a, b) => b.addedAt - a.addedAt);
  } catch {
    return [];
  }
}

export async function deleteCustomGlbModel(id: string): Promise<void> {
  try {
    const db = await openAssetsDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_GLB, 'readwrite');
      tx.objectStore(STORE_GLB).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore storage errors cleanly
  }
}
