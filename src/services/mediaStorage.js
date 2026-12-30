// High-capacity offline media persistence using IndexedDB (for videos and high-res images)
const DB_NAME = 'spl_projector_media_db';
const DB_VERSION = 1;
const STORE_NAME = 'projector_media';

let dbPromise = null;

const getDB = () => {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      dbPromise = null;
      return reject(new Error('IndexedDB is not supported in this environment'));
    }
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onclose = () => { dbPromise = null; };
      resolve(db);
    };
    request.onerror = () => {
      dbPromise = null;
      reject(request.error);
    };
  });
  return dbPromise;
};

export const mediaStorage = {
  async saveMedia(key, fileOrBlob) {
    try {
      const db = await getDB();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const req = store.put(fileOrBlob, key);
        req.onsuccess = () => resolve(true);
        req.onerror = () => reject(req.error);
      });
    } catch (err) {
      console.warn('mediaStorage.saveMedia failed:', err);
      return false;
    }
  },

  async getMedia(key) {
    try {
      const db = await getDB();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(key);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
    } catch (err) {
      console.warn('mediaStorage.getMedia failed:', err);
      return null;
    }
  },

  async deleteMedia(key) {
    try {
      const db = await getDB();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const req = store.delete(key);
        req.onsuccess = () => resolve(true);
        req.onerror = () => reject(requestError(req));
      });
    } catch (err) {
      console.warn('mediaStorage.deleteMedia failed:', err);
      return false;
    }
  },

  async getAllByPrefix(prefix = '') {
    try {
      const db = await getDB();
      return new Promise((resolve) => {
        const results = [];
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.openCursor();
        req.onsuccess = (event) => {
          const cursor = event.target.result;
          if (!cursor) {
            resolve(results);
            return;
          }
          const k = String(cursor.key || '');
          if (!prefix || k.startsWith(prefix)) {
            results.push([k, cursor.value]);
          }
          cursor.continue();
        };
        req.onerror = () => resolve(results);
      });
    } catch {
      return [];
    }
  }
};

function requestError(req) {
  return req?.error || new Error('IndexedDB request failed');
}
