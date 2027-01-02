// Trial of spec 14 § 4: the public routes of the live page and the members' routes of its link, over the collections of migration.js. Not installed anywhere.
// Checked 2027-01-02 against a local PocketBase 0.42.3; the results are in spec.md § 12.
routerAdd('GET', '/api/pm/live', (e) => {
  const h = e.response.header(); h.set('Cache-Control', 'no-store'); h.set('X-Robots-Tag', 'noindex');
  const maybe = (fn) => { try { return fn() || null; } catch (x) { return null; } };
  const key = String(e.request.header.get('X-Live-Key') || '');
  const link = /^[A-Za-z0-9]{22}$/.test(key) ? maybe(() => $app.findFirstRecordByData('live_links', 'key', key)) : null;
  const project = link && link.getBool('on') ? maybe(() => $app.findRecordById('projects', link.getString('project'))) : null;
  if (!project || JSON.parse(project.getString('data') || '{}').deleted === true) return e.json(404, { status: 404, code: 'no_page' });
  if (e.request.header.get('X-Live-Open') === '1' && Date.now() - link.getFloat('opened') > 60000) $app.db().newQuery('UPDATE live_links SET opened = {:t} WHERE id = {:id}').bind({ t: Date.now(), id: link.id }).execute();
  const page = maybe(() => $app.findFirstRecordByData('live_pages', 'project', project.id));
  if (!page) return e.json(503, { status: 503, code: 'not_ready' });
  const tag = page.getString('etag'); h.set('X-Live-Tag', tag); h.set('X-Live-At', String(page.getFloat('checkedAt')));
  if (e.request.header.get('X-Live-Have') === tag) return e.noContent(204);
  h.set('Content-Type', 'application/json; charset=utf-8');
  return e.string(200, page.getString('extract'));
});
routerAdd('POST', '/api/pm/live-link/{pid}', (e) => {
  const maybe = (fn) => { try { return fn() || null; } catch (x) { return null; } };
  const project = maybe(() => $app.findFirstRecordByData('projects', 'key', e.request.pathValue('pid')));
  if (!project || project.getStringSlice('members').indexOf(e.auth.id) < 0) return e.json(404, { status: 404, code: 'no_project' });
  const what = e.requestInfo().body.do; let out = null;
  $app.runInTransaction((tx) => {
    let link = null; try { link = tx.findFirstRecordByData('live_links', 'project', project.id); } catch (x) { link = null; }
    if (!link) { link = new Record(tx.findCollectionByNameOrId('live_links')); link.set('project', project.id); link.set('key', $security.randomString(22)); }
    if (what === 'new') link.set('key', $security.randomString(22));
    if (what === 'on' || what === 'off') link.set('on', what === 'on');
    link.set('by', e.auth.id); tx.save(link); out = { on: link.getBool('on'), key: link.getString('key') };
  });
  return e.json(200, out);
}, $apis.requireAuth('users'), $apis.bodyLimit(1024));
