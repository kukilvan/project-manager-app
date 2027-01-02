// Trial of spec 14 § 3.1: the three collections of schema 7. Not installed anywhere; the real migration is made in ticket 01.
migrate((app) => {
  const closed = { type: 'base', listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null };
  const project = { name: 'project', type: 'relation', collectionId: app.findCollectionByNameOrId('projects').id, cascadeDelete: true, maxSelect: 1, required: true };
  const make = (name, fields, indexes) => app.save(new Collection(Object.assign({}, closed, { name: name, fields: [project].concat(fields), indexes: indexes })));
  make('live_links', [{ name: 'key', type: 'text', required: true, max: 64 }, { name: 'on', type: 'bool' }, { name: 'opened', type: 'number' }, { name: 'by', type: 'text', max: 64 }, { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true }],
    ['CREATE UNIQUE INDEX idx_pm_live_links_project ON live_links (project)', 'CREATE UNIQUE INDEX idx_pm_live_links_key ON live_links (key)']);
  make('live_pages', [{ name: 'extract', type: 'json', maxSize: 5 * 1024 * 1024 }, { name: 'names', type: 'json', maxSize: 1024 * 1024 }, { name: 'etag', type: 'text', max: 64 }, { name: 'checkedAt', type: 'number' }, { name: 'madeAt', type: 'number' }, { name: 'report', type: 'json', maxSize: 100 * 1024 }],
    ['CREATE UNIQUE INDEX idx_pm_live_pages_project ON live_pages (project)']);
  make('live_files', [{ name: 'name', type: 'text', required: true, max: 80 }, { name: 'file', type: 'file', required: true, maxSelect: 1, maxSize: 30 * 1024 * 1024, protected: true }, { name: 'created', type: 'autodate', onCreate: true, onUpdate: false }],
    ['CREATE UNIQUE INDEX idx_pm_live_files_name ON live_files (project, name)']);
}, () => {});
