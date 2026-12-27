/// <reference path="../pb_data/types.d.ts" />
// Schema 5 of the NAS copy: the collection `files`, the photos' files of the file store, each under a key the phone made; spec 13 § 7.2, ADR 0030.
// Every API rule is null: a phone sends and reads files only through the routes /api/pm/file of pb/pb_hooks/pm.pb.js. A project erased for good takes its files along (cascade).
// Only adds, touches no other collection; a collection that is already there is left as it is. The down step is empty on purpose, as in migration 1.
// Checked by tests/pb-files.test.js and tests/pb-server.test.js against a real PocketBase.

migrate((app) => {
  let there = null;
  try { there = app.findCollectionByNameOrId('files'); } catch (e) { there = null; }
  if (there) return;
  app.save(new Collection({
    type: 'base',
    name: 'files',
    listRule: null,
    viewRule: null,
    createRule: null,
    updateRule: null,
    deleteRule: null,
    fields: [
      { name: 'project', type: 'relation', collectionId: app.findCollectionByNameOrId('projects').id, cascadeDelete: true, maxSelect: 1, required: true },
      { name: 'key', type: 'text', required: true, max: 64, pattern: '^[A-Za-z0-9_-]{8,64}$' },
      { name: 'by', type: 'text', max: 64 },
      { name: 'full', type: 'file', required: true, maxSelect: 1, maxSize: 3 * 1024 * 1024, mimeTypes: ['image/jpeg'], protected: true },
      { name: 'small', type: 'file', required: true, maxSelect: 1, maxSize: 200 * 1024, mimeTypes: ['image/jpeg'], protected: true },
      { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
      { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
    ],
    indexes: [
      'CREATE UNIQUE INDEX idx_pm_files_key ON files (key)',
      'CREATE INDEX idx_pm_files_project ON files (project)',
    ],
  }));
}, (app) => {
  // Empty on purpose: a migration never deletes app data (spec 4 § 2.7)
});
