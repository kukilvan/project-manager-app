// Google Drive and Sheets for the night sheets: the `api` object runTables needs, over REST with a service account's sign-in.
// Used by server-tables.mjs (GitHub Actions) and nas-jobs.mjs (the NAS); the caller makes the GoogleAuth, so this module loads no package.
// Tests replace the whole object or `fetch`.
const D = 'https://www.googleapis.com/drive/v3/files';
const SIMPLE = 5e6;   // bytes
const S = 'https://sheets.googleapis.com/v4/spreadsheets';

// The scopes the caller's GoogleAuth needs
export const TABLES_SCOPES = ['https://www.googleapis.com/auth/spreadsheets', 'https://www.googleapis.com/auth/drive'];

// auth: anything with getAccessToken() (google-auth-library's GoogleAuth)
export function createTablesApi(auth) {
  async function call(method, url, body) {
    const token = (await auth.getAccessToken());
    const r = await fetch(url, { method, headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const text = await r.text(); let json; try { json = text ? JSON.parse(text) : {}; } catch { json = { raw: text }; }
    if (!r.ok) { const e = new Error(json?.error?.message || `HTTP ${r.status}`); e.status = r.status; throw e; }
    return json;
  }
  return {
    async fileInfo(id) { try { const f = await call('GET', `${D}/${id}?fields=id,name,trashed`); return f.trashed ? null : f; } catch (e) { if (e.status === 404 || e.status === 403) return null; throw e; } },
    rename: (id, name) => call('PATCH', `${D}/${id}?fields=id`, { name }),
    sheetsOf: async (id) => (await call('GET', `${S}/${id}?fields=sheets.properties(sheetId,title,gridProperties)`)).sheets.map((x) => x.properties),
    batch: (id, requests) => call('POST', `${S}/${id}:batchUpdate`, { requests }),
    write: (id, data) => call('POST', `${S}/${id}/values:batchUpdate`, { valueInputOption: 'RAW', data }),
    // for «PDF с номерами»
    async download(id) { const token = await auth.getAccessToken(); const r = await fetch(`${D}/${id}?alt=media`, { headers: { Authorization: `Bearer ${token}` } }); if (!r.ok) throw new Error(`Чертёж не скачать: HTTP ${r.status} (откройте его серверу кнопкой «☁️ … на Диск» в плане)`); return new Uint8Array(await r.arrayBuffer()); },
    async upload(id, bytes) {
      const headers = { Authorization: `Bearer ${await auth.getAccessToken()}` }; const at = `https://www.googleapis.com/upload/drive/v3/files/${id}`; const type = 'application/pdf';
      const done = (r) => { if (!r.ok) throw new Error(`Не записать на Диск: HTTP ${r.status}`); return r; };
      if (bytes.length <= SIMPLE) { done(await fetch(`${at}?uploadType=media&fields=id`, { method: 'PATCH', headers: { ...headers, 'Content-Type': type }, body: bytes })); return; }
      // a drawing with photos: Google asks for a resumable upload above 5 MB; it is sent whole, as the app does (src/app/drawings.js)
      const session = done(await fetch(`${at}?uploadType=resumable&fields=id`, { method: 'PATCH', headers: { ...headers, 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': type, 'X-Upload-Content-Length': String(bytes.length) }, body: '{}' })).headers.get('location');
      if (!session) throw new Error('Не записать на Диск: Google не дал адрес для загрузки');
      done(await fetch(session, { method: 'PUT', headers: { 'Content-Type': type }, body: bytes }));
    },
  };
}
