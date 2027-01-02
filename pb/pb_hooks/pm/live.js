// The live page's server side (spec 14 § 4, ADR 0036): gives a visitor with the key of the link the extract and the files it names, and lets the members of the project switch the link on, off and change it.
// Loaded by pb/pb_hooks/pm.pb.js with require() inside a handler; hand-written CommonJS in the syntax PocketBase's JS engine runs. People write `live_links`, the job of the NAS `live_pages` and `live_files`.
// The key is a secret: it comes in the header X-Live-Key and goes out only to members, no log line or error text may hold it. A wrong, an old and a switched-off key get the same answer.
// Checked by tests/pb-live.test.js against a real PocketBase.
//
// Contents:
// - page(app, e, now) — GET /api/pm/live; file(app, e) — GET /api/pm/live/file/{name}
// - link(app, e), change(app, e, now) — GET and POST /api/pm/live-link/{project}

const KEY = /^[A-Za-z0-9]{22}$/;
const OPENED_EVERY = 60 * 1000;

// A lookup that answers null instead of throwing when nothing matches
function maybe(fn) {
  try { return fn() || null; } catch (e) { return null; }
}
function json(text, or) { try { return JSON.parse(text) || or; } catch (e) { return or; } }
function refuse(e, status, code) { return e.json(status, { status: status, code: code }); }
// Nothing of the page may stay in a cache on the way, or a switched-off link would go on working there; no search engine may list it
function guard(e) {
  const h = e.response.header();
  h.set('Cache-Control', 'no-store');
  h.set('X-Robots-Tag', 'noindex');
  return h;
}
function living(project) { return !!project && json(project.getString('data'), {}).deleted !== true; }
function pageOf(app, projectId) { return maybe(function () { return app.findFirstRecordByData('live_pages', 'project', projectId); }); }

// The link and its project for the key of the request, or null. A key of another shape is not looked for
function visitor(app, e) {
  const key = String(e.request.header.get('X-Live-Key') || '');
  if (!KEY.test(key)) return null;
  const found = maybe(function () { return app.findFirstRecordByData('live_links', 'key', key); });
  if (!found || !found.getBool('on')) return null;
  const project = maybe(function () { return app.findRecordById('projects', found.getString('project')); });
  return living(project) ? { link: found, project: project } : null;
}

// «Последний раз открывали»: one field by one update, at most once a minute; no record of the project, no history and no phone is touched
function markOpened(app, found, now) {
  if (now - found.getFloat('opened') < OPENED_EVERY) return;
  try {
    app.db().newQuery('UPDATE live_links SET opened = {:now} WHERE id = {:id}').bind({ now: now, id: found.id }).execute();
  } catch (err) { /* the page matters more than the mark */ }
}

function page(app, e, now) {
  const h = guard(e);
  const who = visitor(app, e);
  if (!who) return refuse(e, 404, 'no_page');
  if (e.request.header.get('X-Live-Open') === '1') markOpened(app, who.link, now);
  const made = pageOf(app, who.project.id);
  if (!made) return refuse(e, 503, 'not_ready');
  // headers of our own: Cloudflare may rewrite or drop an ETag
  const tag = made.getString('tag');
  h.set('X-Live-Tag', tag);
  h.set('X-Live-At', String(made.getInt('checkedAt')));
  if (e.request.header.get('X-Live-Have') === tag) return e.noContent(204);
  h.set('Content-Type', 'application/json; charset=utf-8');
  return e.string(200, made.getString('extract'));
}

function file(app, e) {
  guard(e);
  const who = visitor(app, e);
  if (!who) return refuse(e, 404, 'no_page');
  const name = String(e.request.pathValue('name') || '');
  const made = pageOf(app, who.project.id);
  if (!made || json(made.getString('names'), []).indexOf(name) < 0) return refuse(e, 404, 'no_file');
  // a drawing pack or a photo, of this very project
  const pack = maybe(function () { return app.findFirstRecordByFilter('live_files', 'project = {:project} && name = {:name}', { project: who.project.id, name: name }); });
  const photo = pack ? null : maybe(function () { return app.findFirstRecordByFilter('files', 'project = {:project} && key = {:name}', { project: who.project.id, name: name }); });
  const rec = pack || photo;
  if (!rec) return refuse(e, 404, 'no_file');
  const stored = rec.getString(pack ? 'file' : e.request.url.query().get('small') ? 'small' : 'full');
  const path = rec.baseFilesPath() + '/' + stored;
  const fs = app.newFilesystem();
  try {
    if (!fs.exists(path)) return refuse(e, 404, 'no_file');
    fs.serve(e.response, e.request, path, stored);
  } finally { fs.close(); }
}

// ---------- the members ----------

function linkOf(app, projectId) { return maybe(function () { return app.findFirstRecordByData('live_links', 'project', projectId); }); }
// The project of the address when the signed-in user is its member
function memberOf(app, e) {
  const project = maybe(function () { return app.findFirstRecordByData('projects', 'key', e.request.pathValue('project')); });
  return living(project) && project.getStringSlice('members').indexOf(e.auth.id) >= 0 ? project : null;
}
function state(app, project, found) {
  if (!found) return { on: false };
  const made = pageOf(app, project.id);
  const drawings = (made && json(made.getString('report'), {}).drawings) || [];
  return {
    on: found.getBool('on'), key: found.getString('key'), onAt: found.getInt('onAt'), opened: found.getInt('opened'), checkedAt: made ? made.getInt('checkedAt') : 0,
    drawings: drawings.map(function (d) { return { name: d.name, ready: d.ready === true, error: d.error || '' }; }),
  };
}

function link(app, e) {
  guard(e);
  const project = memberOf(app, e);
  return project ? e.json(200, state(app, project, linkOf(app, project.id))) : refuse(e, 404, 'no_project');
}

function change(app, e, now) {
  guard(e);
  const what = String(json(JSON.stringify(e.requestInfo().body), {}).do || '');
  let answer = null;
  // one transaction at a time: two people who switch the page on at once get one key
  app.runInTransaction(function (tx) {
    const project = memberOf(tx, e);
    if (!project) { answer = [404, 'no_project']; return; }
    if (['on', 'off', 'new'].indexOf(what) < 0) { answer = [422, 'invalid']; return; }
    let found = linkOf(tx, project.id);
    // a page that was never on has no link to change or to switch off
    if (!found && what !== 'on') { answer = [200, state(tx, project, null)]; return; }
    const wasOn = !!found && found.getBool('on');
    if (!found) {
      found = new Record(tx.findCollectionByNameOrId('live_links'));
      found.set('project', project.id);
    }
    // nobody has opened a new link yet
    if (!found.getString('key') || what === 'new') { found.set('key', $security.randomString(22)); found.set('opened', 0); }
    if (what === 'on' && !wasOn) { found.set('on', true); found.set('onAt', now); }
    if (what === 'off') found.set('on', false);
    found.set('by', e.auth.id);
    tx.save(found);
    answer = [200, state(tx, project, found)];
  });
  return answer[0] === 200 ? e.json(200, answer[1]) : refuse(e, answer[0], answer[1]);
}

module.exports = { page: page, file: file, link: link, change: change };
