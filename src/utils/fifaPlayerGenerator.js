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

  // Clean matte black silhouette shadow (blends cleanly onto any card theme without graphic outlines)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 440" width="400" height="440">
    <defs>
      <linearGradient id="sil-black-${hash}" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="#05070B" stop-opacity="0.88" />
        <stop offset="72%" stop-color="#070A10" stop-opacity="0.82" />
        <stop offset="100%" stop-color="#070A10" stop-opacity="0" />
      </linearGradient>
    </defs>
    <!-- Shoulders -->
    <path d="M 64 440 C 72 328, 120 294, 170 280 L 230 280 C 280 294, 328 328, 336 440 Z"
          fill="url(#sil-black-${hash})" />
    <!-- Neck -->
    <path d="M 176 232 L 224 232 L 228 286 L 172 286 Z" fill="url(#sil-black-${hash})" />
    <!-- Head -->
    <ellipse cx="200" cy="170" rx="52" ry="66" fill="url(#sil-black-${hash})" />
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
