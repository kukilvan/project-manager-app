// Row links of the management drawings: for every point the address of its row in the main management sheet, put on the points of a drawing, and the fingerprint of such a copy.
// A link needs the main sheet to be in the management folder and refreshed every night, otherwise its rows and the drawing would drift apart.
// Pure; rows and tab ids come from buildReport (report.js), so the app and the night job build the same links. Used by src/app/views/managersfolder.js, plannumbers.js and scripts/server-tables-lib.mjs.
import { buildReport, mainTable, nightlyOn } from './report.js';

// `?gid=` is needed too: without it Google adds it itself with an extra history entry, and «Back» does not return to the drawing
const rowUrl = (fileId, sheetId, row) => `https://docs.google.com/spreadsheets/d/${fileId}/edit?gid=${sheetId}#gid=${sheetId}&range=${row}:${row}`;

/** Map(point id → address of its row in the main sheet), or null when there is nothing to link to */
export function rowLinks(project, ctx) {
  const t = mainTable(project);
  if (!t?.fileId || !t.inFolder || t.placedKind !== 'managers' || !nightlyOn(t)) return null; // `inFolder` alone is a wish until the next refresh moves the file
  let rep;
  try { rep = buildReport(project, ctx, t); } catch { return null; } // no columns chosen: the drawing is still built, without links
  const links = new Map();
  rep.sheets.forEach((sh) => sh.pointRows.forEach(([id, row]) => links.set(id, rowUrl(t.fileId, sh.sheetId, row))));
  return links.size ? links : null;
}

/** The list of numberedInput with `url` on every point that has a row */
export const withRowLinks = (input, links) => (links ? input.map((x) => (links.has(x.id) ? { ...x, url: links.get(x.id) } : x)) : input);

// The look of the management copies alone (marks drawn into the page, links): a new value re-renders each of them once, the owner's files stay
const MANAGER_V = 1;
/** The `extra` argument of numberedHash for a management copy: a moved row, another tab or another file give another fingerprint */
export const managerExtra = (input, lang) => `${lang}|m${MANAGER_V}|${input.map((x) => x.url).filter(Boolean).join(',')}`;
