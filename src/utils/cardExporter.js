import { storageService } from '../services/storageService';
import { resolveMediaAsync } from '../services/playerMediaCache.jsx';
import { createZipBlob } from './zipBuilder';

const BLACK_SILHOUETTE_ASSET = '/assets/players/showcase_sahal.webp';

const CARD_W = 320;
const CARD_H = 440;
const EXPORT_SCALE = 3; // 960 x 1320 crisp HD card PNGs

function getCardShapeOffsetY(shape) {
  switch (shape) {
    case 'shield':
      return -7.5;
    case 'classic':
    case 'notched':
      return 10;
    case 'hex':
    case 'cyber':
      return 5;
    case 'eafc24':
    default:
      return 15;
  }
}

function getCardPath2D(shape) {
  let d = 'M 80 15 Q 160 5 240 15 L 305 55 L 305 345 L 160 405 L 15 345 L 15 55 Z';
  if (shape === 'shield') {
    d = 'M 15 15 L 305 15 L 305 280 Q 160 440 15 280 Z';
  } else if (shape === 'classic') {
    d = 'M 35 15 L 285 15 Q 305 15 305 35 L 305 385 Q 305 405 285 405 L 35 405 Q 15 405 15 385 L 15 35 Q 15 15 35 15 Z';
  } else if (shape === 'notched') {
    d = 'M 45 15 L 275 15 L 305 45 L 305 375 L 275 405 L 45 405 L 15 375 L 15 45 Z';
  } else if (shape === 'hex') {
    d = 'M 160 15 L 305 80 L 270 380 L 160 415 L 50 380 L 15 80 Z';
  } else if (shape === 'cyber') {
    d = 'M 60 15 L 260 15 L 305 60 L 305 340 L 160 415 L 15 340 L 15 60 Z';
  }
  return new Path2D(d);
}

function createPatternTile(design) {
  const tile = document.createElement('canvas');
  const pCtx = tile.getContext('2d');

  if (!design || design === 'geometric') {
    tile.width = 60;
    tile.height = 60;
    pCtx.fillStyle = 'rgba(255,255,255,0.03)';
    pCtx.beginPath();
    pCtx.moveTo(30, 0);
    pCtx.lineTo(60, 30);
    pCtx.lineTo(30, 60);
    pCtx.lineTo(0, 30);
    pCtx.closePath();
    pCtx.fill();
    pCtx.fillStyle = 'rgba(0,0,0,0.02)';
    pCtx.beginPath();
    pCtx.moveTo(15, 15);
    pCtx.lineTo(45, 15);
    pCtx.lineTo(30, 45);
    pCtx.closePath();
    pCtx.fill();
    return { tile, rotateDeg: 30, scale: 1 };
  }

  if (design === 'modern') {
    tile.width = 28;
    tile.height = 48;
    pCtx.strokeStyle = 'rgba(255,255,255,0.05)';
    pCtx.lineWidth = 1;
    pCtx.beginPath();
    pCtx.moveTo(14, 0);
    pCtx.lineTo(28, 8);
    pCtx.lineTo(28, 24);
    pCtx.lineTo(14, 32);
    pCtx.lineTo(0, 24);
    pCtx.lineTo(0, 8);
    pCtx.closePath();
    pCtx.moveTo(14, 48);
    pCtx.lineTo(28, 40);
    pCtx.lineTo(28, 24);
    pCtx.lineTo(14, 32);
    pCtx.lineTo(0, 24);
    pCtx.lineTo(0, 40);
    pCtx.closePath();
    pCtx.stroke();
    return { tile, rotateDeg: 0, scale: 0.8 };
  }

  if (design === 'organic') {
    tile.width = 100;
    tile.height = 40;
    pCtx.strokeStyle = 'rgba(255,255,255,0.06)';
    pCtx.lineWidth = 1;
    pCtx.beginPath();
    pCtx.moveTo(0, 20);
    pCtx.quadraticCurveTo(25, 0, 50, 20);
    pCtx.quadraticCurveTo(75, 40, 100, 20);
    pCtx.stroke();
    return { tile, rotateDeg: 15, scale: 1 };
  }

  if (design === 'circuit') {
    tile.width = 60;
    tile.height = 60;
    pCtx.strokeStyle = 'rgba(255,255,255,0.08)';
    pCtx.lineWidth = 1;
    pCtx.beginPath();
    pCtx.moveTo(10, 10);
    pCtx.lineTo(30, 10);
    pCtx.lineTo(40, 20);
    pCtx.lineTo(40, 50);
    pCtx.moveTo(20, 30);
    pCtx.lineTo(50, 30);
    pCtx.stroke();
    pCtx.fillStyle = 'rgba(255,255,255,0.15)';
    for (const [cx, cy] of [[10, 10], [40, 20], [20, 30]]) {
      pCtx.beginPath();
      pCtx.arc(cx, cy, 2, 0, Math.PI * 2);
      pCtx.fill();
    }
    return { tile, rotateDeg: 0, scale: 1 };
  }

  if (design === 'carbon') {
    tile.width = 8;
    tile.height = 8;
    pCtx.fillStyle = 'rgba(255,255,255,0.03)';
    pCtx.fillRect(0, 0, 4, 4);
    pCtx.fillRect(4, 4, 4, 4);
    pCtx.strokeStyle = 'rgba(0,0,0,0.1)';
    pCtx.lineWidth = 0.5;
    pCtx.beginPath();
    pCtx.moveTo(0, 0);
    pCtx.lineTo(4, 4);
    pCtx.moveTo(4, 0);
    pCtx.lineTo(0, 4);
    pCtx.moveTo(4, 4);
    pCtx.lineTo(8, 8);
    pCtx.moveTo(8, 4);
    pCtx.lineTo(4, 8);
    pCtx.stroke();
    return { tile, rotateDeg: 0, scale: 1 };
  }

  if (design === 'halftone') {
    tile.width = 16;
    tile.height = 16;
    pCtx.fillStyle = 'rgba(255,255,255,0.08)';
    pCtx.beginPath();
    pCtx.arc(4, 4, 1.5, 0, Math.PI * 2);
    pCtx.fill();
    pCtx.beginPath();
    pCtx.arc(12, 12, 3, 0, Math.PI * 2);
    pCtx.fill();
    return { tile, rotateDeg: 45, scale: 1 };
  }

  if (design === 'topo') {
    tile.width = 100;
    tile.height = 100;
    pCtx.strokeStyle = 'rgba(255,255,255,0.04)';
    pCtx.lineWidth = 1;
    for (const y of [50, 70, 30]) {
      pCtx.beginPath();
      pCtx.moveTo(0, y);
      pCtx.quadraticCurveTo(25, y - 25, 50, y);
      pCtx.quadraticCurveTo(75, y + 25, 100, y);
      pCtx.stroke();
    }
    pCtx.beginPath();
    pCtx.moveTo(30, 0);
    pCtx.quadraticCurveTo(55, 25, 30, 50);
    pCtx.quadraticCurveTo(5, 75, 30, 100);
    pCtx.stroke();
    return { tile, rotateDeg: 0, scale: 1 };
  }

  return null;
}

function loadBitmap(src) {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new Image();
    if (/^https?:\/\//i.test(src) && !src.startsWith(window.location.origin)) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function sanitizeFileSegment(text) {
  return String(text || 'PLAYER')
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48) || 'PLAYER';
}

function drawContainedImage(ctx, img, x, y, w, h) {
  if (!img || !img.width || !img.height) return;
  const scale = Math.min(w / img.width, h / img.height);
  const drawW = img.width * scale;
  const drawH = img.height * scale;
  ctx.drawImage(img, x + (w - drawW) / 2, y + (h - drawH) / 2, drawW, drawH);
}

/**
 * Renders a single player's EA FC / SPL card at 3x HD resolution (960 x 1320 PNG).
 */
export async function renderPlayerCardPngBytes(
  player,
  { tournament = null, teams = [], assetCache = new Map() } = {}
) {
  if (typeof document === 'undefined') throw new Error('Browser canvas unavailable');
  if (document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {}
  }

  const position = (player?.position || 'RW').toUpperCase();
  const isGK = position === 'GK';
  const cfg = isGK ? storageService.getGkCardTheme() : storageService.getCardTheme();
  const visualOffsetY = getCardShapeOffsetY(cfg.cardShape);
  const cardPath = getCardPath2D(cfg.cardShape);

  const loadCached = async (src) => {
    if (!src) return null;
    if (assetCache.has(src)) return assetCache.get(src);
    const img = await loadBitmap(src);
    assetCache.set(src, img);
    return img;
  };

  // Resolve images in parallel
  const rawPortraitRef = player.presentationPng || player.photoUrl || player.photo || '';
  const resolvedRaw = rawPortraitRef ? await resolveMediaAsync(rawPortraitRef) : '';
  const isLegacyPlaceholderSvg =
    typeof resolvedRaw === 'string' &&
    resolvedRaw.startsWith('data:image/svg+xml') &&
    (resolvedRaw.includes('sil-rim-') || resolvedRaw.includes('sil-black-'));
  const useBlackSilhouette = !resolvedRaw || isLegacyPlaceholderSvg;
  const resolvedHeroSrc = useBlackSilhouette ? BLACK_SILHOUETTE_ASSET : resolvedRaw;

  const assignedTeam = teams.find((t) => t.id === player.teamId);
  const rawClubLogo = assignedTeam?.logoUrl || player.clubLogo || '';
  const hasRealClubLogo =
    rawClubLogo && rawClubLogo !== '/assets/logo.png' && rawClubLogo !== '/favicon.svg';
  const tournamentLogo = tournament?.logoUrl || storageService.getTournament()?.logoUrl || '';
  const clubLogoSrc = (hasRealClubLogo ? rawClubLogo : '') || tournamentLogo || '/favicon.svg';
  const flagSrc = player.countryFlag || '/assets/flag.png';

  const [heroImg, flagImg, clubImg] = await Promise.all([
    loadBitmap(resolvedHeroSrc),
    loadCached(flagSrc),
    loadCached(clubLogoSrc),
  ]);

  const canvas = document.createElement('canvas');
  canvas.width = CARD_W * EXPORT_SCALE;
  canvas.height = CARD_H * EXPORT_SCALE;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  ctx.save();
  ctx.scale(EXPORT_SCALE, EXPORT_SCALE);
  ctx.translate(0, visualOffsetY);

  // 1. Base card shape fill
  const bgGrad = ctx.createLinearGradient(0, 0, CARD_W, CARD_H);
  bgGrad.addColorStop(0, cfg.bgGrad1 || '#fff3c2');
  bgGrad.addColorStop(0.25, cfg.bgGrad2 || '#e6b856');
  bgGrad.addColorStop(0.6, cfg.bgGrad3 || '#c29029');
  bgGrad.addColorStop(1, cfg.bgGrad4 || '#4a3206');
  ctx.fillStyle = bgGrad;
  ctx.fill(cardPath);

  // 2. Design Texture
  if (cfg.frontSideDesign !== 'minimal') {
    const patSpec = createPatternTile(cfg.frontSideDesign || 'geometric');
    if (patSpec) {
      ctx.save();
      ctx.clip(cardPath);
      const pat = ctx.createPattern(patSpec.tile, 'repeat');
      if (pat) {
        if (pat.setTransform && typeof DOMMatrix !== 'undefined') {
          const m = new DOMMatrix();
          if (patSpec.rotateDeg) m.rotateSelf(patSpec.rotateDeg);
          if (patSpec.scale && patSpec.scale !== 1) m.scaleSelf(patSpec.scale, patSpec.scale);
          pat.setTransform(m);
        }
        ctx.fillStyle = pat;
        ctx.fillRect(-100, -100, CARD_W + 200, CARD_H + 200);
      }
      ctx.restore();
    }
  }

  // 3. Outer Border
  const borderGrad = ctx.createLinearGradient(0, 0, CARD_W, CARD_H);
  borderGrad.addColorStop(0, cfg.border1 || '#fff4cc');
  borderGrad.addColorStop(0.4, cfg.border2 || '#e6c265');
  borderGrad.addColorStop(1, cfg.border3 || '#523403');
  ctx.save();
  ctx.strokeStyle = borderGrad;
  ctx.lineWidth = 4;
  ctx.stroke(cardPath);
  ctx.restore();

  // 4. Metallic flare
  ctx.save();
  ctx.clip(cardPath);
  ctx.globalCompositeOperation = 'overlay';
  const flareGrad = ctx.createRadialGradient(
    CARD_W * 0.3,
    CARD_H * 0.2,
    0,
    CARD_W * 0.3,
    CARD_H * 0.2,
    Math.max(CARD_W, CARD_H) * 0.5
  );
  flareGrad.addColorStop(0, 'rgba(255,255,255,0.4)');
  flareGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = flareGrad;
  ctx.fillRect(0, -visualOffsetY, CARD_W, CARD_H);
  ctx.restore();

  // 5. Player Cutout Photo (offscreen HiDPI mask matching layoutImageX/Y/W/H & layoutImageFadeY)
  const imgX = cfg.layoutImageX ?? 0;
  const imgY = cfg.layoutImageY ?? -10;
  const imgW = cfg.layoutImageW ?? 320;
  const imgH = cfg.layoutImageH ?? 320;
  const fadeStart = (cfg.layoutImageFadeY ?? 55) / 100;
  const fadeEnd = Math.min(fadeStart + 0.3, 1);

  const photoScale =
    player.photoScale !== undefined ? parseFloat(player.photoScale) : (player.photoZoom || 100) / 100;
  const photoOffsetX = player.photoOffsetX !== undefined ? parseInt(player.photoOffsetX, 10) : 0;
  const photoOffsetY = player.photoOffsetY !== undefined ? parseInt(player.photoOffsetY, 10) : 0;

  if (heroImg && heroImg.width > 0 && heroImg.height > 0) {
    const pCanvas = document.createElement('canvas');
    pCanvas.width = Math.max(1, Math.round(imgW * EXPORT_SCALE));
    pCanvas.height = Math.max(1, Math.round(imgH * EXPORT_SCALE));
    const pCtx = pCanvas.getContext('2d');
    pCtx.imageSmoothingEnabled = true;
    pCtx.imageSmoothingQuality = 'high';
    pCtx.scale(EXPORT_SCALE, EXPORT_SCALE);

    pCtx.save();
    pCtx.translate(imgW / 2, imgH / 2);
    if (useBlackSilhouette) {
      pCtx.scale(1.12, 1.12);
      pCtx.translate(-imgW / 2, -imgH / 2);
    } else {
      pCtx.scale(photoScale, photoScale);
      pCtx.translate(-imgW / 2 + photoOffsetX, -imgH / 2 + photoOffsetY);
    }

    // object-fit: cover + object-position: center top (xMidYMin slice)
    const coverScale = Math.max(imgW / heroImg.width, imgH / heroImg.height);
    const drawW = heroImg.width * coverScale;
    const drawH = heroImg.height * coverScale;
    const drawX = (imgW - drawW) / 2;
    const drawY = 0;
    pCtx.drawImage(heroImg, drawX, drawY, drawW, drawH);
    pCtx.restore();

    if (useBlackSilhouette) {
      pCtx.globalCompositeOperation = 'source-atop';
      pCtx.fillStyle = '#05070b';
      pCtx.fillRect(0, 0, imgW, imgH);
    }

    // Apply bottom fade mask
    pCtx.globalCompositeOperation = 'destination-in';
    const maskGrad = pCtx.createLinearGradient(0, 0, 0, imgH);
    maskGrad.addColorStop(0, 'rgba(0,0,0,1)');
    maskGrad.addColorStop(Math.max(0, Math.min(1, fadeStart)), 'rgba(0,0,0,1)');
    maskGrad.addColorStop(Math.max(0, Math.min(1, fadeEnd)), 'rgba(0,0,0,0)');
    maskGrad.addColorStop(1, 'rgba(0,0,0,0)');
    pCtx.fillStyle = maskGrad;
    pCtx.fillRect(0, 0, imgW, imgH);

    ctx.save();
    ctx.clip(cardPath);
    if (useBlackSilhouette) {
      ctx.globalAlpha = 0.74;
    }
    ctx.drawImage(pCanvas, imgX, imgY, imgW, imgH);
    ctx.restore();
  }

  // 6. Clipped Foreground (Shadow gradient, OVR, Position, Flag, Logo, Name, Stats)
  ctx.save();
  ctx.clip(cardPath);

  // Bottom legibility darken gradient
  const shadowY = cfg.layoutShadowY ?? 220;
  const shadowOpacity = (cfg.layoutShadowOpacity ?? 60) / 100;
  const shadowH = Math.max(10, 440 - shadowY);
  const darkGrad = ctx.createLinearGradient(0, shadowY, 0, shadowY + shadowH);
  darkGrad.addColorStop(0, 'rgba(0,0,0,0)');
  darkGrad.addColorStop(0.4, `rgba(0,0,0,${shadowOpacity * 0.5})`);
  darkGrad.addColorStop(1, `rgba(0,0,0,${shadowOpacity})`);
  ctx.fillStyle = darkGrad;
  ctx.fillRect(0, shadowY, 320, shadowH);

  const ovr =
    player.overallRating ||
    player.rating ||
    player.ovr ||
    (player.stats
      ? Math.round(
          Object.values(player.stats).reduce((a, b) => a + b, 0) / Object.values(player.stats).length
        )
      : 98);

  const ratingX = cfg.layoutRatingX ?? 55;
  const ratingY = cfg.layoutRatingY ?? 90;
  const ratingSize = cfg.layoutRatingSize ?? 52;
  const posGapY = cfg.layoutPositionGapY ?? 25;
  const posX = cfg.layoutPositionX ?? 0;
  const posSize = cfg.layoutPositionSize ?? 18;
  const logosScale = (cfg.layoutLogoScale ?? 100) / 100;
  const flagW = (cfg.layoutFlagWidth ?? 36) * logosScale;
  const flagH = (cfg.layoutFlagHeight ?? 24) * logosScale;
  const clubSize = (cfg.layoutClubLogoSize ?? 28) * logosScale;
  const positionY = cfg.showRating !== false ? posGapY : 0;
  const logosStartY = positionY + (cfg.layoutLogosGapY ?? 15);
  const clubLogoY = logosStartY + flagH + (cfg.layoutClubLogoGapY ?? 8);
  const logosX = cfg.layoutLogosX ?? 0;

  if (cfg.showRating !== false) {
    ctx.fillStyle = cfg.textDark || '#1c1505';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.font = `700 ${ratingSize}px 'Bebas Neue', Impact, sans-serif`;
    ctx.fillText(String(ovr), ratingX, ratingY);

    ctx.font = `800 ${posSize}px 'Oswald', 'Arial Narrow', Arial, sans-serif`;
    ctx.fillText(position, ratingX + posX, ratingY + posGapY);
  }

  if (cfg.showLogos !== false) {
    if (flagImg) {
      drawContainedImage(ctx, flagImg, ratingX + logosX - flagW / 2, ratingY + logosStartY, flagW, flagH);
    }
    if (clubImg) {
      drawContainedImage(
        ctx,
        clubImg,
        ratingX + logosX - clubSize / 2,
        ratingY + clubLogoY,
        clubSize,
        clubSize
      );
    }
  }

  // Player Name
  const name = (player.name || 'PLAYER').toUpperCase();
  const nameX = cfg.layoutNameX ?? 160;
  const nameY = cfg.layoutNameY ?? 280;
  if (cfg.showName !== false) {
    let nameFontSize =
      name.length > 12 ? Math.max((cfg.layoutNameFontSize ?? 40) - 6, 24) : (cfg.layoutNameFontSize ?? 40);
    ctx.fillStyle = cfg.textDark || '#1c1505';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.font = `700 ${nameFontSize}px 'Bebas Neue', Impact, sans-serif`;
    const maxNameWidth = 264;
    const measured = ctx.measureText(name).width;
    if (measured > maxNameWidth) {
      nameFontSize = Math.max(18, Math.floor((nameFontSize * maxNameWidth) / measured));
      ctx.font = `700 ${nameFontSize}px 'Bebas Neue', Impact, sans-serif`;
    }
    ctx.fillText(name, nameX, nameY);
  }

  // Stats Divider & Grid
  if (cfg.showStats !== false) {
    const lineColor = cfg.border2 || '#e6c265';
    ctx.save();
    ctx.strokeStyle = lineColor;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(nameX - 100, nameY + 10);
    ctx.lineTo(nameX + 100, nameY + 10);
    ctx.stroke();

    const stats = player.stats || { pac: 97, sho: 95, pas: 98, dri: 98, def: 33, phy: 81 };
    const s = {
      l1Val: isGK ? (stats.div ?? stats.pac ?? 85) : (stats.pac ?? 80),
      l1Lbl: isGK ? 'DIV' : 'PAC',
      l2Val: isGK ? (stats.han ?? stats.sho ?? 84) : (stats.sho ?? 80),
      l2Lbl: isGK ? 'HAN' : 'SHO',
      l3Val: isGK ? (stats.kic ?? stats.pas ?? 82) : (stats.pas ?? 80),
      l3Lbl: isGK ? 'KIC' : 'PAS',
      r1Val: isGK ? (stats.ref ?? stats.dri ?? 88) : (stats.dri ?? 80),
      r1Lbl: isGK ? 'REF' : 'DRI',
      r2Val: isGK ? (stats.spd ?? stats.def ?? 55) : (stats.def ?? 80),
      r2Lbl: isGK ? 'SPD' : 'DEF',
      r3Val: isGK ? (stats.pos ?? stats.phy ?? 87) : (stats.phy ?? 80),
      r3Lbl: isGK ? 'POS' : 'PHY',
    };

    const statsX = cfg.layoutStatsX ?? 160;
    const statsY = cfg.layoutStatsY ?? 315;
    const gapX = cfg.layoutStatsGapX ?? 40;
    const gapY = cfg.layoutStatsGapY ?? 30;
    const numSize = cfg.layoutStatNumSize ?? 18;
    const lblSize = cfg.layoutStatLabelSize ?? 18;

    ctx.beginPath();
    ctx.moveTo(statsX, statsY - 15);
    ctx.lineTo(statsX, statsY + gapY * 2 + 5);
    ctx.stroke();
    ctx.restore();

    const drawStatRow = (cx, y, val, lbl) => {
      ctx.fillStyle = cfg.textDark || '#1c1505';
      ctx.textBaseline = 'alphabetic';
      ctx.textAlign = 'right';
      ctx.font = `800 ${numSize}px 'Oswald', Arial, sans-serif`;
      ctx.fillText(String(val), cx - 5, y);
      ctx.textAlign = 'left';
      ctx.font = `400 ${lblSize}px 'Oswald', Arial, sans-serif`;
      ctx.fillText(lbl, cx + 5, y);
    };

    drawStatRow(statsX - gapX, statsY, s.l1Val, s.l1Lbl);
    drawStatRow(statsX - gapX, statsY + gapY, s.l2Val, s.l2Lbl);
    drawStatRow(statsX - gapX, statsY + gapY * 2, s.l3Val, s.l3Lbl);

    drawStatRow(statsX + gapX, statsY, s.r1Val, s.r1Lbl);
    drawStatRow(statsX + gapX, statsY + gapY, s.r2Val, s.r2Lbl);
    drawStatRow(statsX + gapX, statsY + gapY * 2, s.r3Val, s.r3Lbl);
  }

  ctx.restore(); // end clip(cardPath)
  ctx.restore(); // end scale + translate

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error(`Failed to encode card PNG for ${player.name}`);
  const buffer = await blob.arrayBuffer();
  return new Uint8Array(buffer);
}

function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function downloadSinglePlayerCard(player, { tournament = null, teams = [] } = {}) {
  const pngBytes = await renderPlayerCardPngBytes(player, { tournament, teams });
  const safeName = sanitizeFileSegment(player?.name);
  const blob = new Blob([pngBytes], { type: 'image/png' });
  triggerBlobDownload(blob, `${safeName}_card.png`);
}

export async function downloadAllPlayerCardsZip(
  players = [],
  { tournament = null, teams = [], onProgress = null, signal = null } = {}
) {
  if (!Array.isArray(players) || players.length === 0) {
    throw new Error('No players available to export.');
  }

  const assetCache = new Map();
  const entries = [];
  const usedNames = new Map();

  for (let i = 0; i < players.length; i++) {
    if (signal?.aborted) {
      throw new DOMException('Export cancelled', 'AbortError');
    }

    const player = players[i];
    if (onProgress) {
      onProgress({
        current: i + 1,
        total: players.length,
        playerName: player?.name || `Player ${i + 1}`,
      });
    }

    const pngBytes = await renderPlayerCardPngBytes(player, { tournament, teams, assetCache });

    const idxPrefix = String(i + 1).padStart(String(players.length).length, '0');
    const cleanName = sanitizeFileSegment(player?.name);
    const pos = sanitizeFileSegment((player?.position || 'ST').toUpperCase());
    const ovr = player?.overallRating || player?.rating || player?.ovr || 97;
    const baseKey = `${idxPrefix}_${cleanName}_${pos}_${ovr}`;
    const dupCount = usedNames.get(baseKey) || 0;
    usedNames.set(baseKey, dupCount + 1);
    const fileName = dupCount > 0 ? `${baseKey}_${dupCount + 1}.png` : `${baseKey}.png`;

    entries.push({ name: `player-cards/${fileName}`, data: pngBytes });

    // Yield to UI thread so progress bar updates smoothly
    if (i % 3 === 2) {
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  if (signal?.aborted) {
    throw new DOMException('Export cancelled', 'AbortError');
  }

  const zipBlob = createZipBlob(entries);
  const tourneySlug = sanitizeFileSegment(tournament?.name || 'SPL_Player_Cards');
  triggerBlobDownload(zipBlob, `${tourneySlug}_Player_Cards.zip`);
  return { count: entries.length, sizeBytes: zipBlob.size };
}
