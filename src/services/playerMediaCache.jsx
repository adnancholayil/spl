import React, { useState, useEffect } from 'react';
import { mediaStorage } from './mediaStorage';
import { broadcastBus } from '../utils/broadcastChannel';
import { enhanceStoredPortraitIfLowRes } from '../utils/imageCompressor';

const IDB_PREFIX = 'idb://';
const memoryCache = new Map();
const inFlightCache = new Map();
let batchPreloadPromise = null;

export function isIdbMediaRef(src) {
  return typeof src === 'string' && src.startsWith(IDB_PREFIX);
}

function getIdbKey(src) {
  return src.slice(IDB_PREFIX.length);
}

function isRasterInlineDataUrl(src) {
  return typeof src === 'string' && src.startsWith('data:image') && !src.startsWith('data:image/svg+xml');
}

function storedValueToFastUrl(stored) {
  if (!stored) return '';
  if (stored instanceof Blob) return URL.createObjectURL(stored);
  if (typeof stored !== 'string') return '';

  // Convert large base64 data URLs to lightweight browser blob URLs for fast multi-card decode
  if (stored.startsWith('data:') && stored.includes(';base64,')) {
    try {
      const commaIdx = stored.indexOf(',');
      const header = stored.slice(5, commaIdx);
      const mime = header.split(';')[0] || 'image/webp';
      const bin = atob(stored.slice(commaIdx + 1));
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) {
        bytes[i] = bin.charCodeAt(i);
      }
      return URL.createObjectURL(new Blob([bytes], { type: mime }));
    } catch {
      return stored;
    }
  }
  return stored;
}

/**
 * Batch-loads all stored player portraits from IndexedDB in a single transaction
 * so card grids render instantaneously without sequential DB lookups.
 */
export function preloadAllPlayerMedia() {
  if (typeof window === 'undefined') return Promise.resolve();
  if (batchPreloadPromise) return batchPreloadPromise;

  batchPreloadPromise = mediaStorage
    .getAllByPrefix('player_')
    .then((entries) => {
      for (const [key, value] of entries) {
        if (!memoryCache.has(key)) {
          const url = storedValueToFastUrl(value);
          if (url) memoryCache.set(key, url);
        }
      }
      try {
        window.dispatchEvent(new Event('player-media-preloaded'));
      } catch {}
    })
    .catch(() => {})
    .finally(() => {
      batchPreloadPromise = null;
    });

  return batchPreloadPromise;
}

/**
 * Stores high-resolution player image data URL in IndexedDB + memory cache
 * and returns a compact `idb://...` reference for LocalStorage.
 */
export function savePlayerMediaDataUrl(key, dataUrl) {
  if (!key || !dataUrl) return dataUrl;
  const fastUrl = storedValueToFastUrl(dataUrl);
  memoryCache.set(key, fastUrl || dataUrl);
  mediaStorage.saveMedia(key, dataUrl).then((ok) => {
    if (ok) {
      try {
        broadcastBus.publish('PLAYER_MEDIA_UPDATED', { key });
      } catch {}
    }
  });
  return `${IDB_PREFIX}${key}`;
}

export function getCachedMediaSync(src) {
  if (!src) return '';
  if (isIdbMediaRef(src)) return memoryCache.get(getIdbKey(src)) || '';
  if (isRasterInlineDataUrl(src)) return memoryCache.get(src) || src;
  return src;
}

export async function resolveMediaAsync(src) {
  if (!src) return '';

  if (isIdbMediaRef(src)) {
    const key = getIdbKey(src);
    if (memoryCache.has(key)) return memoryCache.get(key);
    if (inFlightCache.has(key)) return inFlightCache.get(key);

    const promise = (async () => {
      if (batchPreloadPromise) {
        await batchPreloadPromise;
        if (memoryCache.has(key)) return memoryCache.get(key);
      }
      const stored = await mediaStorage.getMedia(key);
      const fastUrl = storedValueToFastUrl(stored);
      if (!fastUrl) return '';

      memoryCache.set(key, fastUrl);
      if (typeof stored === 'string' && (stored.length < 45000 || !stored.startsWith('data:image/webp'))) {
        enhanceStoredPortraitIfLowRes(stored, 820)
          .then((upgraded) => {
            if (upgraded && upgraded !== stored && upgraded.startsWith('data:image/webp')) {
              memoryCache.set(key, storedValueToFastUrl(upgraded));
              mediaStorage.saveMedia(key, upgraded).catch(() => {});
            }
          })
          .catch(() => {});
      }
      return fastUrl;
    })().finally(() => {
      inFlightCache.delete(key);
    });

    inFlightCache.set(key, promise);
    return promise;
  }

  if (isRasterInlineDataUrl(src)) {
    if (memoryCache.has(src)) return memoryCache.get(src);
    const fastUrl = storedValueToFastUrl(src);
    memoryCache.set(src, fastUrl || src);
    return fastUrl || src;
  }

  return src;
}

export function useResolvedMedia(src) {
  const syncCached = getCachedMediaSync(src);
  const [resolvedEntry, setResolvedEntry] = useState(() => ({
    src,
    url: syncCached,
  }));

  useEffect(() => {
    if (!src || (!isIdbMediaRef(src) && !isRasterInlineDataUrl(src))) {
      setResolvedEntry({ src, url: src || '' });
      return;
    }

    let cancelled = false;
    const key = isIdbMediaRef(src) ? getIdbKey(src) : src;

    if (memoryCache.has(key)) {
      setResolvedEntry({ src, url: memoryCache.get(key) });
    } else if (isRasterInlineDataUrl(src)) {
      const fast = storedValueToFastUrl(src);
      memoryCache.set(src, fast || src);
      setResolvedEntry({ src, url: fast || src });
    }

    const load = async () => {
      const value = await resolveMediaAsync(src);
      if (!cancelled && value) setResolvedEntry({ src, url: value });
    };
    if (!memoryCache.has(key)) load();

    const onPreloaded = () => {
      if (!cancelled && memoryCache.has(key)) {
        setResolvedEntry({ src, url: memoryCache.get(key) });
      }
    };
    window.addEventListener('player-media-preloaded', onPreloaded);

    const unsub = isIdbMediaRef(src)
      ? broadcastBus.subscribe((msg) => {
          if (msg?.type === 'PLAYER_MEDIA_UPDATED' && msg?.payload?.key === key) {
            memoryCache.delete(key);
            load();
          }
        })
      : null;

    return () => {
      cancelled = true;
      window.removeEventListener('player-media-preloaded', onPreloaded);
      if (unsub) unsub();
    };
  }, [src]);

  return syncCached || (resolvedEntry.src === src ? resolvedEntry.url : '');
}

export const ResolvedPlayerImage = ({ src, fallbackSrc = '', alt = '', ...props }) => {
  const resolved = useResolvedMedia(src);
  const finalSrc = resolved || (!isIdbMediaRef(src) ? src : '') || fallbackSrc;
  return <img src={finalSrc} alt={alt} {...props} />;
};
