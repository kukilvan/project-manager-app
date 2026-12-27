// The file store's server side (spec 13 § 7.2, ADR 0030): takes a photo's two pictures under the phone's key and gives them to the members of the project.
// Loaded by pb/pb_hooks/pm.pb.js with require() inside a handler; hand-written CommonJS in the syntax PocketBase's JS engine runs.
// Sending the same key again is harmless: the answer is `there`. Checked by tests/pb-files.test.js against a real PocketBase.
//
// Contents:
// - take(app, e) — POST /api/pm/file: { status, body }
// - give(app, e) — GET /api/pm/file/{key}: serves the picture and answers true, or false when there is nothing for this user

// A lookup that answers null instead of throwing when nothing matches
function maybe(fn) {
  try { return fn() || null; } catch (e) { return null; }
}
function refusal(status, code, message) {
  const body = { status: status, code: code };
  if (message) body.message = message;
  return { status: status, body: body };
}
function byKey(app, key) { return maybe(function () { return app.findFirstRecordByData('files', 'key', key); }); }
function isMember(project, uid) { return project.getStringSlice('members').indexOf(uid) >= 0; }

function take(app, e) {
  const form = e.requestInfo().body;
  const key = String(form.key || '');
  const pid = String(form.pid || '');
  const project = maybe(function () { return app.findFirstRecordByData('projects', 'key', pid); });
  if (!project) return refusal(404, 'no_project');
  if (!isMember(project, e.auth.id)) return refusal(403, 'forbidden');
  const known = function (rec) { return rec.getString('project') === project.id ? { status: 200, body: { ok: true, there: true } } : refusal(403, 'forbidden'); };
  const old = byKey(app, key);
  if (old) return known(old);
  const uploaded = function (name) { return maybe(function () { return e.findUploadedFiles(name)[0]; }); };
  const full = uploaded('full');
  const small = uploaded('small');
  if (!full || !small) return refusal(422, 'invalid', 'full and small are needed');
  const rec = new Record(app.findCollectionByNameOrId('files'));
  rec.set('project', project.id);
  rec.set('key', key);
  rec.set('by', e.auth.id);
  rec.set('full', full);
  rec.set('small', small);
  try {
    app.save(rec);
  } catch (err) {
    // the same photo sent twice at once: the other request saved it first (unique `key`)
    const now = byKey(app, key);
    if (now) return known(now);
    // a wrong picture says which field is wrong; anything else (a full disk) is the server's fault and may be retried
    const text = String(err);
    return /\b(key|full|small|by|project): /.test(text) ? refusal(422, 'invalid', text) : refusal(500, 'server', text);
  }
  return { status: 200, body: { ok: true } };
}

function give(app, e) {
  const rec = byKey(app, e.request.pathValue('key'));
  if (!rec) return false;
  const project = maybe(function () { return app.findRecordById('projects', rec.getString('project')); });
  if (!project || !isMember(project, e.auth.id)) return false;
  const name = rec.getString(e.request.url.query().get('small') ? 'small' : 'full');
  const path = rec.baseFilesPath() + '/' + name;
  const fs = app.newFilesystem();
  try {
    if (!fs.exists(path)) return false;
    e.response.header().set('Cache-Control', 'private, max-age=31536000, immutable');
    fs.serve(e.response, e.request, path, name);
  } finally { fs.close(); }
  return true;
}

module.exports = { take: take, give: give };
