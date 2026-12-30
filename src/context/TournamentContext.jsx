import React, { createContext, useContext, useState, useEffect } from 'react';
import { tournamentService } from '../services/tournamentService';
import { teamService } from '../services/teamService';
import { playerService } from '../services/playerService';
import { storageService } from '../services/storageService';
import { auctionService } from '../services/auctionService';

import { broadcastBus } from '../utils/broadcastChannel';
import { preloadAllPlayerMedia } from '../services/playerMediaCache.jsx';

const TournamentContext = createContext(null);

export const TournamentProvider = ({ children }) => {
  const [tournament, setTournament] = useState(null);
  const [teams, setTeams] = useState([]);
  const [players, setPlayers] = useState([]);
  const [history, setHistory] = useState([]);

  const refreshData = () => {
    setTournament(tournamentService.getTournament());
    setTeams(teamService.getTeams());
    setPlayers(playerService.getPlayers());
    setHistory(storageService.getAuctionHistory());
  };

  useEffect(() => {
    preloadAllPlayerMedia();
    refreshData();
    const handleUpdate = () => refreshData();
    window.addEventListener('storage', handleUpdate);
    window.addEventListener('teams-updated', handleUpdate);
    window.addEventListener('players-updated', handleUpdate);
    window.addEventListener('history-updated', handleUpdate);
    window.addEventListener('tournament-updated', handleUpdate);

    const unsub = broadcastBus.subscribe((msg) => {
      if (msg?.type === 'TOURNAMENT_UPDATED') {
        refreshData();
      }
    });

    return () => {
      window.removeEventListener('storage', handleUpdate);
      window.removeEventListener('teams-updated', handleUpdate);
      window.removeEventListener('players-updated', handleUpdate);
      window.removeEventListener('history-updated', handleUpdate);
      window.removeEventListener('tournament-updated', handleUpdate);
      if (unsub) unsub();
    };
  }, []);

  const updateTournament = (updates) => {
    const updated = tournamentService.updateTournament(updates);
    setTournament(updated);
    return updated;
  };

  const setCurrency = (currency) => {
    return updateTournament({ currency });
  };

  const addTeam = (teamData) => {
    const newTeam = teamService.createTeam(teamData);
    setTeams(teamService.getTeams());
    return newTeam;
  };

  const updateTeam = (id, updates) => {
    const updated = teamService.updateTeam(id, updates);
    setTeams(teamService.getTeams());
    return updated;
  };

  const deleteTeam = (id) => {
    teamService.deleteTeam(id);
    setTeams(teamService.getTeams());
  };

  const addPlayer = (playerData) => {
    const newPlayer = playerService.createPlayer(playerData);
    setPlayers(playerService.getPlayers());
    return newPlayer;
  };

  const updatePlayer = (id, updates) => {
    const updated = playerService.updatePlayer(id, updates);
    setPlayers(playerService.getPlayers());
    return updated;
  };

  const deletePlayer = (id) => {
    playerService.deletePlayer(id);
    setPlayers(playerService.getPlayers());
  };

  const importBulkPlayers = (list) => {
    const imported = playerService.importBulkPlayers(list);
    setPlayers(playerService.getPlayers());
    return imported;
  };

  const resetAllData = () => {
    storageService.resetAllData();
    refreshData();
  };

  const resetAllTransfers = () => {
    const result = auctionService.resetAllTransfers();
    refreshData();
    return result;
  };

  const revertTransfer = (id) => {
    const result = auctionService.revertTransferById(id);
    refreshData();
    return result;
  };

  const setAllTeamsStartingBudget = (newBudget) => {
    const budget = Number(newBudget) || (tournament?.defaultBudget || 5000);
    const currentTeams = teamService.getTeams();
    const updated = currentTeams.map(t => {
      const spent = Number(t.totalSpent) || 0;
      return {
        ...t,
        startingBudget: budget,
        totalSpent: spent,
        currentBalance: budget - spent
      };
    });
    storageService.saveTeams(updated);
    setTeams(updated);
    return updated;
  };

  return (
    <TournamentContext.Provider
      value={{
        tournament,
        teams,
        players,
        history,
        refreshData,
        updateTournament,
        addTeam,
        updateTeam,
        deleteTeam,
        setAllTeamsStartingBudget,
        addPlayer,
        updatePlayer,
        deletePlayer,
        importBulkPlayers,
        resetAllData,
        resetAllTransfers,
        revertTransfer,
        setCurrency
      }}
    >
      {children}
    </TournamentContext.Provider>
  );
};

export const useTournament = () => useContext(TournamentContext);
