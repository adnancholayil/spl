import React, { useState, useEffect } from 'react';
import { mediaStorage } from './mediaStorage';
import { broadcastBus } from '../utils/broadcastChannel';
import { enhanceStoredPortraitIfLowRes } from '../utils/imageCompressor';

const IDB_PREFIX = 'idb://';
const memoryCache = new Map();

export function isIdbMediaRef(src) {
  return typeof src === 'string' && src.startsWith(IDB_PREFIX);
}

function getIdbKey(src) {
  return src.slice(IDB_PREFIX.length);
}

function isRasterInlineDataUrl(src) {
  return typeof src === 'string' && src.startsWith('data:image') && !src.startsWith('data:image/svg+xml');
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

    const stored = await mediaStorage.getMedia(key);
    if (!stored) return '';

    let rawUrl = '';
    if (typeof stored === 'string') {
      rawUrl = stored;
    } else if (stored instanceof Blob) {
      rawUrl = URL.createObjectURL(stored);
    }
    if (!rawUrl) return '';

    const upgraded = await enhanceStoredPortraitIfLowRes(rawUrl, 820);
    if (upgraded && upgraded !== rawUrl && upgraded.startsWith('data:image/webp')) {
      memoryCache.set(key, upgraded);
      mediaStorage.saveMedia(key, upgraded).catch(() => {});
      return upgraded;
    }

    memoryCache.set(key, rawUrl);
    return rawUrl;
  }

  if (isRasterInlineDataUrl(src)) {
    if (memoryCache.has(src)) return memoryCache.get(src);
    const upgraded = await enhanceStoredPortraitIfLowRes(src, 820);
    memoryCache.set(src, upgraded || src);
    return upgraded || src;
  }

  return src;
}

export function useResolvedMedia(src) {
  const [resolved, setResolved] = useState(() => getCachedMediaSync(src));

  useEffect(() => {
    if (!src || (!isIdbMediaRef(src) && !isRasterInlineDataUrl(src))) {
      setResolved(src || '');
      return;
    }

    let cancelled = false;
    const key = isIdbMediaRef(src) ? getIdbKey(src) : src;

    if (isRasterInlineDataUrl(src)) {
      setResolved(memoryCache.get(src) || src);
    } else if (memoryCache.has(key)) {
      setResolved(memoryCache.get(key));
    }

    const load = async () => {
      const value = await resolveMediaAsync(src);
      if (!cancelled && value) setResolved(value);
    };
    load();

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
