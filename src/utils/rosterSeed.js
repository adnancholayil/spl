import { createRealisticPlayerPortrait } from './fifaPlayerGenerator.js';

export const CUSTOM_ROSTER_NAMES = [
  'Fahad p',
  'Ramshad',
  'SAFVAN',
  'MOHAMMED SABIQ.K',
  'Nadhir',
  'Habeeb rahman.c',
  'YAHYA. K',
  'SHIBIN FARHAN',
  'Farooq c',
  'Muhammed Sinan p',
  'Mohammed faseeh A',
  'Ashil',
  'Hhhhh',
  'FAVAZ P',
  'ADHIL CHEMBAN',
  'Muad',
  'Fayiz',
  'Muad',
  'Aman dp',
  'Khaleel',
  'SALMAN RASHID k',
  'Shamnad. E',
  'Muhammed Aflah PP',
  'MUHAMMED JASIM P',
  'Muhammed shabeeh',
  'Midlaj c',
  'Mohammed farhan.p',
  'Mohammed farhan.p',
  'MUHAMMED IRFAN P',
  'Hashim.c',
  'Nadhir',
  'Irfan',
  'JAMSHEER BABU',
  'Muhammed afnan',
  'SALEEM KV',
  'Najad k',
  'SAKARIYA KANDAPPAN',
  'HARSHAD UP',
  'Muhammed rafi. C',
  'Muhammad swalih dp',
  'FAVAS K',
  'Muhammed hisham',
  'MISHAB K',
  'Muhammad ajmal. P',
  'Suji jr',
  'HAMEED. PP',
  'AMJAD. PP',
  'ABDUL JALEEL PP',
  'Minhaj',
  'BILAL K',
  'Arsalan',
  'Nimir c',
];

const OUTFIELD_POSITIONS = ['ST', 'LW', 'RW', 'AM', 'CM', 'DM', 'CAM', 'CDM', 'CB', 'LB', 'RB'];

function getCategoryForPosition(position) {
  if (['CB', 'LB', 'RB'].includes(position)) return 'Defender';
  if (['AM', 'CM', 'DM', 'CAM', 'CDM'].includes(position)) return 'Midfielder';
  return 'Forward';
}

function getRatedOutfieldStats(position) {
  if (['CB', 'LB', 'RB'].includes(position)) {
    return { pac: 94, sho: 82, pas: 93, dri: 91, def: 98, phy: 97 };
  }
  if (['AM', 'CM', 'DM', 'CAM', 'CDM'].includes(position)) {
    return { pac: 95, sho: 93, pas: 98, dri: 97, def: 86, phy: 92 };
  }
  return { pac: 98, sho: 97, pas: 93, dri: 97, def: 62, phy: 91 };
}

function buildShuffledJerseyPool(existingPlayers = []) {
  const used = new Set(
    existingPlayers.map((p) => Number(p?.number)).filter((n) => Number.isFinite(n))
  );
  const available = [];
  for (let n = 1; n <= 99; n++) {
    if (!used.has(n)) available.push(n);
  }
  for (let i = available.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [available[i], available[j]] = [available[j], available[i]];
  }
  return available;
}

export function buildCustomRosterPlayers(existingPlayers = []) {
  const jerseyPool = buildShuffledJerseyPool(existingPlayers);
  const stamp = Date.now();

  return CUSTOM_ROSTER_NAMES.map((rawName, idx) => {
    const name = rawName.trim();
    const position = OUTFIELD_POSITIONS[Math.floor(Math.random() * OUTFIELD_POSITIONS.length)];
    const category = getCategoryForPosition(position);
    const number = jerseyPool[idx] ?? ((idx % 99) + 1);

    return {
      id: `p-roster-${stamp}-${idx}`,
      name,
      number,
      position,
      basePrice: 1,
      overallRating: 97,
      rating: 97,
      age: 22,
      category,
      stats: getRatedOutfieldStats(position),
      shortBio: 'Registered tournament player.',
      photoUrl: createRealisticPlayerPortrait(name, position),
      presentationPng: '',
      photoScale: 1,
      photoOffsetX: 0,
      photoOffsetY: 0,
      status: 'UPCOMING',
      teamId: null,
      soldPrice: 0,
    };
  });
}
