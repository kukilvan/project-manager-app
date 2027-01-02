/// <reference path="../pb_data/types.d.ts" />
// Schema 7 of the NAS copy: the live page (spec 14 § 3.1, ADR 0036) — `live_links`, the secret link of a project, `live_pages`, what its page shows, and `live_files`, the ready pictures of its drawings.
// Every API rule is null: people change the link and visitors read the page only through the routes of pb/pb_hooks/pm/live.js, the job of the NAS writes the content as a superuser.
// The link and the content are apart, so that a slow job cannot bring an old key back. A project erased for good takes its rows along (cascade).
// Only adds, touches no other collection; a collection that is already there is left as it is. The down step is empty on purpose, as in migration 1.
// Checked by tests/pb-live.test.js and tests/pb-server.test.js against a real PocketBase.

migrate((app) => {
  const project = () => ({ name: 'project', type: 'relation', collectionId: app.findCollectionByNameOrId('projects').id, cascadeDelete: true, maxSelect: 1, required: true });
  const dates = () => [
    { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
    { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
  ];
  const make = (name, fields, indexes) => {
    let there = null;
    try { there = app.findCollectionByNameOrId(name); } catch (e) { there = null; }
    if (there) return;
    app.save(new Collection({
      type: 'base',
      name: name,
      listRule: null,
      viewRule: null,
      createRule: null,
      updateRule: null,
      deleteRule: null,
      fields: [project()].concat(fields, dates()),
      indexes: indexes,
    }));
  };

  // written by people through the routes; `opened` and `onAt` are ms
  make('live_links', [
    { name: 'key', type: 'text', required: true, max: 64, pattern: '^[A-Za-z0-9]{22}$' },
    { name: 'on', type: 'bool' },
    { name: 'onAt', type: 'number' },
    { name: 'opened', type: 'number' },
    { name: 'by', type: 'text', max: 64 },
  ], [
    'CREATE UNIQUE INDEX idx_pm_live_links_project ON live_links (project)',
    'CREATE UNIQUE INDEX idx_pm_live_links_key ON live_links (key)',
  ]);

  // written by the job; the times are ms
  make('live_pages', [
    { name: 'extract', type: 'json', maxSize: 5 * 1024 * 1024 },
    { name: 'names', type: 'json', maxSize: 1024 * 1024 },
    { name: 'tag', type: 'text', max: 64 },
    { name: 'v', type: 'number' },
    { name: 'checkedAt', type: 'number' },
    { name: 'madeAt', type: 'number' },
    { name: 'fullAt', type: 'number' },
    { name: 'report', type: 'json', maxSize: 100 * 1024 },
  ], [
    'CREATE UNIQUE INDEX idx_pm_live_pages_project ON live_pages (project)',
  ]);

  // written by the job; apart from `files`, so the night cleaning of photos never sees the drawings
  make('live_files', [
    { name: 'name', type: 'text', required: true, max: 80, pattern: '^[A-Za-z0-9_-]{8,80}$' },
    { name: 'file', type: 'file', required: true, maxSelect: 1, maxSize: 30 * 1024 * 1024, protected: true },
  ], [
    'CREATE UNIQUE INDEX idx_pm_live_files_name ON live_files (project, name)',
  ]);
}, (app) => {
  // Empty on purpose: a migration never deletes app data (spec 4 § 2.7)
});
