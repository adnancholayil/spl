import React, { useState, useRef } from 'react';
import { useTournament } from '../../context/TournamentContext';
import { formatCurrency } from '../../utils/currency';
import { EFootballCard } from '../../components/common/EFootballCard';
import { PlayerCardShowcase } from '../../components/projector/PlayerCardShowcase';
import { PlayerImageUploader } from '../../components/common/PlayerImageUploader';
import { Plus, Edit2, Trash2, X, Search, Grid, List, Upload, Eye, Zap, Download, ArrowUpDown, ArrowUp, ArrowDown, CheckSquare, Square } from 'lucide-react';
import { downloadAllPlayerCardsZip, downloadSinglePlayerCard } from '../../utils/cardExporter';
import { playerService } from '../../services/playerService';
import { storageService } from '../../services/storageService';
import { createRealisticPlayerPortrait } from '../../utils/fifaPlayerGenerator';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { compressImageDataUrl } from '../../utils/imageCompressor';
import { ResolvedPlayerImage } from '../../services/playerMediaCache.jsx';

const ALLOWED_POSITIONS = ['GK', 'CB', 'CMF', 'CF', 'LW', 'RW'];

const normalizePosition = (pos) => {
  const p = (pos || '').toUpperCase().trim();
  if (ALLOWED_POSITIONS.includes(p)) return p;
  if (['LB', 'RB', 'LWB', 'RWB', 'LCB', 'RCB', 'DEF'].includes(p)) return 'CB';
  if (['CM', 'AM', 'DM', 'CDM', 'CAM', 'MID'].includes(p)) return 'CMF';
  if (['ST', 'LF', 'RF', 'FWD'].includes(p)) return 'CF';
  return 'CF';
};

const getCategoryForPosition = (pos) => {
  const p = (pos || '').toUpperCase().trim();
  if (p === 'GK') return 'Goalkeeper';
  if (['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(p)) return 'Defender';
  if (['CMF', 'CM', 'DM', 'AM', 'CDM', 'CAM'].includes(p)) return 'Midfielder';
  return 'Forward';
};

const getPosColor = (pos) => {
  const p = (pos || '').toUpperCase();
  if (p === 'GK') return '#F59E0B';
  if (['CB','LB','RB','LWB','RWB'].includes(p)) return '#3B82F6';
  if (['CMF','CM','DM','AM','CDM','CAM'].includes(p)) return '#22C55E';
  return '#EF4444';
};

const getPlayerRatingValue = (player) => {
  const raw = player?.overallRating ?? player?.rating ?? player?.ovr;
  const num = Number(raw);
  return Number.isFinite(num) && num > 0 ? num : 97;
};

export const Players = () => {
  const { players, teams, tournament, addPlayer, updatePlayer, deletePlayer, refreshData } = useTournament();
  const [filter, setFilter]         = useState('ALL');
  const [positionFilter, setPositionFilter] = useState('ALL');
  const [teamFilter, setTeamFilter] = useState('ALL');
  const [sortBy, setSortBy]         = useState('DEFAULT');
  const [search, setSearch]         = useState('');
  const [viewMode, setViewMode]     = useState('table');
  const [showModal, setShowModal]   = useState(false);
  const [showCSVModal, setShowCSVModal] = useState(false);
  const [previewPlayer, setPreviewPlayer] = useState(null);
  const [csvText, setCsvText]       = useState('');
  const [editingPlayer, setEditingPlayer] = useState(null);
  const [playerToDelete, setPlayerToDelete] = useState(null);
  const [alertState, setAlertState] = useState(null);
  const [exportProgress, setExportProgress] = useState(null);
  const [isDownloadingSingle, setIsDownloadingSingle] = useState(false);
  const [selectedPlayerIds, setSelectedPlayerIds] = useState([]);
  const exportAbortRef = useRef(null);

  const selectedIdSet = new Set(selectedPlayerIds);
  const selectedPlayers = players.filter(p => selectedIdSet.has(p.id));

  const runZipExport = async (targetPlayers, titlePrefix = 'Cards') => {
    if (!targetPlayers.length || exportProgress) return;
    const controller = new AbortController();
    exportAbortRef.current = controller;
    setExportProgress({ current: 0, total: targetPlayers.length, playerName: 'Preparing fonts & textures...' });
    try {
      const result = await downloadAllPlayerCardsZip(targetPlayers, {
        tournament,
        teams,
        signal: controller.signal,
        onProgress: (info) => setExportProgress(info),
      });
      const sizeMb = (result.sizeBytes / (1024 * 1024)).toFixed(1);
      setExportProgress(null);
      setAlertState({
        title: `${titlePrefix} Export Complete`,
        message: `Successfully packaged ${result.count} HD player card${result.count === 1 ? '' : 's'} (${sizeMb} MB) into a ZIP archive.`,
        type: 'info',
      });
    } catch (err) {
      setExportProgress(null);
      if (err?.name !== 'AbortError') {
        setAlertState({
          title: 'Export Failed',
          message: err?.message || 'Unable to generate player cards ZIP archive.',
          type: 'danger',
        });
      }
    } finally {
      exportAbortRef.current = null;
    }
  };

  const handleDownloadAllCardsZip = () => runZipExport(players, 'All Cards');

  const handleDownloadSelectedCards = async () => {
    if (selectedPlayers.length === 0) return;
    if (selectedPlayers.length === 1) {
      await handleDownloadSingleCard(selectedPlayers[0]);
      return;
    }
    await runZipExport(selectedPlayers, 'Selected Cards');
  };

  const handleCancelExport = () => {
    if (exportAbortRef.current) {
      exportAbortRef.current.abort();
    }
  };

  const handleDownloadSingleCard = async (player) => {
    if (!player || isDownloadingSingle) return;
    setIsDownloadingSingle(true);
    try {
      await downloadSinglePlayerCard(player, { tournament, teams });
    } catch (err) {
      setAlertState({
        title: 'Download Failed',
        message: err?.message || 'Unable to export player card image.',
        type: 'danger',
      });
    } finally {
      setIsDownloadingSingle(false);
    }
  };
  const [formData, setFormData]     = useState({
    name: '', number: '', position: 'CF', overallRating: 97, basePrice: 500, category: 'Forward', photoUrl: '', presentationPng: '', photoScale: 1, photoOffsetX: 0, photoOffsetY: 0,
    age: '', height: '', preferredFoot: '', bio: '',
  });

  const teamById = new Map(teams.map(t => [t.id, t]));
  const availablePositions = ALLOWED_POSITIONS;

  const filtered = players.filter(p => {
    const matchFilter = filter === 'ALL' || p.status === filter;
    const posUpper = (p.position || '').toUpperCase().trim();
    const matchPos = positionFilter === 'ALL' || posUpper === positionFilter;
    const matchTeam =
      teamFilter === 'ALL' ||
      (teamFilter === 'UNASSIGNED' ? !p.teamId : p.teamId === teamFilter);

    const query = search.trim().toLowerCase();
    if (!query) return matchFilter && matchPos && matchTeam;

    const team = p.teamId ? teamById.get(p.teamId) : null;
    const numStr = String(p.number ?? '').trim();
    const paddedNum = numStr ? numStr.padStart(2, '0') : '';
    const ovrStr = String(p.overallRating ?? p.rating ?? p.ovr ?? '').trim();
    const searchableFields = [
      p.name || '',
      posUpper,
      p.secondaryPosition || '',
      p.category || '',
      ovrStr,
      numStr,
      paddedNum,
      p.status || '',
      team?.name || 'unassigned free agent',
      team?.shortName || '',
      team?.managerName || '',
    ]
      .join(' ')
      .toLowerCase();

    const tokens = query.split(/\s+/).filter(Boolean);
    const matchSearch = tokens.every(token => {
      if (/^#\d+$/.test(token)) {
        const numQuery = token.slice(1);
        return numStr === numQuery || paddedNum === numQuery.padStart(2, '0') || numStr.startsWith(numQuery);
      }
      return searchableFields.includes(token);
    });

    return matchFilter && matchPos && matchTeam && matchSearch;
  });

  const sortedPlayers =
    sortBy === 'DEFAULT'
      ? filtered
      : [...filtered].sort((a, b) => {
          const diff = getPlayerRatingValue(b) - getPlayerRatingValue(a);
          return sortBy === 'RATING_DESC' ? diff : -diff;
        });

  const cycleRatingSort = () => {
    setSortBy(prev =>
      prev === 'RATING_DESC' ? 'RATING_ASC' : prev === 'RATING_ASC' ? 'DEFAULT' : 'RATING_DESC'
    );
  };

  const visibleSelectedCount = sortedPlayers.filter(p => selectedIdSet.has(p.id)).length;
  const allVisibleSelected = sortedPlayers.length > 0 && visibleSelectedCount === sortedPlayers.length;

  const toggleSelectPlayer = (playerId) => {
    setSelectedPlayerIds(prev =>
      prev.includes(playerId) ? prev.filter(id => id !== playerId) : [...prev, playerId]
    );
  };

  const toggleSelectAllVisible = () => {
    if (sortedPlayers.length === 0) return;
    const visibleIds = sortedPlayers.map(p => p.id);
    if (allVisibleSelected) {
      const visibleSet = new Set(visibleIds);
      setSelectedPlayerIds(prev => prev.filter(id => !visibleSet.has(id)));
    } else {
      setSelectedPlayerIds(prev => Array.from(new Set([...prev, ...visibleIds])));
    }
  };

  const clearSelectedPlayers = () => setSelectedPlayerIds([]);

  const handleOpen = (player = null) => {
    if (player) {
      setEditingPlayer(player);
      setFormData({
        ...player,
        position: normalizePosition(player.position),
        overallRating: player.overallRating ?? player.rating ?? player.ovr ?? 97,
        photoUrl: player.photoUrl || '',
        presentationPng: player.presentationPng || '',
        photoScale: player.photoScale || 1,
        photoOffsetX: player.photoOffsetX || 0,
        photoOffsetY: player.photoOffsetY || 0,
        age: player.age || '',
        height: player.height || '',
        preferredFoot: player.preferredFoot || '',
        bio: player.bio || ''
      });
    } else {
      setEditingPlayer(null);
      setFormData({
        name: '',
        number: `${players.length + 1}`,
        position: 'CF',
        overallRating: 97,
        basePrice: tournament?.minBid || 500,
        category: 'Forward',
        photoUrl: '',
        presentationPng: '',
        photoScale: 1,
        photoOffsetX: 0,
        photoOffsetY: 0,
        age: '',
        height: '',
        preferredFoot: 'Right',
        bio: '',
      });
    }
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const finalData = { ...formData };
    const parsedRating = Math.max(1, Math.min(99, parseInt(finalData.overallRating, 10) || 97));
    finalData.overallRating = parsedRating;
    finalData.rating = parsedRating;
    finalData.position = normalizePosition(finalData.position);
    finalData.category = getCategoryForPosition(finalData.position);

    // Optimize oversized base64 images cleanly while enhancing low-res cutouts (stored safely in IndexedDB)
    if (finalData.photoUrl && finalData.photoUrl.startsWith('data:image') && finalData.photoUrl.length > 650000) {
      finalData.photoUrl = await compressImageDataUrl(finalData.photoUrl, 1600, 0.95);
    }
    if (finalData.presentationPng && finalData.presentationPng.startsWith('data:image') && finalData.presentationPng.length > 650000) {
      finalData.presentationPng = await compressImageDataUrl(finalData.presentationPng, 1600, 0.95);
    }

    if (editingPlayer) updatePlayer(editingPlayer.id, finalData);
    else addPlayer(finalData);
    setShowModal(false);
  };

  const handleCSVImport = (e) => {
    e.preventDefault();
    const imported = playerService.parseCSV(csvText);
    if (imported.length > 0) {
      playerService.importBulkPlayers(imported);
      if (refreshData) refreshData();
      setShowCSVModal(false);
      setCsvText('');
    } else {
      setAlertState({ title: 'Invalid CSV Format', message: 'Use: Name, Position, BasePrice, Number on each line.', type: 'danger' });
    }
  };

  const soldCount     = players.filter(p => p.status === 'SOLD').length;
  const upcomingCount = players.filter(p => p.status === 'UPCOMING').length;
  const unsoldCount   = players.filter(p => p.status === 'UNSOLD').length;

  return (
    <div className="w-full p-3 sm:p-6 md:p-8 min-h-full overflow-y-auto pb-28 sm:pb-12">

      {/* ── HEADER ── */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6 pb-5 border-b border-[var(--border-subtle)]">
        <div>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: 12, fontWeight: 700, color: 'var(--spl-blue-light)', letterSpacing: '0.25em', marginBottom: 8, textTransform: 'uppercase' }}>
            PLAYER DATABASE & ROSTER
          </div>
          <h1 style={{ fontFamily: 'var(--font-broadcast)', fontSize: 'clamp(28px, 4vw, 48px)', color: '#fff', lineHeight: 0.95, letterSpacing: '0.01em', textTransform: 'uppercase' }}>
            Player Pool
          </h1>
          <div className="flex flex-wrap gap-4 sm:gap-6 mt-3">
            {[
              { label: 'Total', value: players.length, color: 'var(--text-secondary)' },
              { label: 'Upcoming', value: upcomingCount, color: 'var(--spl-blue-light)' },
              { label: 'Sold', value: soldCount, color: '#22C55E' },
              { label: 'Unsold', value: unsoldCount, color: '#EF4444' },
            ].map(s => (
              <div key={s.label} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontFamily: 'var(--font-broadcast)', fontSize: 24, color: s.color, lineHeight: 1 }}>{s.value}</span>
                <span style={{ fontFamily: 'var(--font-display)', fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '0.12em' }}>{s.label.toUpperCase()}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5 items-center">
          <button
            onClick={selectedPlayers.length > 0 ? handleDownloadSelectedCards : handleDownloadAllCardsZip}
            disabled={players.length === 0 || !!exportProgress || isDownloadingSingle}
            className="btn-ghost flex-1 sm:flex-none justify-center"
            style={{
              padding: '10px 18px',
              fontSize: 13,
              gap: 8,
              opacity: players.length === 0 ? 0.5 : 1,
              borderColor: selectedPlayers.length > 0 ? 'rgba(56, 189, 248, 0.5)' : undefined,
              color: selectedPlayers.length > 0 ? '#7DD3FC' : undefined,
            }}
            title={selectedPlayers.length > 0 ? 'Download selected player cards' : "Download all players' HD card images as a ZIP file"}
          >
            <Download className="w-4 h-4" />
            {exportProgress
              ? `Exporting ${exportProgress.current}/${exportProgress.total}...`
              : selectedPlayers.length === 1
                ? 'Download Selected (PNG)'
                : selectedPlayers.length > 1
                  ? `Download Selected (${selectedPlayers.length} .zip)`
                  : 'Download Cards (.zip)'}
          </button>
          <button onClick={() => setShowCSVModal(true)} className="btn-ghost flex-1 sm:flex-none justify-center" style={{ padding: '10px 18px', fontSize: 13, gap: 8 }}>
            <Upload className="w-4 h-4" />
            Import CSV
          </button>
          <button onClick={() => handleOpen()} className="btn-primary flex-1 sm:flex-none justify-center" style={{ padding: '10px 20px', fontSize: 14, gap: 8 }}>
            <Plus className="w-4 h-4" />
            Add Player
          </button>
        </div>
      </div>

      {/* ── EMPTY BANNER (shown when player count is 0) ── */}
      {players.length === 0 && (
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 sm:p-6 mb-6 rounded-xl border border-blue-600/30 bg-gradient-to-r from-blue-900/20 to-emerald-950/20">
          <div>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 15, fontWeight: 700, color: '#fff', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              No players currently registered
            </div>
            <div style={{ fontFamily: 'var(--font-body)', fontSize: 13, color: 'var(--text-secondary)' }}>
              Add individual players or use the bulk CSV importer to populate your auction roster.
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button onClick={() => setShowCSVModal(true)} className="btn-ghost" style={{ padding: '8px 16px', fontSize: 12 }}>
              Import CSV
            </button>
            <button onClick={() => handleOpen()} className="btn-primary" style={{ padding: '8px 18px', fontSize: 13 }}>
              + Add Player
            </button>
          </div>
        </div>
      )}

      {/* ── FILTERS ── */}
      <div className="w-full flex flex-col lg:flex-row gap-3 lg:items-center justify-between mb-5">
        {/* Status tabs */}
        <div className="flex flex-wrap gap-1.5 bg-[var(--spl-panel)] p-1.5 rounded-lg border border-[var(--border-subtle)] shrink-0">
          {['ALL', 'UPCOMING', 'SOLD', 'UNSOLD'].map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              style={{
                padding: '7px 16px', borderRadius: 6, border: 'none',
                fontFamily: 'var(--font-display)', fontSize: 12, fontWeight: 700,
                letterSpacing: '0.08em', cursor: 'pointer',
                background: filter === f ? 'var(--spl-blue)' : 'transparent',
                color: filter === f ? '#fff' : 'var(--text-muted)',
                transition: 'background 0.15s, color 0.15s',
              }}
            >
              {f}
            </button>
          ))}
        </div>

        <div className="flex-1 flex flex-wrap gap-2.5 items-center lg:justify-end">
          {/* Position Filter */}
          <select
            value={positionFilter}
            onChange={e => setPositionFilter(e.target.value)}
            aria-label="Filter by position"
            style={{
              padding: '9px 12px',
              background: 'var(--spl-panel)', border: '1px solid var(--border-default)',
              borderRadius: 6, color: positionFilter === 'ALL' ? 'var(--text-secondary)' : '#fff',
              fontFamily: 'var(--font-display)', fontSize: 12, fontWeight: 700, letterSpacing: '0.06em', outline: 'none',
              cursor: 'pointer',
            }}
          >
            <option value="ALL">ALL POSITIONS</option>
            {availablePositions.map(pos => (
              <option key={pos} value={pos}>{pos}</option>
            ))}
          </select>

          {/* Team Filter */}
          <select
            value={teamFilter}
            onChange={e => setTeamFilter(e.target.value)}
            aria-label="Filter by team"
            style={{
              padding: '9px 12px',
              background: 'var(--spl-panel)', border: '1px solid var(--border-default)',
              borderRadius: 6, color: teamFilter === 'ALL' ? 'var(--text-secondary)' : '#fff',
              fontFamily: 'var(--font-display)', fontSize: 12, fontWeight: 700, letterSpacing: '0.06em', outline: 'none',
              cursor: 'pointer', maxWidth: 190,
            }}
          >
            <option value="ALL">ALL TEAMS</option>
            <option value="UNASSIGNED">UNASSIGNED</option>
            {teams.map(t => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>

          {/* Rating Sort */}
          <select
            value={sortBy}
            onChange={e => setSortBy(e.target.value)}
            aria-label="Sort players by rating"
            style={{
              padding: '9px 12px',
              background: 'var(--spl-panel)', border: `1px solid ${sortBy !== 'DEFAULT' ? 'rgba(245, 158, 11, 0.5)' : 'var(--border-default)'}`,
              borderRadius: 6, color: sortBy === 'DEFAULT' ? 'var(--text-secondary)' : 'var(--spl-gold-light)',
              fontFamily: 'var(--font-display)', fontSize: 12, fontWeight: 700, letterSpacing: '0.06em', outline: 'none',
              cursor: 'pointer',
            }}
          >
            <option value="DEFAULT">SORT: DEFAULT</option>
            <option value="RATING_DESC">RATING: HIGH → LOW</option>
            <option value="RATING_ASC">RATING: LOW → HIGH</option>
          </select>

          {/* View toggle */}
          <div style={{ display: 'flex', background: 'var(--spl-panel)', borderRadius: 6, padding: 4, border: '1px solid var(--border-subtle)', gap: 4 }}>
            {[{ mode: 'table', Icon: List }, { mode: 'grid', Icon: Grid }].map(({ mode, Icon }) => (
              <button
                key={mode}
                onClick={() => setViewMode(mode)}
                style={{
                  padding: '6px 10px', borderRadius: 5, border: 'none', cursor: 'pointer',
                  background: viewMode === mode ? 'var(--spl-blue)' : 'transparent',
                  color: viewMode === mode ? '#fff' : 'var(--text-muted)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  transition: 'background 0.15s',
                }}
              >
                <Icon className="w-4 h-4" />
              </button>
            ))}
          </div>

          {/* Search */}
          <div className="relative flex-1 min-w-[210px] sm:max-w-[340px]">
            <Search className="w-4 h-4" style={{
              position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)',
              color: 'var(--text-muted)', pointerEvents: 'none',
            }} />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search name, position, #no, team..."
              className="w-full"
              style={{
                padding: '9px 32px 9px 38px',
                background: 'var(--spl-panel)', border: '1px solid var(--border-default)',
                borderRadius: 6, color: 'var(--text-primary)',
                fontFamily: 'var(--font-body)', fontSize: 13, outline: 'none',
              }}
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                title="Clear search"
                style={{
                  position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)',
                  background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)',
                  display: 'flex', padding: 4,
                }}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ── SELECTION & CARD DOWNLOAD BAR ── */}
      {sortedPlayers.length > 0 && (
        <div
          className="w-full flex flex-wrap items-center justify-between gap-3 mb-4 px-3.5 py-2.5 rounded-lg"
          style={{
            background: selectedPlayers.length > 0 ? 'rgba(14, 165, 233, 0.08)' : 'var(--spl-panel)',
            border: `1px solid ${selectedPlayers.length > 0 ? 'rgba(56, 189, 248, 0.35)' : 'var(--border-subtle)'}`,
          }}
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={toggleSelectAllVisible}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 7,
                padding: '6px 12px', borderRadius: 6, cursor: 'pointer',
                background: allVisibleSelected ? 'rgba(56, 189, 248, 0.2)' : 'var(--spl-elevated)',
                border: `1px solid ${allVisibleSelected ? 'rgba(56, 189, 248, 0.5)' : 'var(--border-default)'}`,
                color: allVisibleSelected ? '#7DD3FC' : 'var(--text-primary)',
                fontFamily: 'var(--font-display)', fontSize: 11, fontWeight: 700, letterSpacing: '0.08em',
              }}
            >
              {allVisibleSelected ? <CheckSquare className="w-3.5 h-3.5" /> : <Square className="w-3.5 h-3.5" />}
              <span>{allVisibleSelected ? `DESELECT ALL (${sortedPlayers.length})` : `SELECT ALL (${sortedPlayers.length})`}</span>
            </button>

            {selectedPlayers.length > 0 ? (
              <>
                <span style={{ fontFamily: 'var(--font-display)', fontSize: 12, fontWeight: 700, color: '#38BDF8', letterSpacing: '0.06em' }}>
                  {selectedPlayers.length} SELECTED
                </span>
                <button
                  type="button"
                  onClick={clearSelectedPlayers}
                  style={{
                    padding: '5px 10px', borderRadius: 5, cursor: 'pointer',
                    background: 'transparent', border: '1px solid var(--border-default)',
                    color: 'var(--text-muted)', fontSize: 11, fontWeight: 600,
                  }}
                >
                  Clear
                </button>
              </>
            ) : (
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                Select players or click <Download className="inline w-3.5 h-3.5 mx-0.5 text-sky-400" /> on any player to download card image
              </span>
            )}
          </div>

          {selectedPlayers.length > 0 && (
            <button
              type="button"
              onClick={handleDownloadSelectedCards}
              disabled={!!exportProgress || isDownloadingSingle}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 7,
                padding: '7px 14px', borderRadius: 6, cursor: exportProgress || isDownloadingSingle ? 'wait' : 'pointer',
                background: 'linear-gradient(90deg, #0284C7, #0EA5E9)',
                border: '1px solid rgba(125, 211, 252, 0.45)',
                color: '#fff', fontFamily: 'var(--font-display)', fontSize: 12, fontWeight: 700, letterSpacing: '0.08em',
              }}
            >
              <Download className="w-3.5 h-3.5" />
              <span>
                {selectedPlayers.length === 1
                  ? 'DOWNLOAD SELECTED CARD (PNG)'
                  : `DOWNLOAD ${selectedPlayers.length} SELECTED CARDS (.ZIP)`}
              </span>
            </button>
          )}
        </div>
      )}

      {/* ── GRID VIEW ── */}
      {viewMode === 'grid' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 250px), 1fr))', gap: 20, justifyItems: 'center' }}>
          {sortedPlayers.length > 0 ? sortedPlayers.map(player => {
            const team = teams.find(t => t.id === player.teamId);
            const isSelected = selectedIdSet.has(player.id);
            return (
              <div
                key={player.id}
                style={{
                  position: 'relative', width: '100%', maxWidth: 300, display: 'flex', flexDirection: 'column', alignItems: 'center',
                  borderRadius: 12, padding: 6,
                  outline: isSelected ? '2px solid #38BDF8' : 'none',
                  background: isSelected ? 'rgba(56, 189, 248, 0.08)' : 'transparent',
                }}
              >
                <button
                  type="button"
                  onClick={() => toggleSelectPlayer(player.id)}
                  title={isSelected ? 'Deselect player' : 'Select player'}
                  style={{
                    position: 'absolute', top: 10, right: 10, zIndex: 35,
                    width: 28, height: 28, borderRadius: 6, cursor: 'pointer',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    background: isSelected ? '#0284C7' : 'rgba(0,0,0,0.75)',
                    border: `1px solid ${isSelected ? '#7DD3FC' : 'rgba(255,255,255,0.2)'}`,
                    color: '#fff',
                  }}
                >
                  {isSelected ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4" />}
                </button>
                <div style={{
                  position: 'absolute', top: 10, left: 10, zIndex: 30,
                  display: 'flex', gap: 6,
                  background: 'rgba(0,0,0,0.85)', borderRadius: 6, padding: '5px 7px',
                  backdropFilter: 'blur(6px)', border: '1px solid var(--border-subtle)',
                  opacity: 0, transition: 'opacity 0.15s',
                }}
                  className="card-actions"
                >
                  <button onClick={() => setPreviewPlayer(player)} title="Preview" style={{ padding: 5, background: 'none', border: 'none', cursor: 'pointer', color: 'var(--spl-gold-light)' }}>
                    <Eye className="w-4 h-4" />
                  </button>
                  <button onClick={() => handleDownloadSingleCard(player)} title="Download Card PNG" style={{ padding: 5, background: 'none', border: 'none', cursor: 'pointer', color: '#38BDF8' }}>
                    <Download className="w-4 h-4" />
                  </button>
                  <button onClick={() => handleOpen(player)} title="Edit" style={{ padding: 5, background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)' }}>
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button onClick={() => setPlayerToDelete(player)} title="Delete" style={{ padding: 5, background: 'none', border: 'none', cursor: 'pointer', color: '#EF4444' }}>
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <EFootballCard player={player} size="md" onClick={() => setPreviewPlayer(player)} />
                {player.status === 'SOLD' && team && (
                  <div style={{ marginTop: 8, textAlign: 'center' }}>
                    <span className="badge-sold" style={{ fontSize: 11, padding: '4px 10px' }}>→ {team.name} · {formatCurrency(player.soldPrice, tournament?.currency)}</span>
                  </div>
                )}
                {player.status === 'UNSOLD' && (
                  <div style={{ marginTop: 8, textAlign: 'center' }}>
                    <span className="badge-unsold" style={{ fontSize: 11, padding: '4px 10px' }}>UNSOLD</span>
                  </div>
                )}
              </div>
            );
          }) : (
            <div style={{ gridColumn: '1 / -1', padding: '60px 0', textAlign: 'center', fontFamily: 'var(--font-display)', fontSize: 14, color: 'var(--text-muted)', letterSpacing: '0.15em' }}>
              NO PLAYERS MATCH FILTER
            </div>
          )}
        </div>
      )}

      {/* ── TABLE VIEW ── */}
      {viewMode === 'table' && (
        <div className="w-full overflow-x-auto bg-[var(--spl-panel)] border border-[var(--border-subtle)] rounded-xl">
          <table style={{ width: '100%', minWidth: 780, borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-default)', background: 'var(--spl-elevated)' }}>
                <th style={{ padding: '14px 12px 14px 18px', width: 42, textAlign: 'center' }}>
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={toggleSelectAllVisible}
                    aria-label="Select all visible players"
                    title="Select all visible players"
                    style={{ width: 16, height: 16, accentColor: '#0EA5E9', cursor: 'pointer' }}
                  />
                </th>
                {['Player', 'Position'].map(h => (
                  <th key={h} style={{
                    padding: '14px 18px', textAlign: 'left',
                    fontFamily: 'var(--font-display)', fontSize: 11, fontWeight: 700,
                    color: 'var(--text-secondary)', letterSpacing: '0.15em', textTransform: 'uppercase',
                  }}>
                    {h}
                  </th>
                ))}
                <th
                  onClick={cycleRatingSort}
                  title="Click to sort by Rating (High to Low / Low to High)"
                  style={{
                    padding: '14px 18px', textAlign: 'left', cursor: 'pointer', userSelect: 'none',
                    fontFamily: 'var(--font-display)', fontSize: 11, fontWeight: 700,
                    color: sortBy !== 'DEFAULT' ? 'var(--spl-gold-light)' : 'var(--text-secondary)',
                    letterSpacing: '0.15em', textTransform: 'uppercase',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <span>Rating</span>
                    {sortBy === 'RATING_DESC' && <ArrowDown className="w-3.5 h-3.5" />}
                    {sortBy === 'RATING_ASC' && <ArrowUp className="w-3.5 h-3.5" />}
                    {sortBy === 'DEFAULT' && <ArrowUpDown className="w-3.5 h-3.5 opacity-60" />}
                  </span>
                </th>
                {['Base Price', 'Status', 'Team', 'Actions'].map(h => (
                  <th key={h} style={{
                    padding: '14px 18px', textAlign: 'left',
                    fontFamily: 'var(--font-display)', fontSize: 11, fontWeight: 700,
                    color: 'var(--text-secondary)', letterSpacing: '0.15em', textTransform: 'uppercase',
                  }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sortedPlayers.map((player, i) => {
                const team = teams.find(t => t.id === player.teamId);
                const posColor = getPosColor(player.position);
                const playerRating = getPlayerRatingValue(player);
                const isSelected = selectedIdSet.has(player.id);
                return (
                  <tr
                    key={player.id}
                    style={{
                      borderBottom: i < sortedPlayers.length - 1 ? '1px solid var(--border-subtle)' : 'none',
                      background: isSelected ? 'rgba(56, 189, 248, 0.08)' : '',
                      transition: 'background 0.12s',
                    }}
                    onMouseEnter={e => e.currentTarget.style.background = isSelected ? 'rgba(56, 189, 248, 0.14)' : 'var(--spl-elevated)'}
                    onMouseLeave={e => e.currentTarget.style.background = isSelected ? 'rgba(56, 189, 248, 0.08)' : ''}
                  >
                    {/* Select */}
                    <td style={{ padding: '14px 12px 14px 18px', textAlign: 'center' }}>
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelectPlayer(player.id)}
                        aria-label={`Select ${player.name}`}
                        style={{ width: 16, height: 16, accentColor: '#0EA5E9', cursor: 'pointer' }}
                      />
                    </td>
                    {/* Player */}
                    <td style={{ padding: '14px 18px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                        <div style={{ width: 44, height: 52, borderRadius: 6, overflow: 'hidden', background: 'radial-gradient(circle at 50% 25%, rgba(26, 86, 219, 0.18), #070A0F 88%)', flexShrink: 0, borderLeft: `3px solid ${posColor}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <ResolvedPlayerImage
                            src={player.photoUrl || player.photo || ''}
                            fallbackSrc={createRealisticPlayerPortrait(player.name, player.position)}
                            alt=""
                            style={{ width: '100%', height: '100%', objectFit: 'contain', objectPosition: 'top center', imageRendering: 'auto', transform: `scale(${player.photoScale || 1})` }}
                            onError={(e) => {
                              e.target.onerror = null;
                              e.target.src = createRealisticPlayerPortrait(player.name, player.position);
                            }}
                          />
                        </div>
                        <div>
                          <div style={{ fontFamily: 'var(--font-display)', fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '0.04em', textTransform: 'uppercase' }}>
                            {player.name}
                          </div>
                          <div style={{ fontFamily: 'var(--font-body)', fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                            #{String(player.number || '10').padStart(2, '0')} · {player.overallRating ?? player.rating ?? player.ovr ?? 97} OVR
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Position */}
                    <td style={{ padding: '14px 18px' }}>
                      <span style={{
                        padding: '3px 8px', borderRadius: 4,
                        background: `${posColor}15`, border: `1px solid ${posColor}30`,
                        fontFamily: 'var(--font-display)', fontSize: 12, fontWeight: 700,
                        color: posColor, letterSpacing: '0.08em',
                      }}>
                        {(player.position || 'CF').toUpperCase()}
                      </span>
                    </td>

                    {/* Rating */}
                    <td style={{ padding: '14px 18px' }}>
                      <span style={{
                        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                        minWidth: 38, padding: '3px 8px', borderRadius: 5,
                        background: 'rgba(245, 158, 11, 0.14)', border: '1px solid rgba(245, 158, 11, 0.35)',
                        fontFamily: 'var(--font-display)', fontSize: 13, fontWeight: 800,
                        color: 'var(--spl-gold-light)', letterSpacing: '0.05em',
                      }}>
                        {playerRating}
                      </span>
                    </td>

                    {/* Base Price */}
                    <td style={{ padding: '14px 18px', fontFamily: 'var(--font-display)', fontSize: 15, fontWeight: 700, color: 'var(--spl-gold-light)' }}>
                      {formatCurrency(player.basePrice, tournament?.currency)}
                    </td>

                    {/* Status */}
                    <td style={{ padding: '14px 18px' }}>
                      {player.status === 'SOLD' && <span className="badge-sold">SOLD</span>}
                      {player.status === 'UNSOLD' && <span className="badge-unsold">UNSOLD</span>}
                      {player.status === 'UPCOMING' && <span className="badge-upcoming">UPCOMING</span>}
                    </td>

                    {/* Team */}
                    <td style={{ padding: '14px 18px' }}>
                      {team ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <div style={{ width: 4, height: 18, borderRadius: 2, background: team.primaryColor }} />
                          <span style={{ fontFamily: 'var(--font-display)', fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>
                            {team.name}
                          </span>
                        </div>
                      ) : (
                        <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>—</span>
                      )}
                    </td>

                    {/* Actions */}
                    <td style={{ padding: '14px 18px' }}>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {[
                          { icon: Eye, action: () => setPreviewPlayer(player), title: 'Preview', color: 'var(--spl-gold-light)' },
                          { icon: Download, action: () => handleDownloadSingleCard(player), title: 'Download Card PNG', color: '#38BDF8' },
                          { icon: Edit2, action: () => handleOpen(player), title: 'Edit', color: 'var(--text-secondary)' },
                          { icon: Trash2, action: () => setPlayerToDelete(player), title: 'Delete', color: '#EF4444' },
                        ].map(({ icon: Icon, action, title, color }) => (
                          <button
                            key={title}
                            onClick={action}
                            title={title}
                            style={{ padding: '7px', background: 'var(--spl-elevated)', border: '1px solid var(--border-subtle)', borderRadius: 5, cursor: 'pointer', color: 'var(--text-muted)', transition: 'color 0.12s' }}
                            onMouseEnter={e => e.currentTarget.style.color = color}
                            onMouseLeave={e => e.currentTarget.style.color = 'var(--text-muted)'}
                          >
                            <Icon className="w-4 h-4" />
                          </button>
                        ))}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {sortedPlayers.length === 0 && (
                <tr>
                  <td colSpan={8} style={{ padding: '50px', textAlign: 'center', fontFamily: 'var(--font-display)', fontSize: 14, color: 'var(--text-muted)', letterSpacing: '0.15em' }}>
                    NO PLAYERS FOUND
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* ── ADD / EDIT MODAL (Expanded 2-Column Studio Layout with Responsive Stacking) ── */}
      {showModal && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 12 }}>
          <div className="bg-[var(--spl-panel)] border border-[var(--border-default)] rounded-xl p-4 sm:p-6 md:p-7 max-w-[920px] w-full max-h-[92vh] shadow-[0_25px_60px_rgba(0,0,0,0.85)] flex flex-col overflow-y-auto">
            {/* Modal Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18, paddingBottom: 14, borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ width: 4, height: 26, borderRadius: 2, background: 'var(--spl-gold-light, #f59e0b)' }} />
                <div>
                  <h3 style={{ fontFamily: 'var(--font-broadcast)', fontSize: 24, color: '#fff', letterSpacing: '0.03em', lineHeight: 1 }}>
                    {editingPlayer ? 'EDIT PLAYER' : 'REGISTER PLAYER'}
                  </h3>
                  <div style={{ fontFamily: 'var(--font-display)', fontSize: 10, fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '0.15em', textTransform: 'uppercase', marginTop: 3 }}>
                    {editingPlayer ? 'Modify player profile, card photo & auction attributes' : 'Add new player to the tournament transfer & auction pool'}
                  </div>
                </div>
              </div>
              <button 
                onClick={() => setShowModal(false)} 
                style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 6, cursor: 'pointer', color: 'var(--text-muted)', padding: 6, display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.15s' }}
                onMouseEnter={e => { e.currentTarget.style.color = '#fff'; e.currentTarget.style.background = 'rgba(255,255,255,0.1)'; }}
                onMouseLeave={e => { e.currentTarget.style.color = 'var(--text-muted)'; e.currentTarget.style.background = 'rgba(255,255,255,0.05)'; }}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form with Responsive 2-Column Studio Layout */}
            <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-[minmax(0,420px)_1fr] gap-6 items-start">
              {/* Left Column: Live Card Studio & Photo Alignment */}
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <PlayerImageUploader
                  photoUrl={formData.photoUrl}
                  presentationPng={formData.presentationPng}
                  photoScale={formData.photoScale || 1}
                  photoOffsetX={formData.photoOffsetX || 0}
                  photoOffsetY={formData.photoOffsetY || 0}
                  onChangePhoto={newUrl => setFormData(prev => ({ ...prev, photoUrl: newUrl }))}
                  onChangePresentationPng={newCutout => setFormData(prev => ({ ...prev, presentationPng: newCutout }))}
                  onChangePhotoScale={newScale => setFormData(prev => ({ ...prev, photoScale: newScale }))}
                  onChangePhotoOffsetX={newX => setFormData(prev => ({ ...prev, photoOffsetX: newX }))}
                  onChangePhotoOffsetY={newY => setFormData(prev => ({ ...prev, photoOffsetY: newY }))}
                  playerName={formData.name}
                  playerPosition={formData.position}
                  playerRating={formData.overallRating}
                />
              </div>

              {/* Right Column: Player Information & Form Actions */}
              <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {/* Full Name */}
                  <div>
                    <label style={{ fontFamily: 'var(--font-display)', fontSize: 9, fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '0.2em', display: 'block', marginBottom: 5 }}>
                      FULL NAME
                    </label>
                    <input
                      type="text"
                      value={formData.name}
                      onChange={e => setFormData({ ...formData, name: e.target.value })}
                      required
                      placeholder="e.g. Lionel Messi"
                      className="input-field"
                      style={{ padding: '8px 12px' }}
                    />
                  </div>

                  {/* Jersey # & Position */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <div>
                      <label style={{ fontFamily: 'var(--font-display)', fontSize: 9, fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '0.2em', display: 'block', marginBottom: 5 }}>
                        JERSEY #
                      </label>
                      <input 
                        type="text" 
                        value={formData.number} 
                        onChange={e => setFormData({ ...formData, number: e.target.value })} 
                        required 
                        placeholder="10"
                        className="input-field" 
                        style={{ padding: '8px 12px' }} 
                      />
                    </div>
                    <div>
                      <label style={{ fontFamily: 'var(--font-display)', fontSize: 9, fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '0.2em', display: 'block', marginBottom: 5 }}>
                        POSITION
                      </label>
                      <select 
                        value={formData.position} 
                        onChange={e => setFormData({ ...formData, position: e.target.value })} 
                        className="input-field" 
                        style={{ padding: '8px 12px' }}
                      >
                        {ALLOWED_POSITIONS.map(p => (
                          <option key={p} value={p}>{p}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Rating & Base Price */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <div>
                      <label style={{ fontFamily: 'var(--font-display)', fontSize: 9, fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '0.2em', display: 'block', marginBottom: 5 }}>
                        RATING (1–99)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={99}
                        value={formData.overallRating}
                        onChange={e => {
                          const raw = e.target.value;
                          if (raw === '') {
                            setFormData({ ...formData, overallRating: '' });
                            return;
                          }
                          const num = Math.max(1, Math.min(99, parseInt(raw, 10) || 1));
                          setFormData({ ...formData, overallRating: num });
                        }}
                        required
                        placeholder="97"
                        className="input-field"
                        style={{ padding: '8px 12px' }}
                      />
                    </div>
                    <div>
                      <label style={{ fontFamily: 'var(--font-display)', fontSize: 9, fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '0.2em', display: 'block', marginBottom: 5 }}>
                        BASE PRICE ({tournament?.currency || '$'})
                      </label>
                      <input 
                        type="number" 
                        value={formData.basePrice} 
                        onChange={e => setFormData({ ...formData, basePrice: parseInt(e.target.value, 10) || 0 })} 
                        required 
                        className="input-field" 
                        style={{ padding: '8px 12px' }} 
                      />
                    </div>
                  </div>

                  {/* Optional Attributes: Age, Height, Foot */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
                    <div>
                      <label style={{ fontFamily: 'var(--font-display)', fontSize: 9, fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '0.2em', display: 'block', marginBottom: 5 }}>
                        AGE
                      </label>
                      <input 
                        type="number" 
                        value={formData.age} 
                        onChange={e => setFormData({ ...formData, age: e.target.value })} 
                        className="input-field" 
                        style={{ padding: '8px 12px' }} 
                        placeholder="Optional" 
                      />
                    </div>
                    <div>
                      <label style={{ fontFamily: 'var(--font-display)', fontSize: 9, fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '0.2em', display: 'block', marginBottom: 5 }}>
                        HEIGHT
                      </label>
                      <input 
                        type="text" 
                        value={formData.height} 
                        onChange={e => setFormData({ ...formData, height: e.target.value })} 
                        className="input-field" 
                        style={{ padding: '8px 12px' }} 
                        placeholder="e.g. 6'1" 
                      />
                    </div>
                    <div>
                      <label style={{ fontFamily: 'var(--font-display)', fontSize: 9, fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '0.2em', display: 'block', marginBottom: 5 }}>
                        FOOT
                      </label>
                      <select 
                        value={formData.preferredFoot} 
                        onChange={e => setFormData({ ...formData, preferredFoot: e.target.value })} 
                        className="input-field" 
                        style={{ padding: '8px 12px' }}
                      >
                        <option value="">—</option>
                        <option value="Right">Right</option>
                        <option value="Left">Left</option>
                        <option value="Both">Both</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Form Action Buttons */}
                <div style={{ display: 'flex', gap: 10, paddingTop: 6, marginTop: 'auto' }}>
                  <button 
                    type="button" 
                    onClick={() => setShowModal(false)} 
                    className="btn-ghost" 
                    style={{ flex: 1, padding: '10px 0', fontSize: 13 }}
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit" 
                    className="btn-primary" 
                    style={{ flex: 1, padding: '10px 0', fontSize: 13 }}
                  >
                    {editingPlayer ? 'Save Changes' : 'Register Player'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── CSV MODAL ── */}
      {showCSVModal && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div style={{ background: 'var(--spl-panel)', border: '1px solid var(--border-default)', borderRadius: 10, padding: '28px 30px', maxWidth: 480, width: '100%' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 style={{ fontFamily: 'var(--font-broadcast)', fontSize: 22, color: '#fff' }}>IMPORT CSV</h3>
              <button onClick={() => setShowCSVModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <p style={{ fontFamily: 'var(--font-body)', fontSize: 12, color: 'var(--text-muted)', marginBottom: 12 }}>
              Format: <code style={{ color: 'var(--spl-gold-light)' }}>Name, Position, BasePrice, Number</code> (one per line)
            </p>
            <form onSubmit={handleCSVImport} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <textarea
                rows={6}
                value={csvText}
                onChange={e => setCsvText(e.target.value)}
                placeholder={"Ronaldo, ST, 1500, 7\nMessi, RW, 1500, 10"}
                className="input-field"
                style={{ padding: '10px 12px', fontFamily: 'monospace', fontSize: 12, resize: 'vertical' }}
                required
              />
              <div style={{ display: 'flex', gap: 10 }}>
                <button type="button" onClick={() => setShowCSVModal(false)} className="btn-ghost" style={{ flex: 1, padding: '10px 0', fontSize: 13 }}>Cancel</button>
                <button type="submit" className="btn-primary" style={{ flex: 1, padding: '10px 0', fontSize: 13 }}>Import Players</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── PROJECTOR PREVIEW MODAL ── */}
      {previewPlayer && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 50,
            backgroundImage:
              "radial-gradient(ellipse 68% 60% at 50% 48%, rgba(14, 165, 233, 0.16) 0%, rgba(4, 7, 15, 0.84) 65%, rgba(2, 4, 10, 0.96) 100%), url('/assets/stedium/stedium2.png')",
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <div style={{
            position: 'absolute', top: 16, right: 16, zIndex: 60,
            display: 'flex', alignItems: 'center', gap: 10,
          }}>
            <button
              onClick={() => handleDownloadSingleCard(previewPlayer)}
              disabled={isDownloadingSingle}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 6,
                padding: '6px 12px', borderRadius: 5, cursor: isDownloadingSingle ? 'wait' : 'pointer',
                background: 'rgba(14,165,233,0.18)', border: '1px solid rgba(56,189,248,0.45)',
                color: '#7DD3FC', fontSize: 12, fontWeight: 700, letterSpacing: '0.04em',
                opacity: isDownloadingSingle ? 0.65 : 1,
              }}
              title="Download this player card as HD PNG"
            >
              <Download className="w-3.5 h-3.5" />
              {isDownloadingSingle ? 'Exporting...' : 'Download PNG'}
            </button>
            <span style={{
              fontFamily: 'var(--font-display)', fontSize: 10, fontWeight: 700,
              color: 'var(--spl-orange-light)', letterSpacing: '0.2em',
              background: 'rgba(234,88,12,0.15)', border: '1px solid rgba(234,88,12,0.3)',
              padding: '4px 10px', borderRadius: 3,
            }}>
              PROJECTOR PREVIEW
            </span>
            <button
              onClick={() => setPreviewPlayer(null)}
              style={{ padding: 8, background: 'var(--spl-panel)', border: '1px solid var(--border-default)', borderRadius: 5, cursor: 'pointer', color: 'var(--text-secondary)', display: 'flex' }}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div style={{ flex: 1 }}>
            <PlayerCardShowcase player={previewPlayer} tournament={tournament} stage="INTRO" />
          </div>
        </div>
      )}

      {/* Batch Cards ZIP Export Progress Modal */}
      {exportProgress && (
        <div
          style={{
            position: 'fixed', inset: 0, zIndex: 1200,
            background: 'rgba(5, 8, 18, 0.84)', backdropFilter: 'blur(6px)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16,
          }}
        >
          <div
            className="spl-card"
            style={{
              width: '100%', maxWidth: 440, padding: '24px 26px',
              background: 'var(--spl-surface)', border: '1px solid rgba(56,189,248,0.28)',
              boxShadow: '0 24px 64px rgba(0,0,0,0.65)',
            }}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2.5">
                <Download className="w-5 h-5 text-sky-400" />
                <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 18, fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '0.04em' }}>
                  EXPORTING PLAYER CARDS
                </h3>
              </div>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 13, fontWeight: 700, color: '#38BDF8' }}>
                {exportProgress.current} / {exportProgress.total}
              </span>
            </div>

            <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 14, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              Rendering <strong style={{ color: 'var(--text-primary)' }}>{exportProgress.playerName}</strong> (960×1320 HD PNG)
            </p>

            <div style={{ width: '100%', height: 10, borderRadius: 999, background: 'rgba(255,255,255,0.08)', overflow: 'hidden', marginBottom: 18 }}>
              <div
                style={{
                  height: '100%',
                  width: `${exportProgress.total > 0 ? Math.round((exportProgress.current / exportProgress.total) * 100) : 0}%`,
                  background: 'linear-gradient(90deg, #0284C7, #38BDF8)',
                  transition: 'width 120ms ease-out',
                }}
              />
            </div>

            <div className="flex justify-end">
              <button
                onClick={handleCancelExport}
                className="btn-ghost"
                style={{ padding: '7px 16px', fontSize: 12 }}
              >
                Cancel Export
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Confirm Delete Player Modal */}
      <ConfirmModal
        isOpen={!!playerToDelete}
        onClose={() => setPlayerToDelete(null)}
        onConfirm={() => {
          if (playerToDelete) {
            deletePlayer(playerToDelete.id);
            setPlayerToDelete(null);
          }
        }}
        title="Delete Player"
        message={`Are you sure you want to delete ${playerToDelete?.name || 'this player'}? This action cannot be undone.`}
        confirmText="Delete Player"
        type="danger"
      />

      {/* Alert Modal */}
      <ConfirmModal
        isOpen={!!alertState}
        onClose={() => setAlertState(null)}
        onConfirm={() => setAlertState(null)}
        title={alertState?.title || 'Notice'}
        message={alertState?.message || ''}
        type={alertState?.type || 'info'}
        isAlert={true}
      />
    </div>
  );
};
