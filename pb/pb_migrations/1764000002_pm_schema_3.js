/// <reference path="../pb_data/types.d.ts" />
// Schema 3 of the NAS copy: the collections of the reminders, `push` (the phones to send to) and `push_keys` (the server's key pair); spec 12 § 3.3, ADR 0028.
// Every API rule of both is null: a phone reaches them only through the routes /api/pm/push of pb/pb_hooks/pm.pb.js, and the export to GitHub and Drive does not read them.
// Only adds, touches no other collection; a collection that is already there is left as it is. The down step is empty on purpose, as in migration 1.
// Checked by tests/pb-server.test.js and tests/pb-push.test.js against a real PocketBase.

migrate((app) => {
  const stamps = [
    { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
    { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
  ];
  function make(name, fields, indexes) {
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
      fields: fields.concat(stamps),
      indexes: indexes,
    }));
  }

  make('push', [
    { name: 'user', type: 'relation', collectionId: app.findCollectionByNameOrId('users').id, cascadeDelete: true, maxSelect: 1, required: true },
    { name: 'endpoint', type: 'text', required: true, max: 1000 },
    { name: 'data', type: 'json', maxSize: 65536 },
  ], [
    'CREATE UNIQUE INDEX idx_pm_push_endpoint ON push (endpoint)',
  ]);
  make('push_keys', [
    { name: 'slot', type: 'text', required: true, max: 20 },
    { name: 'data', type: 'json', maxSize: 65536 },
  ], [
    'CREATE UNIQUE INDEX idx_pm_push_keys_slot ON push_keys (slot)',
  ]);
}, (app) => {
  // Empty on purpose: a migration never deletes app data (spec 4 § 2.7)
});
