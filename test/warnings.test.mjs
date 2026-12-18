import test from 'node:test';
import assert from 'node:assert/strict';
import { warningsFor } from '../src/warnings.mjs';

const change = (config, before = '', after = '', status = 'changed') => ({ file: `config/sync/${config}.yml`, before, after, status });
const messages = (...args) => warningsFor(change(...args)).map((warning) => warning.message);

test('removing field storage warns about stored data, while field instance removal does not', () => {
  assert.deepEqual(messages('field.storage.node.field_old', '', '', 'removed'), ['Removing field storage deletes the field\'s stored data.']);
  for (const status of ['added', 'changed']) assert.deepEqual(messages('field.storage.node.field_old', '', '', status), []);
  assert.deepEqual(messages('field.field.node.article.field_old', '', '', 'removed'), []);
});

test('module uninstall warns, but adding normal modules, changing weights and removing themes do not', () => {
  assert.deepEqual(messages('core.extension', 'module:\n  pathauto: 0\n', 'module: {  }\n'), ['Module uninstalled: pathauto.']);
  assert.deepEqual(messages('core.extension', 'module:\n  node: 0\ntheme:\n  claro: 0\n', 'module:\n  node: 10\n  dblog: 0\ntheme: {  }\n'), []);
});

test('each named development module warns when enabled, but existing modules do not', () => {
  for (const module of ['devel', 'devel_generate', 'webprofiler', 'kint', 'stage_file_proxy']) {
    const yaml = `module:\n  ${module}: 0\n`;
    assert.deepEqual(messages('core.extension', '', yaml), [`Development module enabled: ${module}.`]);
    assert.deepEqual(messages('core.extension', yaml, yaml.replace(': 0', ': 1')), []);
  }
  assert.deepEqual(messages('core.extension', '', 'module:\n  dblog: 0\n  node: 0\n'), []);
});

test('any grant to anonymous or authenticated warns, but unchanged or revoked permissions do not', () => {
  const permissions = 'permissions:\n  - \'access content\'\n';
  for (const role of ['anonymous', 'authenticated']) {
    assert.deepEqual(messages(`user.role.${role}`, '', permissions), [`Permission granted to ${role}: access content.`]);
    assert.deepEqual(messages(`user.role.${role}`, permissions, permissions), []);
    assert.deepEqual(messages(`user.role.${role}`, permissions, 'permissions: {  }\n'), []);
  }
  assert.deepEqual(messages('user.role.editor', '', permissions), []);
});

test('administer and bypass grants warn for any role, without warning for unrelated words', () => {
  for (const permission of ['administer nodes', 'bypass node access']) {
    const permissions = `permissions:\n  - '${permission}'\n`;
    assert.deepEqual(messages('user.role.editor', '', permissions), [`Permission granted to editor: ${permission}.`]);
    assert.deepEqual(messages('user.role.editor', permissions, permissions), []);
    assert.deepEqual(messages('user.role.editor', permissions, ''), []);
  }
  assert.deepEqual(messages('user.role.editor', '', 'permissions:\n  - \'view administer help\'\n'), []);
});

test('is_admin becoming true warns, including on a new role, but existing true and false do not', () => {
  assert.deepEqual(messages('user.role.editor', 'is_admin: null\n', 'is_admin: true\n'), ['Role editor now has is_admin: true.']);
  assert.deepEqual(messages('user.role.editor', '', 'is_admin: true\n', 'added'), ['Role editor now has is_admin: true.']);
  assert.deepEqual(messages('user.role.editor', 'is_admin: true\n', 'is_admin: true\nweight: 3\n'), []);
  assert.deepEqual(messages('user.role.editor', 'is_admin: true\n', 'is_admin: false\n'), []);
  assert.deepEqual(messages('example.settings', '', 'is_admin: true\n'), []);
});

test('turning off CSS or JS aggregation warns only for a transition in its own block', () => {
  const before = 'css:\n  preprocess: true\n  gzip: true\njs:\n  preprocess: true\n';
  assert.deepEqual(messages('system.performance', before, before.replace(/preprocess: true/g, 'preprocess: false')),
    ['CSS aggregation turned off.', 'JS aggregation turned off.']);
  const cssOff = before.replace('preprocess: true', 'preprocess: false');
  assert.deepEqual(messages('system.performance', cssOff, cssOff.replace('gzip: true', 'gzip: false')), []);
  assert.deepEqual(messages('system.performance', cssOff, before), []);
  assert.deepEqual(messages('system.performance', before, before + 'cache:\n  page:\n    preprocess: false\n'), []);
  assert.deepEqual(messages('system.performance', before, '', 'removed'), []);
  assert.deepEqual(messages('example.performance', before, before.replace(/true/g, 'false')), []);
});
