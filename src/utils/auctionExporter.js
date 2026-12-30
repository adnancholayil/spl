import { createZipBlob } from './zipBuilder.js';

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const CSV_MIME = 'text/csv;charset=utf-8;';

function sanitizeFilename(raw, fallback = 'export') {
  const clean = String(raw || fallback)
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return clean || fallback;
}

function stripInvalidXmlControlChars(str) {
  let out = '';
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (
      code === 0x09 ||
      code === 0x0a ||
      code === 0x0d ||
      (code >= 0x20 && code <= 0xd7ff) ||
      (code >= 0xe000 && code <= 0xfffd)
    ) {
      out += str[i];
    }
  }
  return out;
}

function escapeXml(value) {
  return stripInvalidXmlControlChars(String(value ?? ''))
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function sanitizeSheetName(name, used) {
  let clean = String(name || 'Sheet')
    .replace(/[\\/*?:[\]]/g, ' ')
    .trim()
    .slice(0, 31) || 'Sheet';
  let candidate = clean;
  let n = 2;
  while (used.has(candidate.toLowerCase())) {
    const suffix = `_${n++}`;
    candidate = `${clean.slice(0, 31 - suffix.length)}${suffix}`;
  }
  used.add(candidate.toLowerCase());
  return candidate;
}

function colIndexToLetter(colIdx) {
  let n = colIdx + 1;
  let s = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    s = String.fromCharCode(65 + rem) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function escapeCsvCell(val) {
  if (val === null || val === undefined) return '';
  const str = String(val);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsvBytes(headers = [], rows = []) {
  const lines = [];
  if (headers.length > 0) {
    lines.push(headers.map(escapeCsvCell).join(','));
  }
  for (const row of rows) {
    lines.push(row.map(escapeCsvCell).join(','));
  }
  // Prepend UTF-8 BOM so Excel renders currency symbols (e.g. ₹) and Unicode names cleanly
  const content = '\uFEFF' + lines.join('\r\n') + '\r\n';
  return new TextEncoder().encode(content);
}

function buildWorksheetXml(sheet) {
  const rows = sheet.rows || [];
  const freezeHeader = sheet.freezeHeader !== false;
  const maxCols = rows.reduce((m, r) => Math.max(m, r.length), 1);
  const colWidths = new Array(maxCols).fill(10);

  for (const row of rows) {
    for (let c = 0; c < row.length; c++) {
      const raw = row[c] && typeof row[c] === 'object' && 'v' in row[c] ? row[c].v : row[c];
      const len = String(raw ?? '').length;
      colWidths[c] = Math.min(54, Math.max(colWidths[c], len + 4));
    }
  }

  const colsXml = colWidths
    .map(
      (w, idx) =>
        `<col min="${idx + 1}" max="${idx + 1}" width="${w}" customWidth="1"/>`
    )
    .join('');

  const lastRef = `${colIndexToLetter(maxCols - 1)}${Math.max(1, rows.length)}`;

  const sheetDataXml = rows
    .map((row, rIdx) => {
      const rowNum = rIdx + 1;
      const isHeader = Boolean(sheet.headerRows ? sheet.headerRows.includes(rIdx) : rIdx === 0);
      const isSection = Boolean(sheet.sectionRows && sheet.sectionRows.includes(rIdx));

      const cellsXml = row
        .map((cell, cIdx) => {
          const ref = `${colIndexToLetter(cIdx)}${rowNum}`;
          const obj = cell && typeof cell === 'object' && 'v' in cell ? cell : { v: cell };
          const val = obj.v;

          if (val === null || val === undefined || val === '') {
            const style = obj.s ?? (isHeader ? 1 : isSection ? 3 : 0);
            return `<c r="${ref}" s="${style}"/>`;
          }

          if (typeof val === 'number' && Number.isFinite(val)) {
            const style = obj.s ?? (isHeader ? 1 : isSection ? 3 : 2);
            return `<c r="${ref}" t="n" s="${style}"><v>${val}</v></c>`;
          }

          const style = obj.s ?? (isHeader ? 1 : isSection ? 3 : rIdx % 2 === 0 && !isHeader ? 4 : 0);
          return `<c r="${ref}" t="inlineStr" s="${style}"><is><t xml:space="preserve">${escapeXml(val)}</t></is></c>`;
        })
        .join('');

      return `<row r="${rowNum}"${isHeader ? ' ht="24" customHeight="1"' : ''}>${cellsXml}</row>`;
    })
    .join('');

  const viewsXml = freezeHeader
    ? '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'
    : '<sheetViews><sheetView workbookViewId="0"/></sheetViews>';

  const autoFilterXml =
    sheet.autoFilterRange || (freezeHeader && rows.length > 1)
      ? `<autoFilter ref="${sheet.autoFilterRange || `A1:${lastRef}`}"/>`
      : '';

  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    `<dimension ref="A1:${lastRef}"/>` +
    viewsXml +
    '<sheetFormatPr defaultRowHeight="19"/>' +
    `<cols>${colsXml}</cols>` +
    `<sheetData>${sheetDataXml}</sheetData>` +
    autoFilterXml +
    '</worksheet>'
  );
}

/**
 * Generates an ECMA-376 multi-sheet Excel `.xlsx` Blob using zero-dependency PKZIP builder.
 */
export function createXlsxBlob(sheets = []) {
  const encoder = new TextEncoder();
  const usedNames = new Set();
  const normalizedSheets = sheets.map((s, idx) => ({
    ...s,
    name: sanitizeSheetName(s.name || `Sheet${idx + 1}`, usedNames),
  }));

  const stylesXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<fonts count="3">' +
    '<font><sz val="11"/><color rgb="FF0F172A"/><name val="Calibri"/></font>' +
    '<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>' +
    '<font><b/><sz val="11"/><color rgb="FF0F172A"/><name val="Calibri"/></font>' +
    '</fonts>' +
    '<fills count="5">' +
    '<fill><patternFill patternType="none"/></fill>' +
    '<fill><patternFill patternType="gray125"/></fill>' +
    '<fill><patternFill patternType="solid"><fgColor rgb="FF0F172A"/></patternFill></fill>' +
    '<fill><patternFill patternType="solid"><fgColor rgb="FFE2E8F0"/></patternFill></fill>' +
    '<fill><patternFill patternType="solid"><fgColor rgb="FFF8FAFC"/></patternFill></fill>' +
    '</fills>' +
    '<borders count="2">' +
    '<border><left/><right/><top/><bottom/><diagonal/></border>' +
    '<border>' +
    '<left style="thin"><color rgb="FFCBD5E1"/></left>' +
    '<right style="thin"><color rgb="FFCBD5E1"/></right>' +
    '<top style="thin"><color rgb="FFCBD5E1"/></top>' +
    '<bottom style="thin"><color rgb="FFCBD5E1"/></bottom>' +
    '<diagonal/>' +
    '</border>' +
    '</borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="5">' +
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>' +
    '<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="left"/></xf>' +
    '<xf numFmtId="3" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="right"/></xf>' +
    '<xf numFmtId="0" fontId="2" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>' +
    '<xf numFmtId="0" fontId="0" fillId="4" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>' +
    '</cellXfs>' +
    '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
    '</styleSheet>';

  const contentTypesXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
    '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
    normalizedSheets
      .map(
        (_, i) =>
          `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
      )
      .join('') +
    '</Types>';

  const rootRelsXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
    '</Relationships>';

  const workbookXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
    '<sheets>' +
    normalizedSheets
      .map(
        (s, i) =>
          `<sheet name="${escapeXml(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`
      )
      .join('') +
    '</sheets>' +
    '</workbook>';

  const stylesRelId = `rId${normalizedSheets.length + 1}`;
  const workbookRelsXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    normalizedSheets
      .map(
        (_, i) =>
          `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`
      )
      .join('') +
    `<Relationship Id="${stylesRelId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
    '</Relationships>';

  const entries = [
    { name: '[Content_Types].xml', data: encoder.encode(contentTypesXml) },
    { name: '_rels/.rels', data: encoder.encode(rootRelsXml) },
    { name: 'xl/workbook.xml', data: encoder.encode(workbookXml) },
    { name: 'xl/_rels/workbook.xml.rels', data: encoder.encode(workbookRelsXml) },
    { name: 'xl/styles.xml', data: encoder.encode(stylesXml) },
    ...normalizedSheets.map((sheet, i) => ({
      name: `xl/worksheets/sheet${i + 1}.xml`,
      data: encoder.encode(buildWorksheetXml(sheet)),
    })),
  ];

  const zipBlob = createZipBlob(entries);
  return new Blob([zipBlob], { type: XLSX_MIME });
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function resolvePlayerOvr(player) {
  if (player.overallRating) return Number(player.overallRating);
  if (player.rating) return Number(player.rating);
  if (player.ovr) return Number(player.ovr);
  if (player.stats && typeof player.stats === 'object') {
    const vals = Object.values(player.stats).map(Number).filter(Number.isFinite);
    if (vals.length > 0) return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
  }
  return 97;
}

function resolvePhotoSourceLabel(photoUrl) {
  if (!photoUrl) return 'None';
  if (String(photoUrl).startsWith('idb://')) return 'IndexedDB HD';
  if (String(photoUrl).startsWith('data:image/svg')) return 'Generated Portrait';
  if (String(photoUrl).startsWith('data:')) return 'Uploaded Image';
  return String(photoUrl);
}

function resolveHttpPhotoUrl(photoUrl) {
  if (!photoUrl) return '';
  const str = String(photoUrl).trim();
  return /^https?:\/\//i.test(str) ? str : '';
}

function resolvePositionCategory(pos, fallbackCategory) {
  const p = String(pos || '').toUpperCase().trim();
  if (p === 'GK' || p.includes('GOALKEEPER')) return 'Goalkeeper';
  if (['CB', 'LB', 'RB', 'LWB', 'RWB', 'LCB', 'RCB'].includes(p) || p.includes('DEF')) return 'Defender';
  if (['CMF', 'CM', 'AM', 'DM', 'CDM', 'CAM', 'LM', 'RM'].includes(p) || p.includes('MID')) return 'Midfielder';
  if (['CF', 'LW', 'RW', 'ST', 'LF', 'RF', 'SS'].includes(p) || p.includes('FORW') || p.includes('ATT')) return 'Forward';
  const cat = String(fallbackCategory || '').trim();
  if (['Goalkeeper', 'Defender', 'Midfielder', 'Forward'].includes(cat)) return cat;
  return 'Forward';
}

function formatCompactPlayerId(rawId, idx, usedIds) {
  const raw = String(rawId || '').trim();
  let candidate = /^[A-Za-z0-9_-]{1,20}$/.test(raw)
    ? raw
    : `SPL-${String(idx + 1).padStart(3, '0')}`;

  if (usedIds.has(candidate.toLowerCase())) {
    let suffix = 2;
    while (usedIds.has(`${candidate.slice(0, 16)}-${suffix}`.toLowerCase())) {
      suffix++;
    }
    candidate = `${candidate.slice(0, 16)}-${suffix}`;
  }
  usedIds.add(candidate.toLowerCase());
  return candidate;
}

/**
 * Normalizes tournament, teams, players, and auction history into complete structured tables.
 */
export function buildExportDatasets({ tournament = {}, teams = [], players = [], history = [] } = {}) {
  const currency = tournament?.currency || '$';
  const tourneyName = tournament?.name || 'TOTAL SPORTS AUCTION';
  const teamById = new Map((teams || []).map((t) => [t.id, t]));
  const playerById = new Map((players || []).map((p) => [p.id, p]));
  const usedPlayerIds = new Set();

  // 1. Players Dataset (importer-friendly headers + all details, current club, manager & prices)
  const playersHeaders = [
    'S.No',
    'ID',
    'Name',
    'Jersey #',
    'Position',
    'Tactical Role',
    'Secondary Position',
    'Category',
    'OVR Rating',
    'Status',
    'Current Club',
    'Club Code',
    'Club Manager',
    'Base Price',
    'Sold Price',
    'Price Difference',
    'Currency',
    'Age',
    'Phone',
    'Email',
    'Height',
    'Preferred Foot',
    'PAC / DIV',
    'SHO / HAN',
    'PAS / KIC',
    'DRI / REF',
    'DEF / SPD',
    'PHY / POS',
    'Bio',
    'Photo URL',
    'Photo Type',
  ];

  const playersRows = (players || []).map((p, idx) => {
    const club = p.teamId ? teamById.get(p.teamId) : null;
    const isGK = String(p.position || '').toUpperCase() === 'GK';
    const basePrice = Number(p.basePrice) || 0;
    const soldPrice = p.status === 'SOLD' ? Number(p.soldPrice) || 0 : 0;
    const stats = p.stats || {};
    const exportId = formatCompactPlayerId(p.id, idx, usedPlayerIds);
    const positionRole = resolvePositionCategory(p.position, p.category);
    const secondaryRole = p.secondaryPosition ? resolvePositionCategory(p.secondaryPosition) : '';

    return [
      idx + 1,
      exportId,
      p.name || '',
      p.number !== undefined && p.number !== '' ? Number(p.number) || String(p.number) : '',
      positionRole,
      (p.position || 'CF').toUpperCase(),
      secondaryRole,
      positionRole,
      resolvePlayerOvr(p),
      p.status || 'UPCOMING',
      club ? club.name : 'Unassigned',
      club ? club.shortName || '' : '',
      club ? club.managerName || club.manager || 'Unassigned' : '',
      basePrice,
      soldPrice,
      p.status === 'SOLD' ? soldPrice - basePrice : 0,
      currency,
      p.age !== undefined && p.age !== '' ? Number(p.age) || String(p.age) : '',
      p.phone || '',
      p.email || '',
      p.height || '',
      p.preferredFoot || '',
      isGK ? (stats.div ?? stats.pac ?? '') : (stats.pac ?? ''),
      isGK ? (stats.han ?? stats.sho ?? '') : (stats.sho ?? ''),
      isGK ? (stats.kic ?? stats.pas ?? '') : (stats.pas ?? ''),
      isGK ? (stats.ref ?? stats.dri ?? '') : (stats.dri ?? ''),
      isGK ? (stats.spd ?? stats.def ?? '') : (stats.def ?? ''),
      isGK ? (stats.pos ?? stats.phy ?? '') : (stats.phy ?? ''),
      p.bio || p.shortBio || '',
      resolveHttpPhotoUrl(p.photoUrl),
      resolvePhotoSourceLabel(p.photoUrl),
    ];
  });

  // 2. Teams & Managers Dataset (budgets, spent, remaining balance, player count, full squad list)
  const teamsHeaders = [
    'S.No',
    'Club ID',
    'Club Name',
    'Short Code',
    'Manager Name',
    `Starting Budget (${currency})`,
    `Total Spent (${currency})`,
    `Remaining Balance (${currency})`,
    'Budget Used (%)',
    'Players Bought',
    `Avg Price / Player (${currency})`,
    'Highest Signing',
    'Primary Color',
    'Secondary Color',
    'Squad Players (Full List)',
  ];

  const teamsRows = (teams || []).map((t, idx) => {
    const squad = (players || []).filter((p) => p.teamId === t.id);
    const startingBudget = Number(t.startingBudget) || Number(tournament?.defaultBudget) || 0;
    const computedSpent = squad.reduce((sum, p) => sum + (Number(p.soldPrice) || 0), 0);
    const totalSpent = Number.isFinite(Number(t.totalSpent)) ? Number(t.totalSpent) : computedSpent;
    const currentBalance =
      Number.isFinite(Number(t.currentBalance)) ? Number(t.currentBalance) : startingBudget - totalSpent;
    const usedPct = startingBudget > 0 ? Math.round((totalSpent / startingBudget) * 1000) / 10 : 0;
    const avgPrice = squad.length > 0 ? Math.round(totalSpent / squad.length) : 0;

    let highestPlayer = null;
    for (const sp of squad) {
      if (!highestPlayer || (Number(sp.soldPrice) || 0) > (Number(highestPlayer.soldPrice) || 0)) {
        highestPlayer = sp;
      }
    }

    const squadSummary =
      squad.length > 0
        ? squad
            .map(
              (sp, sIdx) =>
                `${sIdx + 1}. ${sp.name} (${(sp.position || 'ST').toUpperCase()}, #${sp.number || '-'}, OVR ${resolvePlayerOvr(sp)}, ${currency}${Number(sp.soldPrice) || 0})`
            )
            .join(' | ')
        : 'No players bought yet';

    return [
      idx + 1,
      t.id || '',
      t.name || '',
      t.shortName || '',
      t.managerName || 'Unassigned',
      startingBudget,
      totalSpent,
      currentBalance,
      usedPct,
      squad.length || Number(t.playersBought) || 0,
      avgPrice,
      highestPlayer ? `${highestPlayer.name} (${currency}${Number(highestPlayer.soldPrice) || 0})` : '-',
      t.primaryColor || '',
      t.secondaryColor || '',
      squadSummary,
    ];
  });

  // 3. Normalized Team Squad Breakdown (one row per club-player assignment)
  const teamSquadsHeaders = [
    'Club Name',
    'Club Code',
    'Manager Name',
    `Club Starting Budget (${currency})`,
    `Club Total Spent (${currency})`,
    `Club Remaining Balance (${currency})`,
    'Squad #',
    'Player Name',
    'Jersey #',
    'Position',
    'Category',
    'OVR Rating',
    `Base Price (${currency})`,
    `Sold Price (${currency})`,
    'Age',
    'Preferred Foot',
  ];

  const teamSquadsRows = [];
  for (const t of teams || []) {
    const squad = (players || []).filter((p) => p.teamId === t.id);
    const startingBudget = Number(t.startingBudget) || Number(tournament?.defaultBudget) || 0;
    const totalSpent = Number(t.totalSpent) || 0;
    const currentBalance =
      Number.isFinite(Number(t.currentBalance)) ? Number(t.currentBalance) : startingBudget - totalSpent;

    if (squad.length === 0) {
      teamSquadsRows.push([
        t.name || '',
        t.shortName || '',
        t.managerName || 'Unassigned',
        startingBudget,
        totalSpent,
        currentBalance,
        0,
        '(No players signed yet)',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
      ]);
    } else {
      squad.forEach((p, sIdx) => {
        teamSquadsRows.push([
          t.name || '',
          t.shortName || '',
          t.managerName || 'Unassigned',
          startingBudget,
          totalSpent,
          currentBalance,
          sIdx + 1,
          p.name || '',
          p.number !== undefined && p.number !== '' ? Number(p.number) || String(p.number) : '',
          (p.position || 'ST').toUpperCase(),
          p.category || '',
          resolvePlayerOvr(p),
          Number(p.basePrice) || 0,
          Number(p.soldPrice) || 0,
          p.age !== undefined && p.age !== '' ? Number(p.age) || String(p.age) : '',
          p.preferredFoot || '',
        ]);
      });
    }
  }

  // 4. Auction Ledger Dataset (from recorded history + fallback for sold/unsold players without history entry)
  const ledgerHeaders = [
    'Event #',
    'Timestamp',
    'Result',
    'Player Name',
    'Position',
    'Jersey #',
    `Base Price (${currency})`,
    'Winning Club',
    'Club Code',
    'Club Manager',
    `Final Price (${currency})`,
    'Record ID',
  ];

  const historyList = Array.isArray(history) ? history : [];
  const recordedPlayerIds = new Set(historyList.map((h) => h.playerId).filter(Boolean));
  const combinedHistory = [...historyList];

  for (const p of players || []) {
    if ((p.status === 'SOLD' || p.status === 'UNSOLD') && !recordedPlayerIds.has(p.id)) {
      const club = p.teamId ? teamById.get(p.teamId) : null;
      combinedHistory.push({
        id: `sync-${p.id}`,
        playerId: p.id,
        playerName: p.name,
        playerPosition: p.position,
        teamId: p.teamId,
        teamName: club ? club.name : 'Unsold',
        finalPrice: p.status === 'SOLD' ? Number(p.soldPrice) || 0 : 0,
        timestamp: '',
        status: p.status,
      });
    }
  }

  const ledgerRows = combinedHistory.map((h, idx) => {
    const player = h.playerId ? playerById.get(h.playerId) : null;
    const club = h.teamId ? teamById.get(h.teamId) : null;
    const ts = h.timestamp ? new Date(h.timestamp).toLocaleString() : '-';
    return [
      idx + 1,
      ts,
      h.status || 'SOLD',
      h.playerName || player?.name || '',
      (h.playerPosition || player?.position || '').toUpperCase(),
      player?.number !== undefined && player?.number !== '' ? Number(player.number) || String(player.number) : '',
      player ? Number(player.basePrice) || 0 : '',
      h.status === 'SOLD' ? (club?.name || h.teamName || 'Unknown') : 'Unsold',
      club?.shortName || '-',
      club?.managerName || '-',
      Number(h.finalPrice) || 0,
      h.id || '',
    ];
  });

  // Summary metrics
  const soldPlayers = (players || []).filter((p) => p.status === 'SOLD');
  const unsoldPlayers = (players || []).filter((p) => p.status === 'UNSOLD');
  const upcomingPlayers = (players || []).filter((p) => p.status !== 'SOLD' && p.status !== 'UNSOLD');
  const totalAuctionSpend = soldPlayers.reduce((sum, p) => sum + (Number(p.soldPrice) || 0), 0);
  const topSale = soldPlayers.reduce(
    (best, p) => (!best || (Number(p.soldPrice) || 0) > (Number(best.soldPrice) || 0) ? p : best),
    null
  );
  const topSaleClub = topSale?.teamId ? teamById.get(topSale.teamId) : null;

  const summaryRows = [
    ['TOURNAMENT & AUCTION SUMMARY', '', '', ''],
    ['Tournament Name', tourneyName, 'Export Date', new Date().toLocaleString()],
    ['Sport / Location', `${tournament?.sport || 'Football'} — ${tournament?.location || 'Arena'}`, 'Currency', currency],
    ['Default Club Budget', Number(tournament?.defaultBudget) || 0, 'Min Bid Increment', Number(tournament?.minIncrement) || 0],
    ['Total Clubs', (teams || []).length, 'Total Players', (players || []).length],
    ['Sold Players', soldPlayers.length, 'Unsold Players', unsoldPlayers.length],
    ['Upcoming Players', upcomingPlayers.length, `Total Auction Spend (${currency})`, totalAuctionSpend],
    [
      'Highest Sale',
      topSale ? `${topSale.name} (${topSaleClub?.name || 'Club'})` : '-',
      `Highest Sale Price (${currency})`,
      topSale ? Number(topSale.soldPrice) || 0 : 0,
    ],
    ['', '', '', ''],
    ledgerHeaders,
    ...ledgerRows,
  ];

  return {
    slug: sanitizeFilename(tourneyName, 'SPL_Auction'),
    currency,
    playersHeaders,
    playersRows,
    teamsHeaders,
    teamsRows,
    teamSquadsHeaders,
    teamSquadsRows,
    ledgerHeaders,
    ledgerRows,
    summaryRows,
    stats: {
      totalPlayers: (players || []).length,
      soldCount: soldPlayers.length,
      unsoldCount: unsoldPlayers.length,
      totalTeams: (teams || []).length,
      ledgerCount: ledgerRows.length,
      totalSpend: totalAuctionSpend,
    },
  };
}

export function exportFullAuctionExcel(contextData) {
  const ds = buildExportDatasets(contextData);
  const workbook = createXlsxBlob([
    {
      name: 'Auction Summary & Log',
      rows: ds.summaryRows,
      freezeHeader: false,
      headerRows: [0, 9],
      sectionRows: [1, 3, 5, 7],
    },
    {
      name: 'Players Details',
      rows: [ds.playersHeaders, ...ds.playersRows],
      freezeHeader: true,
    },
    {
      name: 'Teams & Managers',
      rows: [ds.teamsHeaders, ...ds.teamsRows],
      freezeHeader: true,
    },
    {
      name: 'Team Squads Roster',
      rows: [ds.teamSquadsHeaders, ...ds.teamSquadsRows],
      freezeHeader: true,
    },
  ]);
  triggerDownload(workbook, `${ds.slug}_Complete_Auction.xlsx`);
  return { ...ds.stats, fileType: 'XLSX' };
}

export function exportPlayersCsv(contextData) {
  const ds = buildExportDatasets(contextData);
  const bytes = buildCsvBytes(ds.playersHeaders, ds.playersRows);
  triggerDownload(new Blob([bytes], { type: CSV_MIME }), `${ds.slug}_Players_Details.csv`);
  return { count: ds.playersRows.length, fileType: 'CSV' };
}

export function exportPlayersExcel(contextData) {
  const ds = buildExportDatasets(contextData);
  const workbook = createXlsxBlob([
    {
      name: 'Players Details',
      rows: [ds.playersHeaders, ...ds.playersRows],
      freezeHeader: true,
    },
  ]);
  triggerDownload(workbook, `${ds.slug}_Players_Details.xlsx`);
  return { count: ds.playersRows.length, fileType: 'XLSX' };
}

export function exportTeamsCsv(contextData) {
  const ds = buildExportDatasets(contextData);
  const bytes = buildCsvBytes(ds.teamsHeaders, ds.teamsRows);
  triggerDownload(new Blob([bytes], { type: CSV_MIME }), `${ds.slug}_Teams_Managers.csv`);
  return { count: ds.teamsRows.length, fileType: 'CSV' };
}

export function exportTeamsExcel(contextData) {
  const ds = buildExportDatasets(contextData);
  const workbook = createXlsxBlob([
    {
      name: 'Teams & Managers',
      rows: [ds.teamsHeaders, ...ds.teamsRows],
      freezeHeader: true,
    },
    {
      name: 'Team Squads Roster',
      rows: [ds.teamSquadsHeaders, ...ds.teamSquadsRows],
      freezeHeader: true,
    },
  ]);
  triggerDownload(workbook, `${ds.slug}_Teams_Managers.xlsx`);
  return { count: ds.teamsRows.length, fileType: 'XLSX' };
}

export function exportAuctionLedgerCsv(contextData) {
  const ds = buildExportDatasets(contextData);
  const bytes = buildCsvBytes(ds.ledgerHeaders, ds.ledgerRows);
  triggerDownload(new Blob([bytes], { type: CSV_MIME }), `${ds.slug}_Auction_Ledger.csv`);
  return { count: ds.ledgerRows.length, fileType: 'CSV' };
}

export function exportAuctionLedgerExcel(contextData) {
  const ds = buildExportDatasets(contextData);
  const workbook = createXlsxBlob([
    {
      name: 'Auction Summary & Log',
      rows: ds.summaryRows,
      freezeHeader: false,
      headerRows: [0, 9],
      sectionRows: [1, 3, 5, 7],
    },
  ]);
  triggerDownload(workbook, `${ds.slug}_Auction_Ledger.xlsx`);
  return { count: ds.ledgerRows.length, fileType: 'XLSX' };
}

export function exportAllAuctionCsvZip(contextData) {
  const ds = buildExportDatasets(contextData);
  const zipBlob = createZipBlob([
    { name: `${ds.slug}_Players_Details.csv`, data: buildCsvBytes(ds.playersHeaders, ds.playersRows) },
    { name: `${ds.slug}_Teams_Managers.csv`, data: buildCsvBytes(ds.teamsHeaders, ds.teamsRows) },
    { name: `${ds.slug}_Team_Squads_Roster.csv`, data: buildCsvBytes(ds.teamSquadsHeaders, ds.teamSquadsRows) },
    { name: `${ds.slug}_Auction_Ledger.csv`, data: buildCsvBytes(ds.ledgerHeaders, ds.ledgerRows) },
  ]);
  triggerDownload(zipBlob, `${ds.slug}_All_Auction_CSVs.zip`);
  return { ...ds.stats, fileType: 'ZIP' };
}
