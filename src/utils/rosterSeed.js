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

export const SPL_2027_REGISTRATION_ROSTER = [
  { name: 'ARSHAD UP', aliases: ['arshad up', 'harshad up'] },
  { name: 'FASEEH A', aliases: ['faseeh a', 'mohammed faseeh a', 'muhammed faseeh a'] },
  { name: 'NADHIR', aliases: ['nadhir'] },
  { name: 'SHAMNAD E', aliases: ['shamnad e'] },
  { name: 'SALEEM KV', aliases: ['saleem kv'] },
  { name: 'MUHAD UP', aliases: ['muhad up', 'muad'] },
  { name: 'IRFAN P', aliases: ['irfan p', 'muhammed irfan p', 'mohammed irfan p'] },
  { name: 'ASHIL A', aliases: ['ashil a', 'ashil'] },
  { name: 'SINAN P', aliases: ['sinan p', 'muhammed sinan p', 'mohammed sinan p'] },
  { name: 'HABEEB C', aliases: ['habeeb c', 'habeeb rahman c'] },
  { name: 'RAFI', aliases: ['rafi', 'muhammed rafi c', 'rafi c'] },
  { name: 'SAKARIYA K', aliases: ['sakariya k', 'sakariya kandappan'] },
  { name: 'AFLAH PP', aliases: ['aflah pp', 'muhammed aflah pp'] },
  { name: 'ABID CV', aliases: ['abid cv'] },
  { name: 'IRFAN', aliases: ['irfan'] },
  { name: 'JASIM P', aliases: ['jasim p', 'muhammed jasim p'] },
  { name: 'FAHAD P', aliases: ['fahad p'] },
  { name: 'HASHIM C', aliases: ['hashim c'] },
  { name: 'SAFWAN C', aliases: ['safwan c', 'safvan'] },
  { name: 'SABIQ K', aliases: ['sabiq k', 'mohammed sabiq k'] },
  { name: 'KHALEEL', aliases: ['khaleel'] },
  { name: 'FARHAN P', aliases: ['farhan p', 'mohammed farhan p'] },
  { name: 'FAVAS P', aliases: ['favas p', 'favaz p'] },
  { name: 'MIDLAJ C', aliases: ['midlaj c'] },
  { name: 'YAHYA K', aliases: ['yahya k'] },
  { name: 'ADHIL C', aliases: ['adhil c', 'adhil chemban'] },
  { name: 'FAROOQ C', aliases: ['farooq c'] },
  { name: 'NAJAD K', aliases: ['najad k'] },
  { name: 'SALMAN RASHID', aliases: ['salman rashid', 'salman rashid k'] },
  { name: 'SABEEH A', aliases: ['sabeeh a', 'shabeeh a', 'muhammed shabeeh', 'muhammed sabeeh'] },
  { name: 'FAYIS VV', aliases: ['fayis vv', 'fayiz vv', 'fayiz', 'fayis'] },
  { name: 'AMAN DP', aliases: ['aman dp'] },
  { name: 'AFNAN', aliases: ['afnan', 'muhammed afnan'] },
  { name: 'SHIBIN FARHAN A', aliases: ['shibin farhan a', 'shibin farhan'] },
  { name: 'JAMSHEER', aliases: ['jamsheer', 'jamsheer babu'] },
  { name: 'FAVAS K', aliases: ['favas k'] },
  { name: 'SWALIH DP', aliases: ['swalih dp', 'muhammad swalih dp', 'muhammed swalih dp'] },
  { name: 'MISHAB K', aliases: ['mishab k'] },
  { name: 'SUJITH', aliases: ['sujith', 'suji jr', 'suji'] },
  { name: 'HAMEED PP', aliases: ['hameed pp'] },
  { name: 'HISHAM PP', aliases: ['hisham pp', 'muhammed hisham'] },
  { name: 'AJMAL P', aliases: ['ajmal p', 'muhammad ajmal p', 'muhammed ajmal p'] },
  { name: 'AMJAD PP', aliases: ['amjad pp'] },
  { name: 'ADINAN', aliases: ['adinan'] },
  { name: 'SAFWAN PK', aliases: ['safwan pk', 'safvan pk'] },
  { name: 'MINHAJ K', aliases: ['minhaj k', 'minhaj'] },
  { name: 'JALEEL PP', aliases: ['jaleel pp', 'abdul jaleel pp'] },
  { name: 'ARSALAN', aliases: ['arsalan'] },
  { name: 'NIMIR', aliases: ['nimir', 'nimir c'] },
  { name: 'SWALIH', aliases: ['swalih'] },
  { name: 'SUHAIL', aliases: ['suhail'] },
  { name: 'ASHIQ', aliases: ['ashiq'] },
  { name: 'MUNEER DP', aliases: ['muneer dp'] },
  { name: 'MAJEEDKKA', aliases: ['majeedkka', 'majeed kka', 'majeed'] },
  { name: 'SHAMNAD NK', aliases: ['shamnad nk'] },
  { name: 'FAYIS CHEMMALA', aliases: ['fayis chemmala', 'fayiz chemmala'] },
  { name: 'LUTHFI', aliases: ['luthfi'] },
  { name: 'AJIL', aliases: ['ajil'] },
  { name: 'HASEEB', aliases: ['haseeb'] },
  { name: 'SAMEEH', aliases: ['sameeh'] },
  { name: 'ASLAH', aliases: ['aslah'] },
  { name: 'BILAL', aliases: ['bilal', 'bilal k'] },
];

const OUTFIELD_POSITIONS = ['CB', 'CMF', 'CF', 'LW', 'RW'];

function normalizePlayerKey(name = '') {
  return String(name)
    .toLowerCase()
    .replace(/\./g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getCategoryForPosition(position) {
  if (['CB', 'LB', 'RB'].includes(position)) return 'Defender';
  if (['CMF', 'AM', 'CM', 'DM', 'CAM', 'CDM'].includes(position)) return 'Midfielder';
  return 'Forward';
}

function getRatedOutfieldStats(position) {
  if (['CB', 'LB', 'RB'].includes(position)) {
    return { pac: 94, sho: 82, pas: 93, dri: 91, def: 98, phy: 97 };
  }
  if (['CMF', 'AM', 'CM', 'DM', 'CAM', 'CDM'].includes(position)) {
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

function createSeedPlayerObject(name, number, id, ratingOverride = 97) {
  const position = OUTFIELD_POSITIONS[Math.floor(Math.random() * OUTFIELD_POSITIONS.length)];
  const category = getCategoryForPosition(position);
  const clampedRating = Math.max(1, Math.min(99, Number(ratingOverride) || 97));

  return {
    id,
    name,
    number,
    position,
    basePrice: 1,
    overallRating: clampedRating,
    rating: clampedRating,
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
}

export function buildCustomRosterPlayers(existingPlayers = []) {
  const jerseyPool = buildShuffledJerseyPool(existingPlayers);
  const stamp = Date.now();

  return CUSTOM_ROSTER_NAMES.map((rawName, idx) => {
    const name = rawName.trim();
    const number = jerseyPool[idx] ?? ((idx % 99) + 1);
    const totalIndex = existingPlayers.length + idx;
    const rating = totalIndex >= 10 ? Math.min(99, totalIndex + 1) : 97;
    return createSeedPlayerObject(name, number, `p-roster-${stamp}-${idx}`, rating);
  });
}

export function buildMissing2027Players(existingPlayers = []) {
  const existingKeys = new Set(
    existingPlayers.map((p) => normalizePlayerKey(p?.name)).filter(Boolean)
  );
  const jerseyPool = buildShuffledJerseyPool(existingPlayers);
  const stamp = Date.now();
  const created = [];

  for (let i = 0; i < SPL_2027_REGISTRATION_ROSTER.length; i++) {
    const entry = SPL_2027_REGISTRATION_ROSTER[i];
    const matchKeys = [normalizePlayerKey(entry.name), ...(entry.aliases || [])];
    const alreadyPresent = matchKeys.some((k) => existingKeys.has(k));
    if (alreadyPresent) continue;

    existingKeys.add(normalizePlayerKey(entry.name));
    const number = jerseyPool[created.length] ?? ((created.length % 99) + 1);
    const totalIndex = existingPlayers.length + created.length;
    const rating = totalIndex >= 10 ? Math.min(99, totalIndex + 1) : 97;
    created.push(createSeedPlayerObject(entry.name, number, `p-reg2027-${stamp}-${created.length}`, rating));
  }

  return created;
}

/**
 * Keeps the first 10 players untouched (at 97) and assigns sequential ratings
 * starting from 11 (11, 12, 13...) for all remaining 97-rated players.
 */
export function applySequentialRatingsFromRow11(players = []) {
  if (!Array.isArray(players) || players.length <= 10) {
    return { players, changed: false };
  }

  let nextRating = 11;
  let changed = false;

  const updated = players.map((p, idx) => {
    if (idx < 10) return p;
    const current = Number(p?.overallRating ?? p?.rating ?? p?.ovr ?? 97);
    if (current !== 97) return p;
    const assigned = Math.min(99, nextRating++);
    changed = true;
    return {
      ...p,
      overallRating: assigned,
      rating: assigned,
    };
  });

  return { players: updated, changed };
}
