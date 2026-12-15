import React from 'react';
import { useTournament } from '../../context/TournamentContext';
import { storageService } from '../../services/storageService';
import { TotalSportsLogo } from './TotalSportsLogo';

/**
 * SPLLogo — Official Total Sports / Custom Event Logo
 * Renders custom tournament logo if set, or the vector Total Sports combination icon mark.
 */
export const SPLLogo = ({ size = 40, className = '', style = {}, showGlow = false, customLogo }) => {
  const ctx = useTournament();
  const contextTourn = ctx?.tournament;

  // Resolve logo: explicit customLogo prop -> tournament from context -> tournament from storage
  const effectiveLogo = customLogo !== undefined 
    ? customLogo 
    : (contextTourn?.logoUrl || (typeof window !== 'undefined' ? storageService.getTournament()?.logoUrl : ''));

  if (effectiveLogo) {
    return (
      <div
        className={className}
        style={{
          position: 'relative',
          width: size,
          height: size,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          filter: showGlow ? 'drop-shadow(0 0 16px rgba(255, 255, 255, 0.45))' : 'none',
          ...style
        }}
      >
        <img
          src={effectiveLogo}
          alt="Tournament Event Logo"
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'contain',
            borderRadius: style?.borderRadius || '0px'
          }}
        />
      </div>
    );
  }

  return (
    <div
      className={className}
      style={{
        position: 'relative',
        width: size,
        height: size,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        filter: showGlow ? 'drop-shadow(0 0 16px rgba(217, 249, 77, 0.3))' : 'none',
        ...style
      }}
    >
      <TotalSportsLogo variant="icon" size={size} theme="dark" />
    </div>
  );
};

