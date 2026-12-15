/**
 * Extracts a clean URL from raw text, share-sheet text, or pasted <iframe> embed HTML.
 */
function normalizeInputUrl(rawInput) {
  const trimmed = (rawInput || '').trim();
  if (!trimmed) return '';

  // Support pasting full <iframe src="..."> embed snippets
  const iframeSrcMatch = trimmed.match(/<iframe[^>]+src=["']([^"']+)["']/i);
  const candidate = iframeSrcMatch ? iframeSrcMatch[1].trim() : trimmed;

  // Support share text containing a URL (e.g. "Title https://youtu.be/...")
  const urlInTextMatch = candidate.match(/https?:\/\/[^\s"'<>]+/i);
  if (urlInTextMatch) return urlInTextMatch[0];

  // Support URLs copied without protocol (e.g. "youtu.be/..." or "www.youtube.com/...")
  if (/^(?:www\.|m\.|music\.)?(?:youtube\.com|youtube-nocookie\.com|youtu\.be|vimeo\.com)\//i.test(candidate)) {
    return `https://${candidate}`;
  }

  return candidate;
}

/**
 * Extracts a YouTube video ID or playlist ID from any standard YouTube link format:
 * watch?v=, youtu.be/, shorts/, live/, embed/, v/, e/, m.youtube, music.youtube, nocookie, attribution_link, playlist?list=
 */
function parseYouTubeUrl(url) {
  if (!/(?:youtube\.com|youtube-nocookie\.com|youtu\.be)/i.test(url)) {
    return null;
  }

  // Handle encoded attribution_link URLs
  let workingUrl = url;
  if (/attribution_link/i.test(workingUrl)) {
    try {
      const parsed = new URL(workingUrl);
      const innerU = parsed.searchParams.get('u');
      if (innerU) {
        workingUrl = `https://www.youtube.com${decodeURIComponent(innerU)}`;
      }
    } catch {
      // ignore malformed URL
    }
  }

  // Match any 11-character video ID in path or query
  const idMatch = workingUrl.match(
    /(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/|embed\/|v\/|e\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/i
  );
  if (idMatch && idMatch[1]) {
    const id = idMatch[1];
    return {
      mediaType: 'youtube',
      url,
      embedUrl: `https://www.youtube.com/embed/${id}?autoplay=1&mute=1&loop=1&playlist=${id}&controls=0&rel=0&playsinline=1&iv_load_policy=3`,
      name: `YouTube (${id})`
    };
  }

  // Match playlist-only links (e.g. youtube.com/playlist?list=PL...)
  const listMatch = workingUrl.match(/[?&]list=([a-zA-Z0-9_-]+)/i);
  if (listMatch && listMatch[1]) {
    const listId = listMatch[1];
    return {
      mediaType: 'youtube',
      url,
      embedUrl: `https://www.youtube.com/embed/videoseries?list=${listId}&autoplay=1&mute=1&loop=1&controls=0&rel=0&playsinline=1`,
      name: `YouTube Playlist`
    };
  }

  return null;
}

/**
 * Detects media type and embed URLs from uploaded filenames or pasted internet links
 * (direct images, direct videos, YouTube links, Vimeo links).
 */
export function parseExternalMediaUrl(rawUrl, preferredType = 'auto') {
  const url = normalizeInputUrl(rawUrl);
  if (!url) return { mediaType: 'none', url: '', embedUrl: '', name: '' };

  // Always check YouTube & Vimeo first so choosing "Video URL" for a YouTube link still embeds properly
  const youtube = parseYouTubeUrl(url);
  if (youtube) return youtube;

  const vimeoMatch = url.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
  if (vimeoMatch && vimeoMatch[1]) {
    const id = vimeoMatch[1];
    return {
      mediaType: 'vimeo',
      url,
      embedUrl: `https://player.vimeo.com/video/${id}?autoplay=1&muted=1&loop=1&background=1`,
      name: `Vimeo (${id})`
    };
  }

  if (preferredType === 'image' || preferredType === 'video') {
    return {
      mediaType: preferredType,
      url,
      embedUrl: url,
      name: extractUrlLabel(url, preferredType === 'video' ? 'External Video' : 'External Image')
    };
  }

  // Direct video file URLs
  const isDirectVideo = /\.(mp4|webm|mov|ogg|ogv|m4v)($|\?)/i.test(url) || url.startsWith('data:video/');
  if (isDirectVideo) {
    return {
      mediaType: 'video',
      url,
      embedUrl: url,
      name: extractUrlLabel(url, 'External Video')
    };
  }

  return {
    mediaType: 'image',
    url,
    embedUrl: url,
    name: extractUrlLabel(url, 'External Image')
  };
}

function extractUrlLabel(url, fallback) {
  try {
    const parsed = new URL(url);
    const tail = parsed.pathname.split('/').filter(Boolean).pop();
    return tail || parsed.hostname || fallback;
  } catch {
    return url.split('/').pop() || fallback;
  }
}
