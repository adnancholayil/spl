import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useTournament } from '../../context/TournamentContext';
import { useAuction } from '../../context/AuctionContext';
import { useProjector } from '../../hooks/useProjector';
import { storageService } from '../../services/storageService';
import { PlayerCardShowcase } from '../../components/projector/PlayerCardShowcase';
import { TacticalPitchSquad } from '../../components/projector/TacticalPitchSquad';
import { EFootballCard } from '../../components/common/EFootballCard';
import { formatCurrency } from '../../utils/currency';
import { Maximize2, Minimize2, Radio, Trophy, Users, Shield, CheckCircle2, User, ArrowUpDown } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';

import { getRandomStadiumImage } from '../../components/projector/StadiumBackground';
import { mediaStorage } from '../../services/mediaStorage';
import { broadcastBus } from '../../utils/broadcastChannel';
import { preloadAllPlayerMedia } from '../../services/playerMediaCache.jsx';
import { ErrorBoundary } from '../../components/common/ErrorBoundary';
import { parseExternalMediaUrl } from '../../utils/mediaUrl';

const useProjectorMediaSource = (storageKey, isCustom, externalUrl, mediaType, mediaName) => {
  const [resolvedUrl, setResolvedUrl] = useState(null);

  useEffect(() => {
    let activeObjectUrl = null;
    let isCancelled = false;

    const resolveMedia = async () => {
      if (externalUrl && !isCustom) {
        if (!isCancelled) setResolvedUrl(externalUrl);
        return;
      }

      if (isCustom) {
        try {
          const blob = await mediaStorage.getMedia(storageKey);
          if (blob && !isCancelled) {
            activeObjectUrl = URL.createObjectURL(blob);
            setResolvedUrl(activeObjectUrl);
            return;
          }
        } catch (e) {
          console.warn(`Failed to load ${storageKey} blob from IndexedDB:`, e);
        }
      }

      if (!isCancelled) setResolvedUrl(null);
    };

    resolveMedia();

    return () => {
      isCancelled = true;
      if (activeObjectUrl) {
        URL.revokeObjectURL(activeObjectUrl);
      }
    };
  }, [storageKey, isCustom, externalUrl, mediaType, mediaName]);

  return resolvedUrl;
};

const FullscreenMediaLayer = ({ url, type, fit = 'cover', zClass = 'z-0', interactive = false }) => {
  if (!url || type === 'none') return null;

  const isLocalMedia = url.startsWith('blob:') || url.startsWith('data:');
  const resolved = isLocalMedia
    ? { mediaType: type, embedUrl: url }
    : parseExternalMediaUrl(url, type);
  const effectiveType = resolved.mediaType;
  const effectiveUrl = resolved.embedUrl || url;
  const isEmbed = effectiveType === 'youtube' || effectiveType === 'vimeo';

  return (
    <div className={`absolute inset-0 w-full h-full overflow-hidden ${interactive && isEmbed ? 'pointer-events-auto' : 'pointer-events-none'} ${zClass}`}>
      {effectiveType === 'video' ? (
        <video
          key={effectiveUrl}
          src={effectiveUrl}
          autoPlay
          loop
          muted
          playsInline
          className="w-full h-full"
          style={{ objectFit: fit }}
        />
      ) : isEmbed ? (
        <iframe
          key={effectiveUrl}
          src={effectiveUrl}
          title="Projector Screen Media"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
          className="border-0"
          style={
            fit === 'contain'
              ? { width: '100%', height: '100%', border: 0 }
              : {
                position: 'absolute',
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
                width: 'max(100vw, 177.78vh)',
                height: 'max(100vh, 56.25vw)',
                border: 0
              }
          }
        />
      ) : (
        <img
          key={effectiveUrl}
          src={effectiveUrl}
          alt="Projector Screen Media"
          className="w-full h-full"
          style={{ objectFit: fit }}
        />
      )}
    </div>
  );
};

const ProjectorScreenInner = () => {
  const { tournament, teams, players } = useTournament();
  const { auctionState } = useAuction();
  const { isFullscreen, toggleFullscreen } = useProjector();

  const [projectorSettings, setProjectorSettings] = useState(() => storageService.getProjectorSettings());
  const [squadFormat, setSquadFormat] = useState(() => storageService.getSquadFormat());
  const [soldSortBy, setSoldSortBy] = useState('PRICE_DESC');

  // Listen to live projector settings and squad format changes
  useEffect(() => {
    const handleStorageChange = () => {
      setProjectorSettings(storageService.getProjectorSettings());
      setSquadFormat(storageService.getSquadFormat());
    };
    window.addEventListener('storage', handleStorageChange);
    window.addEventListener('squad-format-updated', handleStorageChange);

    // Cross-tab real-time BroadcastChannel sync
    const unsubscribe = broadcastBus.subscribe((msg) => {
      if (msg?.type === 'PROJECTOR_SETTINGS_UPDATED' && msg?.payload) {
        setProjectorSettings(msg.payload);
      }
    });

    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('squad-format-updated', handleStorageChange);
      unsubscribe();
    };
  }, []);

  const homeMediaBlobUrl = useProjectorMediaSource(
    'home_main_media',
    projectorSettings?.homeMediaCustom,
    projectorSettings?.homeMediaUrl,
    projectorSettings?.homeMediaType,
    projectorSettings?.homeMediaName
  );

  const screenSaverBlobUrl = useProjectorMediaSource(
    'screensaver_media',
    projectorSettings?.screenSaverMediaCustom,
    projectorSettings?.screenSaverMediaUrl,
    projectorSettings?.screenSaverMediaType,
    projectorSettings?.screenSaverMediaName
  );

  const activePlayer = players?.find(p => p.id === auctionState?.currentPlayerId);
  const leadingTeam = teams?.find(t => t.id === auctionState?.leadingTeamId);
  const winningTeam = leadingTeam || teams?.find(t => t.id === activePlayer?.teamId);
  const finalPrice = auctionState?.currentBid || activePlayer?.soldPrice || 0;
  const stage = auctionState?.stage || 'IDLE';

  const mode = projectorSettings.mode || 'AUTO';

  useEffect(() => {
    preloadAllPlayerMedia();
  }, []);
  const scrollChannelRef = useRef(null);
  const scrollSyncRafRef = useRef(null);
  const smoothTargetRef = useRef(0);
  const smoothCurrentRef = useRef(0);
  const smoothRafRef = useRef(null);
  const smoothLastTsRef = useRef(0);
  const isProgrammaticSmoothRef = useRef(false);

  const stopSmoothScroll = useCallback(() => {
    if (smoothRafRef.current) {
      cancelAnimationFrame(smoothRafRef.current);
      smoothRafRef.current = null;
    }
    smoothLastTsRef.current = 0;
  }, []);

  const animateSmoothScroll = useCallback((container) => {
    const step = (ts) => {
      const last = smoothLastTsRef.current || ts;
      const dt = Math.min(0.05, Math.max(0.001, (ts - last) / 1000));
      smoothLastTsRef.current = ts;

      const maxScroll = Math.max(0, container.scrollHeight - container.clientHeight);
      const target = Math.max(0, Math.min(maxScroll, smoothTargetRef.current));
      smoothTargetRef.current = target;

      const diff = target - smoothCurrentRef.current;
      if (Math.abs(diff) <= 0.15) {
        isProgrammaticSmoothRef.current = true;
        container.scrollTop = target;
        smoothCurrentRef.current = target;
        requestAnimationFrame(() => { isProgrammaticSmoothRef.current = false; });
        smoothRafRef.current = null;
        smoothLastTsRef.current = 0;
        return;
      }

      const ease = 1 - Math.exp(-4.2 * dt);
      smoothCurrentRef.current += diff * ease;
      isProgrammaticSmoothRef.current = true;
      container.scrollTop = smoothCurrentRef.current;
      requestAnimationFrame(() => { isProgrammaticSmoothRef.current = false; });
      smoothRafRef.current = requestAnimationFrame(step);
    };

    if (!smoothRafRef.current) {
      smoothCurrentRef.current = container.scrollTop;
      smoothLastTsRef.current = 0;
      smoothRafRef.current = requestAnimationFrame(step);
    }
  }, []);

  const handleScroll = useCallback((e) => {
    const el = e.target;
    if (!isProgrammaticSmoothRef.current && !smoothRafRef.current) {
      smoothTargetRef.current = el.scrollTop;
      smoothCurrentRef.current = el.scrollTop;
    }
    if (el.dataset.ignoreScroll === 'true') return;
    if (scrollSyncRafRef.current) return;

    scrollSyncRafRef.current = requestAnimationFrame(() => {
      scrollSyncRafRef.current = null;
      if (scrollChannelRef.current) {
        scrollChannelRef.current.postMessage({
          mode,
          scrollTop: el.scrollTop,
          scrollLeft: el.scrollLeft
        });
      }
    });
  }, [mode]);

  useEffect(() => {
    const channel = new BroadcastChannel('spl_projector_scroll');
    scrollChannelRef.current = channel;
    channel.onmessage = (e) => {
      if (e.data.mode === mode) {
        const container = document.getElementById(`scroll-container-${mode}`);
        if (container) {
          stopSmoothScroll();
          container.dataset.ignoreScroll = 'true';
          container.scrollTop = e.data.scrollTop;
          container.scrollLeft = e.data.scrollLeft;
          smoothTargetRef.current = e.data.scrollTop;
          smoothCurrentRef.current = e.data.scrollTop;
          clearTimeout(container.scrollTimeout);
          container.scrollTimeout = setTimeout(() => {
            container.dataset.ignoreScroll = 'false';
          }, 50);
        }
      }
    };
    return () => {
      stopSmoothScroll();
      if (scrollSyncRafRef.current) {
        cancelAnimationFrame(scrollSyncRafRef.current);
        scrollSyncRafRef.current = null;
      }
      channel.close();
      if (scrollChannelRef.current === channel) {
        scrollChannelRef.current = null;
      }
    };
  }, [mode, stopSmoothScroll]);

  // Buttery rAF wheel & keyboard inertia scroller for Projector showcase grids
  useEffect(() => {
    const container = document.getElementById(`scroll-container-${mode}`);
    if (!container) return undefined;

    smoothTargetRef.current = container.scrollTop;
    smoothCurrentRef.current = container.scrollTop;

    const onWheel = (e) => {
      if (e.ctrlKey || e.metaKey) return;
      const maxScroll = Math.max(0, container.scrollHeight - container.clientHeight);
      if (maxScroll <= 0) return;

      let deltaY = e.deltaY * 0.65;
      if (e.deltaMode === 1) deltaY = e.deltaY * 24;
      else if (e.deltaMode === 2) deltaY = e.deltaY * container.clientHeight * 0.65;
      if (!deltaY) return;

      e.preventDefault();
      if (!smoothRafRef.current) {
        smoothCurrentRef.current = container.scrollTop;
        smoothTargetRef.current = container.scrollTop;
      }
      smoothTargetRef.current = Math.max(0, Math.min(maxScroll, smoothTargetRef.current + deltaY));
      animateSmoothScroll(container);
    };

    const onKeyDown = (e) => {
      const tag = (e.target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      const maxScroll = Math.max(0, container.scrollHeight - container.clientHeight);
      if (maxScroll <= 0) return;

      let step = 0;
      if (e.key === 'ArrowDown') step = 120;
      else if (e.key === 'ArrowUp') step = -120;
      else if (e.key === 'PageDown' || e.key === ' ') step = container.clientHeight * 0.6;
      else if (e.key === 'PageUp') step = -container.clientHeight * 0.6;
      else if (e.key === 'Home') step = -maxScroll;
      else if (e.key === 'End') step = maxScroll;
      if (!step) return;

      e.preventDefault();
      if (!smoothRafRef.current) {
        smoothCurrentRef.current = container.scrollTop;
        smoothTargetRef.current = container.scrollTop;
      }
      smoothTargetRef.current = Math.max(0, Math.min(maxScroll, smoothTargetRef.current + step));
      animateSmoothScroll(container);
    };

    container.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown);
    return () => {
      container.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      stopSmoothScroll();
    };
  }, [mode, animateSmoothScroll, stopSmoothScroll]);

  // Mouse hide effect
  useEffect(() => {
    let timer;
    const hide = () => { document.body.style.cursor = 'none'; };
    const show = () => {
      document.body.style.cursor = '';
      clearTimeout(timer);
      timer = setTimeout(hide, 3000);
    };
    window.addEventListener('mousemove', show);
    timer = setTimeout(hide, 3000);
    return () => {
      window.removeEventListener('mousemove', show);
      clearTimeout(timer);
      document.body.style.cursor = '';
    };
  }, []);

  // Keyboard shortcut F for Fullscreen
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'f' || e.key === 'F') toggleFullscreen(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggleFullscreen]);

  const safeTeams = teams || [];
  const safePlayers = players || [];
  const selectedTeam = safeTeams.find(t => t.id === projectorSettings.selectedTeamId) || safeTeams[0];
  const soldPlayers = safePlayers.filter(p => p.status === 'SOLD');
  const unsoldPlayers = safePlayers.filter(p => p.status === 'UNSOLD' || p.status === 'UPCOMING');

  const [bgImage, setBgImage] = useState(() => projectorSettings?.bgImage || getRandomStadiumImage());

  useEffect(() => {
    if (!projectorSettings?.bgImage) {
      setBgImage(getRandomStadiumImage());
    } else {
      setBgImage(projectorSettings.bgImage);
    }
  }, [projectorSettings?.bgImage]);

  const hexToRgb = (hex) => {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? `${parseInt(result[1], 16)},${parseInt(result[2], 16)},${parseInt(result[3], 16)}` : '0,0,0';
  };

  const themeBg = `linear-gradient(135deg, rgba(${hexToRgb(projectorSettings?.bgFilter1 || '#060503')},${(projectorSettings?.bgFilterOpacity1 ?? 85) / 100}) 0%, rgba(${hexToRgb(projectorSettings?.bgFilter2 || '#1c1404')},${(projectorSettings?.bgFilterOpacity2 ?? 90) / 100}) 100%)`;
  const panelBg = `rgba(${hexToRgb(projectorSettings?.panelBgColor || '#000000')},${(projectorSettings?.panelBgOpacity ?? 50) / 100})`;
  const panelBorder = `rgba(${hexToRgb(projectorSettings?.panelBorderColor || '#ffffff')},${(projectorSettings?.panelBorderOpacity ?? 10) / 100})`;
  const shadowOpacity = (projectorSettings?.ambientShadowOpacity ?? 20) / 100;

  const getAmbientColor = () => {
    if (mode === 'HOME') return '#0ea5e9';
    if (stage === 'BIDDING') return leadingTeam?.primaryColor || '#ea580c';
    if (stage === 'SOLD' || stage === 'SIGNING') return winningTeam?.primaryColor || '#22c55e';
    if (stage === 'UNSOLD') return '#ef4444';
    return '#0ea5e9'; // Default for INTRO and IDLE
  };

  const isScreenSaver = mode === 'SCREENSAVER';
  const hasDedicatedSaver = Boolean(
    (projectorSettings?.screenSaverMediaCustom || projectorSettings?.screenSaverMediaUrl) &&
    screenSaverBlobUrl
  );
  const activeSaverUrl = hasDedicatedSaver ? screenSaverBlobUrl : homeMediaBlobUrl;
  const activeSaverType = hasDedicatedSaver
    ? projectorSettings?.screenSaverMediaType
    : projectorSettings?.homeMediaType;
  const activeSaverFit = hasDedicatedSaver
    ? (projectorSettings?.screenSaverMediaFit || 'cover')
    : (projectorSettings?.homeMediaFit || 'cover');

  return (
    <div
      className="projector-screen select-none relative"
      style={{
        backgroundColor: isScreenSaver ? '#000000' : undefined,
        backgroundImage: isScreenSaver
          ? 'none'
          : (bgImage ? `${themeBg}, url('${bgImage}')` : themeBg),
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
        width: '100vw',
        height: '100vh',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column'
      }}
    >
      {/* Fullscreen Toggle */}
      <button
        onClick={toggleFullscreen}
        title={isFullscreen ? 'Exit Fullscreen (F)' : 'Go Fullscreen (F)'}
        className="absolute top-4 right-4 z-50 p-2 rounded transition-opacity opacity-0 hover:opacity-100"
        style={{ background: 'rgba(0,0,0,0.5)', border: '1px solid rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.5)' }}
      >
        {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
      </button>

      {/* FULL SCREEN SAVER (PURE VIDEO / PHOTO / INTERNET LINK WITH ZERO OVERLAYS) */}
      {isScreenSaver && (
        <FullscreenMediaLayer
          url={activeSaverUrl}
          type={activeSaverType}
          fit={activeSaverFit}
          zClass="z-20"
          interactive={true}
        />
      )}

      {/* FULL SCREEN HOME MEDIA (IMAGE OR VIDEO) */}
      {!isScreenSaver && (mode === 'HOME' || (mode === 'AUTO' && stage === 'IDLE')) && (
        <FullscreenMediaLayer
          url={homeMediaBlobUrl}
          type={projectorSettings?.homeMediaType}
          fit={projectorSettings?.homeMediaFit || 'cover'}
          zClass="z-0"
        />
      )}

      {/* RENDER CONTENT BASED ON MODE */}
      {!isScreenSaver && (
        <div className="flex-1 w-full h-full relative overflow-hidden z-10">
          {mode === 'AUTO' && (
            <div className="w-full h-full absolute inset-0">
              <PlayerCardShowcase
                stage={stage}
                player={activePlayer}
                tournament={tournament}
                teams={teams}
                players={players}
                currentBid={auctionState?.currentBid}
                leadingTeam={leadingTeam}
                bidHistory={auctionState?.bidHistory}
                winningTeam={winningTeam}
                finalPrice={finalPrice}
                settings={projectorSettings}
              />
            </div>
          )}

          {/* CUSTOM MODE: HOME SCREEN / MAIN PAGE */}
          {mode === 'HOME' && (
            <div className="w-full h-full absolute inset-0">
              <PlayerCardShowcase
                stage="IDLE"
                tournament={tournament}
                settings={projectorSettings}
              />
            </div>
          )}

          {/* CUSTOM MODE: CLUBS OVERVIEW & MANAGER BALANCES */}
          {mode === 'CLUBS_OVERVIEW' && (() => {
            // Dynamic balanced row calculation:
            // e.g. 6 teams -> [3, 3]
            //      7 teams -> [4, 3]
            //      8 teams -> [4, 4]
            //      <=5 teams -> single balanced row [N]
            const getBalancedTeamRows = (list) => {
              if (!list || list.length === 0) return [];
              const n = list.length;
              if (n <= 5) return [list];

              const numRows = Math.ceil(n / 5);
              const baseCount = Math.floor(n / numRows);
              const remainder = n % numRows;

              const rows = [];
              let currentIndex = 0;
              for (let r = 0; r < numRows; r++) {
                const countThisRow = baseCount + (r < remainder ? 1 : 0);
                rows.push(list.slice(currentIndex, currentIndex + countThisRow));
                currentIndex += countThisRow;
              }
              return rows;
            };

            const teamRows = getBalancedTeamRows(safeTeams);

            return (
              <div
                id={`scroll-container-${mode}`}
                onScroll={handleScroll}
                className="w-full h-full p-4 md:p-8 flex flex-col justify-center items-center relative z-10 select-none overflow-y-auto"
                style={{ overscrollBehavior: 'contain', WebkitOverflowScrolling: 'touch' }}
              >
                {/* 1. BROADCAST PAGE TITLE */}
                <div className="w-full text-center mb-5 md:mb-7">
                  <div
                    style={{
                      fontFamily: 'var(--font-display)',
                      fontSize: 11,
                      fontWeight: 800,
                      color: 'var(--spl-blue-light)',
                      letterSpacing: '0.3em'
                    }}
                    className="uppercase mb-1"
                  >
                    {tournament?.name || 'TOTAL SPORTS 2026'}
                  </div>
                  <h1
                    style={{
                      fontFamily: 'var(--font-broadcast)',
                      fontSize: 'clamp(30px, 3.2vw, 42px)',
                      color: '#ffffff',
                      textTransform: 'uppercase',
                      letterSpacing: '0.06em',
                      lineHeight: 1
                    }}
                    className="drop-shadow-[0_4px_16px_rgba(0,0,0,0.85)]"
                  >
                    Club Standings & Budgets
                  </h1>
                  <div
                    className="w-20 h-0.5 mx-auto mt-2 rounded-full"
                    style={{
                      background: 'linear-gradient(90deg, transparent, var(--spl-gold-light), transparent)'
                    }}
                  />
                </div>

                {/* 2. DYNAMICALLY BALANCED ROWS */}
                <div className="w-full flex flex-col items-center justify-center gap-4 max-w-[1350px] mx-auto">
                  {teamRows.map((row, rowIndex) => (
                    <div
                      key={rowIndex}
                      className="flex flex-wrap items-stretch justify-center gap-4 w-full"
                    >
                      {row.map(t => {
                        const squad = players.filter(p => p.teamId === t.id);
                        const spent = t.totalSpent || 0;
                        const pct = Math.max(0, Math.min(100, (t.currentBalance / (t.startingBudget || 1)) * 100));
                        const teamColor = t.primaryColor || '#38bdf8';

                        return (
                          <div
                            key={t.id}
                            className="relative overflow-hidden rounded-2xl flex flex-col justify-between transition-all duration-300"
                            style={{
                              width: '240px',
                              maxWidth: '245px',
                              minWidth: '225px',
                              flex: '0 0 240px',
                              background: 'rgba(12, 17, 32, 0.94)',
                              backdropFilter: 'blur(20px)',
                              WebkitBackdropFilter: 'blur(20px)',
                              border: '1px solid rgba(255, 255, 255, 0.08)',
                              boxShadow: '0 16px 36px rgba(0, 0, 0, 0.8), inset 0 1px 0 rgba(255, 255, 255, 0.08)',
                              padding: '16px 14px'
                            }}
                          >
                            {/* HERO CLUB LOGO (NO BOUNDING BOX - DIRECT FLOATING CREST) */}
                            {projectorSettings.showTeamLogos && (
                              <div className="flex items-center justify-center h-14 my-1">
                                {t.logoUrl ? (
                                  <img
                                    src={t.logoUrl}
                                    alt={t.name}
                                    className="max-h-14 max-w-[72px] object-contain transition-transform duration-300"
                                    style={{
                                      filter: 'drop-shadow(0 4px 10px rgba(0,0,0,0.85))'
                                    }}
                                  />
                                ) : (
                                  <Shield
                                    className="w-11 h-11"
                                    style={{
                                      width: 44,
                                      height: 44,
                                      color: teamColor,
                                      filter: `drop-shadow(0 4px 12px ${teamColor}60)`
                                    }}
                                  />
                                )}
                              </div>
                            )}

                            {/* Team Name */}
                            <h3
                              style={{
                                fontFamily: 'var(--font-broadcast)',
                                fontSize: 18,
                                color: '#ffffff',
                                textAlign: 'center',
                                textTransform: 'uppercase',
                                letterSpacing: '0.04em',
                                lineHeight: 1.15
                              }}
                              className="truncate mt-1 px-1"
                              title={t.name}
                            >
                              {t.name}
                            </h3>

                            {/* Clean Broadcast Manager Line */}
                            {projectorSettings.showManagerBalance && (
                              <div className="text-center text-[10.5px] font-bold tracking-[0.1em] text-slate-400 uppercase mt-0.5 mb-2 truncate">
                                <span className="text-slate-500 font-semibold">MGR:</span>{' '}
                                <span className="text-slate-200">{t.managerName || 'TBD'}</span>
                              </div>
                            )}

                            {/* Integrated Broadcast Chamber: Squad Count & Financials */}
                            {(projectorSettings.showSquadSummary || projectorSettings.showManagerBalance) && (
                              <div
                                className="rounded-xl p-2.5 shadow-inner mt-1"
                                style={{
                                  background: 'linear-gradient(180deg, rgba(255, 255, 255, 0.04) 0%, rgba(0, 0, 0, 0.45) 100%)',
                                  border: '1px solid rgba(255, 255, 255, 0.08)',
                                  boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.06)'
                                }}
                              >
                                {/* DEDICATED PLAYERS COUNT SECTION */}
                                {projectorSettings.showSquadSummary && (
                                  <div
                                    className="flex items-center justify-between px-2.5 py-1.5 rounded-lg mb-2 transition-all"
                                    style={{
                                      background: squad.length > 0
                                        ? 'linear-gradient(90deg, rgba(56, 189, 248, 0.14) 0%, rgba(14, 165, 233, 0.04) 100%)'
                                        : 'rgba(255, 255, 255, 0.03)',
                                      border: `1px solid ${squad.length > 0 ? 'rgba(56, 189, 248, 0.3)' : 'rgba(255, 255, 255, 0.06)'}`,
                                    }}
                                  >
                                    <div className="flex items-center gap-1.5">
                                      <Users size={13} className={squad.length > 0 ? "text-sky-400" : "text-slate-400"} />
                                      <span className="text-[10px] font-black uppercase tracking-[0.14em] text-slate-300">
                                        Bidded Players
                                      </span>
                                    </div>
                                    <div className="flex items-baseline gap-1">
                                      <span
                                        style={{
                                          fontFamily: 'var(--font-broadcast)',
                                          fontSize: 16,
                                          color: squad.length > 0 ? '#38bdf8' : '#94a3b8',
                                          lineHeight: 1
                                        }}
                                      >
                                        {squad.length}
                                      </span>
                                      <span className="text-[9.5px] font-extrabold uppercase text-slate-400 tracking-wider">
                                        {squad.length === 1 ? 'Player' : 'Players'}
                                      </span>
                                    </div>
                                  </div>
                                )}

                                {/* REMAINING BUDGET & FINANCIAL BREAKDOWN */}
                                {projectorSettings.showManagerBalance && (
                                  <>
                                    <div className="flex items-center justify-between mb-0.5">
                                      <span className="text-[9px] font-black uppercase tracking-[0.16em] text-slate-400">
                                        Remaining Budget
                                      </span>
                                      <span
                                        className="text-[9.5px] font-extrabold px-1.5 py-0.2 rounded"
                                        style={{
                                          background: pct > 50 ? 'rgba(34, 197, 94, 0.15)' : pct > 25 ? 'rgba(234, 179, 8, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                                          color: pct > 50 ? '#4ade80' : pct > 25 ? '#facc15' : '#f87171'
                                        }}
                                      >
                                        {Math.round(pct)}%
                                      </span>
                                    </div>

                                    <div
                                      style={{
                                        fontFamily: 'var(--font-broadcast)',
                                        fontSize: 24,
                                        color: 'var(--spl-gold-light)',
                                        lineHeight: 1,
                                        letterSpacing: '0.02em',
                                        textShadow: '0 2px 10px rgba(255, 215, 0, 0.25)'
                                      }}
                                      className="my-1 text-center"
                                    >
                                      {formatCurrency(t.currentBalance, tournament?.currency)}
                                    </div>

                                    {/* Progress Bar */}
                                    <div className="h-1 bg-black/40 rounded-full overflow-hidden my-1.5 border border-white/5">
                                      <div
                                        className="h-full rounded-full transition-all duration-500"
                                        style={{
                                          width: `${pct}%`,
                                          background: `linear-gradient(90deg, ${teamColor}, #facc15)`,
                                          boxShadow: `0 0 8px ${teamColor}`
                                        }}
                                      />
                                    </div>

                                    {/* Spent vs Total Breakdown */}
                                    <div className="flex items-center justify-between text-[10px] font-medium pt-0.5">
                                      <span className="text-slate-400">
                                        Spent: <strong className="text-white font-bold">{formatCurrency(spent, tournament?.currency)}</strong>
                                      </span>
                                      <span className="text-slate-400">
                                        Total: <strong className="text-slate-300 font-semibold">{formatCurrency(t.startingBudget, tournament?.currency)}</strong>
                                      </span>
                                    </div>
                                  </>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

          {/* CUSTOM MODE: SQUAD SHOWCASE (EA FC TACTICAL PITCH SQUAD) */}
          {mode === 'SQUAD_SHOWCASE' && selectedTeam && (
            <div className="w-full h-full relative overflow-hidden">
              <TacticalPitchSquad
                team={selectedTeam}
                squad={players.filter(p => p.teamId === selectedTeam.id)}
                format={squadFormat}
                isSigningAnimation={false}
                tournament={tournament}
              />
            </div>
          )}

          {/* CUSTOM MODE: SOLD PLAYERS GALLERY */}
          {mode === 'SOLD_SHOWCASE' && (() => {
            try {
              // Sort highest price first
              const displayedList = [...soldPlayers].sort(
                (a, b) => (Number(b.soldPrice) || 0) - (Number(a.soldPrice) || 0)
              );

              return (
                <div className="w-full h-full px-4 sm:px-6 lg:px-10 py-5 flex flex-col relative z-10 select-none overflow-hidden">
                  <div
                    id={`scroll-container-${mode}`}
                    onScroll={handleScroll}
                    className="flex-1 min-h-0 w-full overflow-y-auto px-2 py-3 flex flex-col"
                    style={{
                      overscrollBehavior: 'contain',
                      WebkitOverflowScrolling: 'touch',
                      WebkitMaskImage: 'linear-gradient(180deg, transparent 0%, #000 2.5%, #000 96.5%, transparent 100%)',
                      maskImage: 'linear-gradient(180deg, transparent 0%, #000 2.5%, #000 96.5%, transparent 100%)',
                    }}
                  >
                    {displayedList.length > 0 ? (
                      <div className="flex flex-wrap justify-center content-start gap-5 xl:gap-6 w-full max-w-[1480px] mx-auto my-auto py-2 pb-6">
                        {displayedList.map((p, idx) => {
                          const team = safeTeams.find(t => t.id === p.teamId);
                          const teamColor = team?.primaryColor || '#38bdf8';
                          const isTopDeal = idx === 0 && (Number(p.soldPrice) || 0) > 0;

                          return (
                            <div
                              key={p.id}
                              className="flex flex-col items-center rounded-2xl p-2.5 backdrop-blur-md transition-transform duration-200 hover:scale-[1.03] hover:-translate-y-1"
                              style={{
                                width: '218px',
                                flex: '0 0 218px',
                                background: isTopDeal
                                  ? 'linear-gradient(180deg, rgba(245, 158, 11, 0.14) 0%, rgba(15, 23, 42, 0.72) 55%, rgba(10, 15, 28, 0.84) 100%)'
                                  : 'linear-gradient(180deg, rgba(30, 41, 59, 0.62) 0%, rgba(15, 23, 42, 0.72) 55%, rgba(10, 15, 28, 0.84) 100%)',
                                borderTop: `1.5px solid ${isTopDeal ? 'rgba(251, 191, 36, 0.75)' : 'rgba(255, 255, 255, 0.22)'}`,
                                borderRight: `1px solid ${isTopDeal ? 'rgba(245, 158, 11, 0.42)' : 'rgba(255, 255, 255, 0.14)'}`,
                                borderBottom: `1px solid ${isTopDeal ? 'rgba(245, 158, 11, 0.42)' : 'rgba(255, 255, 255, 0.14)'}`,
                                borderLeft: `1px solid ${isTopDeal ? 'rgba(245, 158, 11, 0.42)' : 'rgba(255, 255, 255, 0.14)'}`,
                                boxShadow: isTopDeal
                                  ? '0 14px 34px rgba(0, 0, 0, 0.65), 0 0 22px rgba(245, 158, 11, 0.2), inset 0 1px 0 rgba(255, 255, 255, 0.18)'
                                  : '0 12px 30px rgba(0, 0, 0, 0.58), inset 0 1px 0 rgba(255, 255, 255, 0.14)',
                                contain: 'layout style',
                                transform: 'translateZ(0)',
                              }}
                            >
                              {/* TOP LAYER: Crisp EA FC Player Card */}
                              <div
                                className="relative z-10"
                                style={{ filter: 'drop-shadow(0 12px 20px rgba(0, 0, 0, 0.65))' }}
                              >
                                <EFootballCard
                                  player={{
                                    ...p,
                                    clubLogo: team?.logoUrl || p.clubLogo,
                                  }}
                                  size={0.61}
                                  disableBackdrop={true}
                                  disableEffects={displayedList.length > 12}
                                />
                              </div>

                              {/* BOTTOM SECTION: Club Crest, Club Name & Transfer Fee */}
                              <div className="mt-2 pt-2 w-full border-t border-white/10 flex items-center justify-between gap-2 px-0.5 relative z-10">
                                <div className="flex items-center gap-2 min-w-0 flex-1">
                                  {team?.logoUrl ? (
                                    <img src={team.logoUrl} alt={team.name} className="w-6 h-6 object-contain shrink-0 drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]" />
                                  ) : (
                                    <Shield size={17} style={{ color: teamColor }} className="shrink-0" />
                                  )}
                                  <div className="min-w-0">
                                    <div className="text-[11px] font-black uppercase text-white truncate tracking-wide leading-tight drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
                                      {team?.name || 'Club'}
                                    </div>
                                    <div
                                      className="text-[9px] font-bold uppercase tracking-wider leading-tight mt-0.5"
                                      style={{ color: isTopDeal ? '#FDE047' : 'rgba(226, 232, 240, 0.8)' }}
                                    >
                                      {isTopDeal ? '★ Top Signing' : `Deal #${idx + 1}`}
                                    </div>
                                  </div>
                                </div>

                                <div
                                  style={{
                                    fontFamily: 'var(--font-broadcast)',
                                    fontSize: 23,
                                    color: 'var(--spl-gold-light)',
                                    letterSpacing: '0.02em',
                                    lineHeight: 1,
                                    textShadow: '0 2px 12px rgba(0, 0, 0, 0.88), 0 0 10px rgba(255, 215, 0, 0.28)'
                                  }}
                                  className="font-bold shrink-0"
                                >
                                  {formatCurrency(p.soldPrice, tournament?.currency)}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="py-24 text-center flex flex-col items-center justify-center my-auto">
                        <Trophy className="w-16 h-16 text-slate-600 mb-3" />
                        <div className="text-base font-bold text-slate-300 uppercase tracking-wider mb-1">
                          No Signings Found
                        </div>
                        <p className="text-xs text-slate-500 max-w-sm">
                          No players have been marked as SOLD in the tournament yet.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              );
            } catch (err) {
              console.error('SOLD_SHOWCASE render error:', err);
              return (
                <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center text-slate-300">
                  <Trophy className="w-16 h-16 text-amber-500 mb-4 animate-bounce" />
                  <h2 className="text-2xl font-bold uppercase tracking-wider mb-2">Sold Showcase Initializing</h2>
                  <p className="text-sm text-slate-400">Loading transfer data...</p>
                </div>
              );
            }
          })()}

                              {/* CUSTOM MODE: UNSOLD / AVAILABLE POOL */}
                              {mode === 'UNSOLD_SHOWCASE' && (
                                <div className="w-full h-full px-4 sm:px-8 md:px-10 py-6 flex flex-col">
                                  <div
                                    id={`scroll-container-${mode}`}
                                    onScroll={handleScroll}
                                    className="flex-1 w-full overflow-y-auto px-2 py-6"
                                    style={{
                                      overscrollBehavior: 'contain',
                                      WebkitOverflowScrolling: 'touch',
                                      WebkitMaskImage: 'linear-gradient(180deg, transparent 0%, #000 3%, #000 96%, transparent 100%)',
                                      maskImage: 'linear-gradient(180deg, transparent 0%, #000 3%, #000 96%, transparent 100%)',
                                    }}
                                  >
                                    <div className="flex flex-wrap justify-center gap-5 md:gap-6 w-full pb-10">
                                      {unsoldPlayers.map(p => (
                                        <div
                                          key={p.id}
                                          style={{
                                            contain: 'layout style',
                                            transform: 'translateZ(0)',
                                          }}
                                        >
                                          <EFootballCard
                                            player={p}
                                            size="md"
                                            disableBackdrop={true}
                                            disableEffects={unsoldPlayers.length > 12}
                                          />
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                </div>
                              )}
                            </div>
                          )
                        }

      {/* BOTTOM TICKER BANNER (HIDE IN IDLE, INTRO STAGE, HOME & SCREENSAVER FOR PURE CLEAN LOOK) */ }
      {
                            projectorSettings.showLiveTicker && stage !== 'IDLE' && stage !== 'INTRO' && mode !== 'HOME' && !isScreenSaver && (
                              <div style={{
                                position: 'absolute',
                                bottom: 0,
                                left: 0,
                                right: 0,
                                background: 'rgba(6,8,17,0.95)',
                                borderTop: '2px solid var(--spl-orange)',
                                padding: '10px 24px',
                                display: 'flex',
                                alignItems: 'center',
                                gap: 16,
                                zIndex: 40
                              }}>
                                <div style={{
                                  display: 'flex', alignItems: 'center', gap: 6,
                                  background: 'var(--spl-orange)', color: '#fff',
                                  padding: '4px 10px', borderRadius: 4,
                                  fontFamily: 'var(--font-display)', fontSize: 11, fontWeight: 800,
                                  letterSpacing: '0.1em'
                                }}>
                                  <Radio size={12} className="animate-pulse" /> LIVE BROADCAST
                                </div>
                                <div style={{
                                  flex: 1, overflow: 'hidden', whiteSpace: 'nowrap',
                                  fontFamily: 'var(--font-display)', fontSize: 14, fontWeight: 700,
                                  color: '#fff', letterSpacing: '0.05em'
                                }}>
                                  <marquee scrollamount="6">
                                    {projectorSettings.customTickerText || `${tournament?.name || 'TOTAL SPORTS 2026'} • OFFICIAL PLAYER AUCTION`}
                                  </marquee>
                                </div>

                                {/* SPONSOR ATM CARDS IN TICKER (PURE CARD GRAPHIC, ZERO TEXT) */}
                                {projectorSettings?.showSponsors && Array.isArray(projectorSettings?.sponsors) && projectorSettings.sponsors.length > 0 && (
                                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, paddingLeft: 12, borderLeft: '1px solid rgba(255,255,255,0.15)', flexShrink: 0 }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                      {projectorSettings.sponsors.map(sp => (
                                        <div
                                          key={sp.id}
                                          style={{
                                            height: 22,
                                            aspectRatio: '85.6 / 54',
                                            borderRadius: 3,
                                            overflow: 'hidden',
                                            border: '1px solid rgba(255,255,255,0.25)',
                                            boxShadow: '0 2px 8px rgba(0,0,0,0.5)',
                                            background: 'rgba(15, 23, 42, 0.9)',
                                            flexShrink: 0
                                          }}
                                        >
                                          {sp.imageUrl && (
                                            <img
                                              src={sp.imageUrl}
                                              alt="Sponsor Card"
                                              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                            />
                                          )}
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </div>
                            )
                          }
    </div>
                    );
};

export const ProjectorScreen = () => {
  return (
                    <ErrorBoundary>
                      <ProjectorScreenInner />
                    </ErrorBoundary>
                    );
};
