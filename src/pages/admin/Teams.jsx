import React, { useState } from 'react';
import { useTournament } from '../../context/TournamentContext';
import { formatCurrency } from '../../utils/currency';
import { EFootballCard } from '../../components/common/EFootballCard';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { TeamLogoUploader } from '../../components/common/TeamLogoUploader';
import { ManagerPhotoUploader } from '../../components/common/ManagerPhotoUploader';
import { generateTeamCode } from '../../services/teamService';
import { Plus, Edit2, Trash2, X, Users, Sparkles, RotateCcw } from 'lucide-react';

export const Teams = () => {
  const { teams, players, addTeam, updateTeam, deleteTeam, setAllTeamsStartingBudget, tournament } = useTournament();
  const [showModal, setShowModal] = useState(false);
  const [editingTeam, setEditingTeam] = useState(null);
  const [selectedSquad, setSelectedSquad] = useState(null);
  const [deleteConfirmTeam, setDeleteConfirmTeam] = useState(null);
  const [showSyncModal, setShowSyncModal] = useState(false);
  const [isShortCodeCustom, setIsShortCodeCustom] = useState(false);
  const [formData, setFormData] = useState({
    name: '', shortName: '', managerName: '',
    primaryColor: '#1A56DB', secondaryColor: '#0C1220',
    startingBudget: 5000,
    logoUrl: '',
    managerPhotoUrl: ''
  });

  const handleOpenModal = (team = null) => {
    if (team) {
      setEditingTeam(team);
      setFormData({ managerPhotoUrl: '', logoUrl: '', ...team });
      setIsShortCodeCustom(true);
    } else {
      setEditingTeam(null);
      setFormData({
        name: '',
        shortName: '',
        managerName: '',
        primaryColor: '#1A56DB',
        secondaryColor: '#0C1220',
        startingBudget: tournament?.defaultBudget || 5000,
        logoUrl: '',
        managerPhotoUrl: ''
      });
      setIsShortCodeCustom(false);
    }
    setShowModal(true);
  };

  const handleNameChange = (e) => {
    const newName = e.target.value;
    setFormData(prev => ({
      ...prev,
      name: newName,
      // Auto-create short code if user hasn't explicitly customized it
      shortName: !isShortCodeCustom ? generateTeamCode(newName) : prev.shortName
    }));
  };

  const handleShortCodeChange = (e) => {
    const val = e.target.value.toUpperCase();
    setIsShortCodeCustom(val.trim().length > 0);
    setFormData(prev => ({ ...prev, shortName: val }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const finalCode = (formData.shortName && formData.shortName.trim())
      ? formData.shortName.trim().toUpperCase()
      : (generateTeamCode(formData.name) || 'CLUB');

    const startingBudget = (typeof formData.startingBudget === 'number' && !isNaN(formData.startingBudget))
      ? formData.startingBudget
      : (parseInt(formData.startingBudget, 10) || (tournament?.defaultBudget || 5000));

    const totalSpent = editingTeam ? (Number(editingTeam.totalSpent) || 0) : 0;
    const currentBalance = startingBudget - totalSpent;

    const finalData = { 
      ...formData, 
      shortName: finalCode,
      startingBudget,
      totalSpent,
      currentBalance
    };
    if (editingTeam) updateTeam(editingTeam.id, finalData);
    else addTeam(finalData);
    setShowModal(false);
  };

  const defaultTournBudget = tournament?.defaultBudget || 5000;
  const hasUnsyncedBudgets = teams.some(t => t.startingBudget !== defaultTournBudget);

  return (
    <div className="w-full p-3 sm:p-6 md:p-8 min-h-full overflow-y-auto pb-28 sm:pb-12">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7 pb-5 border-b border-[var(--border-subtle)]">
        <div>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: 12, fontWeight: 700, color: 'var(--spl-blue-light)', letterSpacing: '0.25em', marginBottom: 8, textTransform: 'uppercase' }}>
            CLUBS & FRANCHISE MANAGEMENT
          </div>
          <h1 style={{ fontFamily: 'var(--font-broadcast)', fontSize: 'clamp(28px, 4vw, 48px)', color: '#fff', lineHeight: 0.95, textTransform: 'uppercase' }}>
            Registered Clubs
          </h1>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          {hasUnsyncedBudgets && (
            <button
              onClick={() => setShowSyncModal(true)}
              className="btn-ghost flex items-center gap-1.5"
              style={{ padding: '9px 15px', fontSize: 12.5 }}
              title={`Normalize all clubs' budget to ${formatCurrency(defaultTournBudget, tournament?.currency)}`}
            >
              <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
              <span>Set All to {formatCurrency(defaultTournBudget, tournament?.currency)}</span>
            </button>
          )}
          <button onClick={() => handleOpenModal()} className="btn-primary w-full sm:w-auto" style={{ padding: '10px 22px', fontSize: 14, gap: 8 }}>
            <Plus className="w-5 h-5" /> Register Club
          </button>
        </div>
      </div>

      {/* Teams Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 sm:gap-6">
        {teams.map(team => {
          const squad = players.filter(p => p.teamId === team.id);
          const pct = Math.max(0, Math.min(100, (team.currentBalance / team.startingBudget) * 100));
          return (
            <div key={team.id} style={{
              background: 'var(--spl-panel)', border: '1px solid var(--border-subtle)',
              borderRadius: 10, overflow: 'hidden',
              transition: 'border-color 0.15s, transform 0.15s',
              boxShadow: '0 4px 20px rgba(0,0,0,0.25)',
            }}
              onMouseEnter={e => e.currentTarget.style.borderColor = `${team.primaryColor}60`}
              onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--border-subtle)'}
            >
              {/* Color top bar */}
              <div style={{ height: 4, background: team.primaryColor }} />

              <div style={{ padding: '22px 24px' }}>
                {/* Team name row */}
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 18 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                    <div style={{
                      width: 56, height: 56, borderRadius: 8, flexShrink: 0,
                      background: `${team.primaryColor}15`,
                      border: `1px solid ${team.primaryColor}40`,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      overflow: 'hidden', padding: 2
                    }}>
                      {team.logoUrl ? (
                        <img src={team.logoUrl} alt={team.name} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                      ) : (
                        <span style={{ fontFamily: 'var(--font-broadcast)', fontSize: 18, color: team.primaryColor, letterSpacing: '0.02em' }}>
                          {team.shortName || team.name.slice(0, 3).toUpperCase()}
                        </span>
                      )}
                    </div>
                    <div>
                      <div style={{ fontFamily: 'var(--font-display)', fontSize: 18, fontWeight: 700, color: '#fff', letterSpacing: '0.04em', textTransform: 'uppercase' }}>
                        {team.name}
                      </div>
                      <div style={{ fontFamily: 'var(--font-body)', fontSize: 13, color: 'var(--text-muted)', marginTop: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
                        {team.managerPhotoUrl ? (
                          <img src={team.managerPhotoUrl} alt={team.managerName} style={{ width: 20, height: 20, borderRadius: '50%', objectFit: 'cover', border: '1px solid rgba(245,158,11,0.5)' }} />
                        ) : null}
                        <span>Manager: {team.managerName || 'Unassigned'}</span>
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button onClick={() => handleOpenModal(team)} style={{ padding: 8, background: 'var(--spl-elevated)', border: '1px solid var(--border-subtle)', borderRadius: 5, cursor: 'pointer', color: 'var(--text-muted)', display: 'flex', transition: 'color 0.12s' }}
                      onMouseEnter={e => e.currentTarget.style.color = '#fff'} onMouseLeave={e => e.currentTarget.style.color = 'var(--text-muted)'}>
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button onClick={() => setDeleteConfirmTeam(team)} style={{ padding: 8, background: 'var(--spl-elevated)', border: '1px solid var(--border-subtle)', borderRadius: 5, cursor: 'pointer', color: 'var(--text-muted)', display: 'flex', transition: 'color 0.12s' }}
                      onMouseEnter={e => e.currentTarget.style.color = '#EF4444'} onMouseLeave={e => e.currentTarget.style.color = 'var(--text-muted)'}>
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Budget section */}
                <div style={{ background: 'var(--spl-elevated)', border: '1px solid var(--border-subtle)', borderRadius: 8, padding: '16px 18px', marginBottom: 16 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <span style={{ fontFamily: 'var(--font-display)', fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '0.15em', textTransform: 'uppercase' }}>BUDGET REMAINING</span>
                    <span style={{ fontFamily: 'var(--font-broadcast)', fontSize: 26, color: 'var(--spl-gold-light)' }}>
                      {formatCurrency(team.currentBalance, tournament?.currency)}
                    </span>
                  </div>
                  <div style={{ height: 6, background: 'var(--spl-black)', borderRadius: 3, overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${pct}%`, background: team.primaryColor, borderRadius: 3, transition: 'width 0.4s ease' }} />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8 }}>
                    <span style={{ fontFamily: 'var(--font-body)', fontSize: 12, color: 'var(--text-muted)' }}>Spent: {formatCurrency(team.totalSpent || 0, tournament?.currency)}</span>
                    <span style={{ fontFamily: 'var(--font-body)', fontSize: 12, color: 'var(--text-muted)' }}>Total: {formatCurrency(team.startingBudget, tournament?.currency)}</span>
                  </div>
                </div>

                {/* View squad button */}
                <button
                  onClick={() => setSelectedSquad(team)}
                  style={{
                    width: '100%', padding: '11px 0',
                    background: 'var(--spl-elevated)', border: '1px solid var(--border-default)',
                    borderRadius: 6, cursor: 'pointer',
                    fontFamily: 'var(--font-display)', fontSize: 13, fontWeight: 700,
                    color: 'var(--text-secondary)', letterSpacing: '0.08em',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                    transition: 'background 0.12s, color 0.12s',
                  }}
                  onMouseEnter={e => { e.currentTarget.style.background = team.primaryColor + '18'; e.currentTarget.style.color = team.primaryColor; }}
                  onMouseLeave={e => { e.currentTarget.style.background = 'var(--spl-elevated)'; e.currentTarget.style.color = 'var(--text-secondary)'; }}
                >
                  <Users className="w-4 h-4" />
                  View Squad ({squad.length} players)
                </button>
              </div>
            </div>
          );
        })}

        {teams.length === 0 && (
          <div style={{
            gridColumn: '1 / -1', padding: '64px 24px', textAlign: 'center',
            background: 'var(--spl-panel)', border: '1px solid var(--border-subtle)', borderRadius: 10,
          }}>
            <Users className="w-12 h-12 mx-auto mb-4 text-slate-600" />
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 16, fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '0.12em', marginBottom: 12 }}>
              NO CLUBS REGISTERED YET
            </div>
            <button onClick={() => handleOpenModal()} className="btn-primary" style={{ padding: '10px 20px', fontSize: 13 }}>
              + Register First Club
            </button>
          </div>
        )}
      </div>

      {/* ── SQUAD MODAL ── */}
      {selectedSquad && (() => {
        const squadPlayers = players.filter(p => p.teamId === selectedSquad.id);
        return (
          <div style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
            <div style={{ background: 'var(--spl-panel)', border: `1px solid ${selectedSquad.primaryColor}35`, borderRadius: 12, padding: '20px 24px', maxWidth: 1120, width: '100%', maxHeight: '90vh', display: 'flex', flexDirection: 'column', boxShadow: `0 0 60px ${selectedSquad.primaryColor}15` }}>
              {/* Header */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, paddingBottom: 12, borderBottom: `1px solid ${selectedSquad.primaryColor}25`, flexShrink: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{ width: 4, height: 38, borderRadius: 2, background: selectedSquad.primaryColor }} />
                  {selectedSquad.logoUrl && (
                    <img
                      src={selectedSquad.logoUrl}
                      alt={selectedSquad.name}
                      style={{ width: 38, height: 38, objectFit: 'contain', borderRadius: 6 }}
                    />
                  )}
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <h3 style={{ fontFamily: 'var(--font-broadcast)', fontSize: 26, color: '#fff', textTransform: 'uppercase', letterSpacing: '0.02em', lineHeight: 1 }}>{selectedSquad.name}</h3>
                      <span style={{ fontFamily: 'var(--font-display)', fontSize: 11, fontWeight: 800, color: 'var(--spl-blue-light)', background: 'rgba(59,130,246,0.14)', border: '1px solid rgba(59,130,246,0.3)', padding: '2px 8px', borderRadius: 999 }}>
                        {squadPlayers.length} {squadPlayers.length === 1 ? 'PLAYER' : 'PLAYERS'}
                      </span>
                    </div>
                    <div style={{ fontFamily: 'var(--font-body)', fontSize: 12, color: 'var(--text-muted)', marginTop: 3 }}>Manager: {selectedSquad.managerName}</div>
                  </div>
                </div>
                <button onClick={() => setSelectedSquad(null)} style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, cursor: 'pointer', color: 'var(--text-secondary)', padding: 6 }}>
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', padding: '6px 4px 12px' }}>
                {squadPlayers.length > 0 ? (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 236px), 1fr))', gap: 20, justifyItems: 'center', alignItems: 'start' }}>
                    {squadPlayers.map(p => (
                      <div key={p.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                        <EFootballCard
                          player={{ ...p, clubLogo: selectedSquad.logoUrl || p.clubLogo }}
                          size={0.72}
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ padding: '48px', textAlign: 'center', fontFamily: 'var(--font-display)', fontSize: 12, color: 'var(--text-muted)', letterSpacing: '0.15em' }}>
                    NO PLAYERS ACQUIRED YET
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* ── ADD / EDIT MODAL ── */}
      {showModal && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 12 }}>
          <div style={{ background: 'var(--spl-panel)', border: '1px solid var(--border-default)', borderRadius: 10, padding: '20px 24px', maxWidth: 480, width: '100%', maxHeight: '92vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h3 style={{ fontFamily: 'var(--font-broadcast)', fontSize: 22, color: '#fff' }}>
                {editingTeam ? 'EDIT CLUB' : 'REGISTER CLUB'}
              </h3>
              <button onClick={() => setShowModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label style={{ fontFamily: 'var(--font-display)', fontSize: 9, fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '0.2em', display: 'block', marginBottom: 5 }}>Club Name</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={handleNameChange}
                  required
                  placeholder="e.g. Super Villa"
                  className="input-field"
                  style={{ padding: '8px 12px' }}
                />
              </div>
              <div>
                <label style={{ fontFamily: 'var(--font-display)', fontSize: 9, fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '0.2em', display: 'block', marginBottom: 5 }}>Manager / Owner</label>
                <input type="text" value={formData.managerName} onChange={e => setFormData({ ...formData, managerName: e.target.value })} required className="input-field" style={{ padding: '8px 12px' }} />
              </div>

              {/* Manager Photo Upload (Directly below Manager / Owner name) */}
              <div style={{ marginTop: 2, marginBottom: 2 }}>
                <ManagerPhotoUploader 
                  managerPhotoUrl={formData.managerPhotoUrl}
                  onPhotoChange={(url) => setFormData(prev => ({ ...prev, managerPhotoUrl: url }))}
                  managerName={formData.managerName}
                />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 }}>
                    <label style={{ fontFamily: 'var(--font-display)', fontSize: 9, fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '0.2em' }}>Short Code</label>
                    <span style={{ fontSize: 9, color: 'var(--spl-blue-light)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 3 }}>
                      <Sparkles size={10} /> Auto
                    </span>
                  </div>
                  <input
                    type="text"
                    maxLength={4}
                    value={formData.shortName}
                    onChange={handleShortCodeChange}
                    placeholder="Auto (e.g. SVI)"
                    className="input-field"
                    style={{ padding: '8px 12px', textTransform: 'uppercase' }}
                  />
                </div>
                <div>
                  <label style={{ fontFamily: 'var(--font-display)', fontSize: 9, fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '0.2em', display: 'block', marginBottom: 5 }}>Club Color</label>
                  <input type="color" value={formData.primaryColor} onChange={e => setFormData({ ...formData, primaryColor: e.target.value })} className="input-field" style={{ padding: '4px', height: 36, cursor: 'pointer' }} />
                </div>
              </div>

              <div>
                <label style={{ fontFamily: 'var(--font-display)', fontSize: 9, fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '0.2em', display: 'block', marginBottom: 5 }}>
                  Starting Budget ({tournament?.currency || '$'})
                </label>
                <input type="number" value={formData.startingBudget} onChange={e => setFormData({ ...formData, startingBudget: parseInt(e.target.value, 10) })} required className="input-field" style={{ padding: '8px 12px' }} />
              </div>

              {/* Logo Uploader */}
              <div style={{ marginTop: 8 }}>
                <TeamLogoUploader 
                  logoUrl={formData.logoUrl} 
                  onLogoChange={(url) => setFormData(prev => ({ ...prev, logoUrl: url }))} 
                />
              </div>
              <div style={{ display: 'flex', gap: 10, paddingTop: 4 }}>
                <button type="button" onClick={() => setShowModal(false)} className="btn-ghost" style={{ flex: 1, padding: '10px 0', fontSize: 13 }}>Cancel</button>
                <button type="submit" className="btn-primary" style={{ flex: 1, padding: '10px 0', fontSize: 13 }}>{editingTeam ? 'Save Changes' : 'Register Club'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Delete Modal */}
      <ConfirmModal
        isOpen={!!deleteConfirmTeam}
        onClose={() => setDeleteConfirmTeam(null)}
        onConfirm={() => {
          if (deleteConfirmTeam) deleteTeam(deleteConfirmTeam.id);
        }}
        title="Delete Club"
        message={`Are you sure you want to delete ${deleteConfirmTeam?.name || 'this club'}? Any assigned players will become free agents.`}
        confirmText="Delete Club"
        type="danger"
      />

      {/* Confirm Sync All Budgets Modal */}
      <ConfirmModal
        isOpen={showSyncModal}
        onClose={() => setShowSyncModal(false)}
        onConfirm={() => {
          setAllTeamsStartingBudget(defaultTournBudget);
          setShowSyncModal(false);
        }}
        title="Normalize All Club Budgets"
        message={`Set starting budget to ${formatCurrency(defaultTournBudget, tournament?.currency)} for all clubs? Each club's remaining balance will be automatically recalculated based on their player spend.`}
        confirmText="Confirm Sync"
        type="warning"
      />
    </div>
  );
};
