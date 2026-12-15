// Realistic FIFA / EA FC Ultimate Team Card Generator & Team Logo Generator

export const generateFUTStats = (position, basePrice) => {
  // Base stats calculation based on position & value
  const base = Math.min(94, Math.max(72, Math.floor(70 + (basePrice / 100) * 3)));
  
  let pac = base, sho = base, pas = base, dri = base, def = base, phy = base;

  switch (position) {
    case 'ST':
    case 'LW':
    case 'RW':
      pac = Math.min(97, base + 6);
      sho = Math.min(95, base + 5);
      pas = base - 2;
      dri = Math.min(94, base + 4);
      def = Math.max(35, base - 35);
      phy = base + 1;
      break;
    case 'AM':
    case 'CM':
      pac = base + 1;
      sho = base;
      pas = Math.min(96, base + 7);
      dri = Math.min(94, base + 5);
      def = base - 15;
      phy = base - 5;
      break;
    case 'DM':
    case 'CB':
    case 'LB':
    case 'RB':
      pac = position.includes('B') && !position.includes('C') ? base + 5 : base - 4;
      sho = base - 25;
      pas = base - 5;
      dri = base - 10;
      def = Math.min(96, base + 8);
      phy = Math.min(94, base + 6);
      break;
    case 'GK':
      pac = base + 2; // DIV (Diving)
      sho = base + 4; // HAN (Handling)
      pas = base - 2; // KIC (Kicking)
      dri = base + 5; // REF (Reflexes)
      def = base - 5; // SPD (Speed)
      phy = base + 3; // POS (Positioning)
      break;
    default:
      break;
  }

  return { ovr: base, pac, sho, pas, dri, def, phy };
};

export const createRealisticPlayerPortrait = (name = 'Player', position = 'ST', kitColor = '#1A56DB') => {
  const hash = (name || 'Player').split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
  const cleanName = name.toLowerCase();

  // Real cutouts if available
  if (cleanName.includes('courtois')) {
    return '/assets/players/Thibaut-Courtois-Real-Madrid-Goalkeeper-8226.png';
  }
  if (cleanName.includes('rooney') || cleanName.includes('roony')) {
    return '/assets/players/roony.png';
  }

  const posUpper = (position || 'ST').toUpperCase();
  const accentColor = posUpper === 'GK' ? '#F59E0B' : kitColor || '#1A56DB';
  const rimColor = posUpper === 'GK' ? '#FDE68A' : '#38BDF8';

  // Sleek transparent-background SPL broadcast athletic silhouette (blends seamlessly onto any card theme)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 440" width="400" height="440">
    <defs>
      <linearGradient id="sil-head-${hash}" x1="20%" y1="0%" x2="80%" y2="100%">
        <stop offset="0%" stop-color="#334155" />
        <stop offset="50%" stop-color="#1E293B" />
        <stop offset="100%" stop-color="#0C1220" />
      </linearGradient>
      <linearGradient id="sil-kit-${hash}" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#1A2233" />
        <stop offset="55%" stop-color="#0C1220" />
        <stop offset="100%" stop-color="#070A0F" />
      </linearGradient>
      <linearGradient id="sil-rim-${hash}" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="${rimColor}" stop-opacity="0.85" />
        <stop offset="50%" stop-color="#F59E0B" stop-opacity="0.7" />
        <stop offset="100%" stop-color="${accentColor}" stop-opacity="0.85" />
      </linearGradient>
      <radialGradient id="sil-aura-${hash}" cx="50%" cy="42%" r="48%">
        <stop offset="0%" stop-color="${rimColor}" stop-opacity="0.22" />
        <stop offset="100%" stop-color="${rimColor}" stop-opacity="0" />
      </radialGradient>
      <filter id="sil-shadow-${hash}" x="-10%" y="-10%" width="120%" height="120%">
        <feDropShadow dx="0" dy="8" stdDeviation="10" flood-color="#000000" flood-opacity="0.65" />
      </filter>
    </defs>

    <!-- Subtle radial broadcast aura (transparent edges) -->
    <circle cx="200" cy="185" r="175" fill="url(#sil-aura-${hash})" />

    <g filter="url(#sil-shadow-${hash})">
      <!-- Athletic Shoulders & Pro Kit -->
      <path d="M 48 440 C 56 322, 108 286, 166 274 L 234 274 C 292 286, 344 322, 352 440 Z"
            fill="url(#sil-kit-${hash})" stroke="url(#sil-rim-${hash})" stroke-width="2.5" />

      <!-- Shoulder Broadcast Stripes -->
      <path d="M 102 308 Q 145 292 172 282" stroke="${rimColor}" stroke-width="2.5" stroke-opacity="0.45" fill="none" stroke-linecap="round" />
      <path d="M 298 308 Q 255 292 228 282" stroke="#F59E0B" stroke-width="2.5" stroke-opacity="0.45" fill="none" stroke-linecap="round" />

      <!-- Sharp V-Neck Collar -->
      <path d="M 152 276 L 200 332 L 248 276 L 234 272 L 200 314 L 166 272 Z" fill="url(#sil-rim-${hash})" opacity="0.9" />

      <!-- SPL Chest Shield Emblem -->
      <path d="M 244 334 L 264 340 L 264 358 C 264 370 244 378 244 378 C 244 378 224 370 224 358 L 224 340 Z"
            fill="#070A0F" stroke="#F59E0B" stroke-width="1.8" opacity="0.9" />
      <polygon points="244,344 248,352 256,352 250,357 252,365 244,360 236,365 238,357 232,352 240,352"
               fill="#F59E0B" opacity="0.95" />

      <!-- Neck -->
      <path d="M 172 226 L 228 226 L 234 282 Q 200 308 166 282 Z" fill="url(#sil-head-${hash})" />

      <!-- Head & Jawline Silhouette -->
      <path d="M 146 156 C 144 102, 168 78, 200 78 C 232 78, 256 102, 254 156 C 254 206, 234 246, 200 250 C 166 246, 146 206, 146 156 Z"
            fill="url(#sil-head-${hash})" stroke="url(#sil-rim-${hash})" stroke-width="2.2" />

      <!-- Subtle Hair & Brow Contour Highlight -->
      <path d="M 152 138 C 154 96, 174 82, 200 82 C 226 82, 246 96, 248 138 C 234 114, 218 106, 200 106 C 182 106, 166 114, 152 138 Z"
            fill="#0C1220" opacity="0.85" />
      <path d="M 162 96 Q 200 78 238 96" stroke="#F59E0B" stroke-width="1.6" stroke-opacity="0.4" fill="none" />
    </g>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
};

export const createTeamLogoSvg = (teamName = 'Team', shortName = 'SPL', primaryColor = '#F59E0B') => {
  const hash = (teamName || 'SPL').split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 240" width="200" height="240">
    <defs>
      <linearGradient id="crest-bg-${hash}" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${primaryColor}" />
        <stop offset="100%" stop-color="#0f172a" />
      </linearGradient>
      <filter id="shadow-${hash}">
        <feDropShadow dx="0" dy="4" stdDeviation="6" flood-color="#000000" flood-opacity="0.6"/>
      </filter>
    </defs>
    <!-- Outer Shield Frame -->
    <path d="M 100 10 L 180 40 L 180 140 C 180 190 100 230 100 230 C 100 230 20 190 20 140 L 20 40 Z" fill="url(#crest-bg-${hash})" stroke="#ffffff" stroke-width="4" filter="url(#shadow-${hash})" />
    <!-- Inner Border -->
    <path d="M 100 22 L 168 48 L 168 135 C 168 178 100 212 100 212 C 100 212 32 178 32 135 L 32 48 Z" fill="none" stroke="rgba(255,255,255,0.4)" stroke-width="2" />
    <!-- Star top -->
    <path d="M 100 32 L 103 40 L 111 40 L 105 45 L 107 53 L 100 48 L 93 53 L 95 45 L 89 40 L 97 40 Z" fill="#F59E0B" />
    <!-- Short Code Text -->
    <text x="100" y="115" font-family="Impact, sans-serif" font-size="38" font-weight="900" fill="#ffffff" text-anchor="middle" letter-spacing="2" filter="drop-shadow(0 2px 4px rgba(0,0,0,0.8))">${(shortName || 'SPL').substring(0, 4)}</text>
    <!-- Football icon -->
    <circle cx="100" cy="165" r="18" fill="#ffffff" stroke="${primaryColor}" stroke-width="3" />
    <polygon points="100,153 108,160 105,170 95,170 92,160" fill="#0f172a" />
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
};
