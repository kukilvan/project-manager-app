// Trial of the file store of spec 13 § 7.2, run on a throwaway PocketBase 0.42.3 (§ 12): the migration, then the two routes. Not installed anywhere.
// Which calls work in its engine: findUploadedFiles, record.set with a file, newFilesystem().serve with baseFilesPath, Cache-Control on the answer.

// ---------- pb_migrations/1764000003_pm_schema_5.js ----------
migrate((app) => {
  let there = null; try { there = app.findCollectionByNameOrId('files'); } catch (e) { there = null; } if (there) return;
  app.save(new Collection({ type: 'base', name: 'files', listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { name: 'project', type: 'relation', collectionId: app.findCollectionByNameOrId('projects').id, cascadeDelete: true, maxSelect: 1, required: true },
      { name: 'key', type: 'text', required: true, max: 64, pattern: '^[A-Za-z0-9_-]{8,64}$' },
      { name: 'by', type: 'text', max: 64 },
      { name: 'full', type: 'file', required: true, maxSelect: 1, maxSize: 3 * 1024 * 1024, mimeTypes: ['image/jpeg'], protected: true },
      { name: 'small', type: 'file', required: true, maxSelect: 1, maxSize: 200 * 1024, mimeTypes: ['image/jpeg'], protected: true },
      { name: 'created', type: 'autodate', onCreate: true, onUpdate: false }, { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
    ],
    indexes: ['CREATE UNIQUE INDEX idx_pm_files_key ON files (key)', 'CREATE INDEX idx_pm_files_project ON files (project)'] }));
}, (app) => {});

// ---------- pb_hooks ----------
routerAdd('POST', '/api/pm/file', (e) => {
  const info = e.requestInfo(); const key = String(info.body.key || ''); const pid = String(info.body.pid || '');
  const one = (f) => { try { return f() || null; } catch (x) { return null; } };
  const p = one(() => $app.findFirstRecordByData('projects', 'key', pid)); if (!p) return e.json(404, { code: 'no_project' });
  if (p.getStringSlice('members').indexOf(e.auth.id) < 0) return e.json(403, { code: 'forbidden' });
  const old = one(() => $app.findFirstRecordByData('files', 'key', key)); if (old) return old.getString('project') === p.id ? e.json(200, { ok: true, there: true }) : e.json(403, { code: 'forbidden' });
  const full = e.findUploadedFiles('full'); const small = e.findUploadedFiles('small');
  const rec = new Record($app.findCollectionByNameOrId('files')); rec.set('project', p.id); rec.set('key', key); rec.set('by', e.auth.id); rec.set('full', full[0]); rec.set('small', small[0]);
  try { $app.save(rec); } catch (x) { const again = one(() => $app.findFirstRecordByData('files', 'key', key)); return again ? e.json(200, { ok: true, there: true }) : e.json(422, { code: 'invalid', message: String(x) }); }
  return e.json(200, { ok: true });
}, $apis.requireAuth('users'), $apis.bodyLimit(4 * 1024 * 1024));
routerAdd('GET', '/api/pm/file/{key}', (e) => {
  const one = (f) => { try { return f() || null; } catch (x) { return null; } };
  const rec = one(() => $app.findFirstRecordByData('files', 'key', e.request.pathValue('key'))); if (!rec) return e.json(404, { code: 'no_file' });
  const p = one(() => $app.findRecordById('projects', rec.getString('project'))); if (!p || p.getStringSlice('members').indexOf(e.auth.id) < 0) return e.json(404, { code: 'no_file' });
  const name = rec.getString(e.request.url.query().get('small') ? 'small' : 'full'); const fs = $app.newFilesystem();
  try { e.response.header().set('Cache-Control', 'private, max-age=31536000, immutable'); fs.serve(e.response, e.request, rec.baseFilesPath() + '/' + name, name); } finally { fs.close(); }
}, $apis.requireAuth('users'));
