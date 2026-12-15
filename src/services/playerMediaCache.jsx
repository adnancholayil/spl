import React, { useState, useEffect } from 'react';
import { mediaStorage } from './mediaStorage';
import { broadcastBus } from '../utils/broadcastChannel';

const IDB_PREFIX = 'idb://';
const memoryCache = new Map();

export function isIdbMediaRef(src) {
  return typeof src === 'string' && src.startsWith(IDB_PREFIX);
}

function getIdbKey(src) {
  return src.slice(IDB_PREFIX.length);
}

/**
 * Stores high-resolution player image data URL in IndexedDB + memory cache
 * and returns a compact `idb://...` reference for LocalStorage.
 */
export function savePlayerMediaDataUrl(key, dataUrl) {
  if (!key || !dataUrl) return dataUrl;
  memoryCache.set(key, dataUrl);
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
  if (!isIdbMediaRef(src)) return src || '';
  return memoryCache.get(getIdbKey(src)) || '';
}

export async function resolveMediaAsync(src) {
  if (!isIdbMediaRef(src)) return src || '';
  const key = getIdbKey(src);
  if (memoryCache.has(key)) return memoryCache.get(key);

  const stored = await mediaStorage.getMedia(key);
  if (!stored) return '';

  if (typeof stored === 'string') {
    memoryCache.set(key, stored);
    return stored;
  }

  if (stored instanceof Blob) {
    const objectUrl = URL.createObjectURL(stored);
    memoryCache.set(key, objectUrl);
    return objectUrl;
  }

  return '';
}

export function useResolvedMedia(src) {
  const [resolved, setResolved] = useState(() => getCachedMediaSync(src));

  useEffect(() => {
    if (!isIdbMediaRef(src)) {
      setResolved(src || '');
      return;
    }

    let cancelled = false;
    const key = getIdbKey(src);

    const load = async () => {
      const value = await resolveMediaAsync(src);
      if (!cancelled) setResolved(value);
    };
    load();

    const unsub = broadcastBus.subscribe((msg) => {
      if (msg?.type === 'PLAYER_MEDIA_UPDATED' && msg?.payload?.key === key) {
        memoryCache.delete(key);
        load();
      }
    });

    return () => {
      cancelled = true;
      if (unsub) unsub();
    };
  }, [src]);

  return resolved;
}

export const ResolvedPlayerImage = ({ src, fallbackSrc = '', alt = '', ...props }) => {
  const resolved = useResolvedMedia(src);
  const finalSrc = resolved || (!isIdbMediaRef(src) ? src : '') || fallbackSrc;
  return <img src={finalSrc} alt={alt} {...props} />;
};
