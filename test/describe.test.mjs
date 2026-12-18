import test from 'node:test';
import assert from 'node:assert/strict';
import { describeChange, identify, summariseKeys } from '../src/describe.mjs';

test('maps every supported config type and its displayed name', () => {
  const rows = [
    ['node.type.article', 'Content type', 'Article', 'label: Article\n'],
    ['taxonomy.vocabulary.tags', 'Vocabulary', 'Tags', 'name: Tags\nlabel: Ignored\n'],
    ['field.storage.node.field_summary', 'Field storage', 'field_summary on node', ''],
    ['field.field.node.article.field_summary', 'Field', 'Summary, field_summary on node article', 'label: Summary\n'],
    ['core.entity_form_display.node.article.default', 'Form display', 'node article, mode default', ''],
    ['core.entity_view_display.node.article.teaser', 'View display', 'node article, mode teaser', ''],
    ['views.view.articles', 'View', 'Recent articles', 'label: \'Recent articles\'\n'],
    ['user.role.editor', 'Role', 'Editor', 'label: Editor\n'],
    ['block.block.branding', 'Block', 'branding', 'id: branding\nlabel: Ignored\n'],
    ['image.style.thumbnail', 'Image style', 'Thumbnail', 'label: Thumbnail\n'],
    ['filter.format.basic_html', 'Text format', 'Basic HTML', 'name: \'Basic HTML\'\n'],
    ['editor.editor.basic_html', 'Editor', 'basic_html', 'format: basic_html\n'],
    ['system.site', 'System setting', 'system.site', 'name: Example\n'],
    ['core.extension', 'Extensions', 'core.extension', ''],
    ['example.settings', 'Configuration', 'Example', 'label: Example\n'],
    ['example.other', 'Configuration', 'example.other', ''],
  ];
  for (const [config, type, name, text] of rows) assert.deepEqual(identify(config, text), { config, type, name });
  assert.equal(identify('editor.editor.basic_html', 'name: Editor\nformat: basic_html\n').name, 'Editor');
  assert.equal(identify('filter.format.basic_html', 'format: basic_html\n').name, 'basic_html');
});

test('uses the old label for removal and the new label for changes', () => {
  const change = { file: 'config/sync/node.type.article.yml', before: 'label: Old\n', after: 'label: New\n' };
  assert.equal(describeChange({ ...change, status: 'removed' }).name, 'Old');
  assert.equal(describeChange({ ...change, status: 'changed' }).name, 'New');
  assert.equal(describeChange({ ...change, status: 'added' }).name, 'New');
});

test('names changed top-level keys and caps the displayed list at six', () => {
  const keys = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  const row = describeChange({ file: 'example.yml', status: 'changed', before: '', after: keys.map((key) => `${key}: true\n`).join('') });
  assert.deepEqual(row.keys, keys);
  assert.equal(summariseKeys(row.keys), 'a, b, c, d, e, f and 2 more');
  assert.equal(summariseKeys(keys.slice(0, 6)), 'a, b, c, d, e, f');
  assert.equal(summariseKeys(['status']), 'status');
});

test('extension diffs list modules and themes independently, ignoring weight changes', () => {
  const row = describeChange({ file: 'config/sync/core.extension.yml', status: 'changed',
    before: 'module:\n  node: 0\n  pathauto: 0\ntheme:\n  claro: 0\n',
    after: 'module:\n  devel: 0\n  node: 10\ntheme:\n  olivero: 0\n' });
  assert.deepEqual(row.modules, { added: ['devel'], removed: ['pathauto'] });
  assert.deepEqual(row.themes, { added: ['olivero'], removed: ['claro'] });
  assert.deepEqual(row.keys, ['module', 'theme']);
});

test('role diffs identify grants and revocations without treating reordering as grants', () => {
  const row = describeChange({ file: 'user.role.editor.yml', status: 'changed',
    before: 'permissions:\n  - \'delete any article content\'\n  - \'access content\'\n',
    after: 'permissions:\n  - \'access content\'\n  - \'edit any article content\'\n' });
  assert.deepEqual(row.permissions, { added: ['edit any article content'], removed: ['delete any article content'] });
  const added = describeChange({ file: 'user.role.editor.yml', status: 'added', after: 'permissions:\n  - \'access content\'\n' });
  assert.deepEqual(added.permissions, { added: ['access content'], removed: [] });
});
