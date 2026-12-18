import test from 'node:test';
import assert from 'node:assert/strict';
import { changedKeys, decodeScalar, readList, readMapping, readScalar, splitBlocks } from '../src/yaml.mjs';

const yaml = `uuid: 11111111-1111-4111-8111-111111111111
status: true
dependencies:
  config:
    - node.type.article
  module:
    - node
label: 'Editor''s choice: articles'
id: articles
display:
  default:
    display_options:
      label: 'Nested label'
      status: false
permissions:
  - 'access content'
  - 'edit own editor''s choice content'
`;

test('reads top-level scalars, quoted labels, escaped quotes and missing values', () => {
  assert.equal(readScalar(yaml, 'label'), 'Editor\'s choice: articles');
  assert.equal(readScalar(yaml, 'id'), 'articles');
  assert.equal(readScalar(yaml, 'status'), 'true');
  assert.equal(readScalar(yaml, 'name'), undefined);
  assert.equal(readScalar(yaml, 'display'), undefined);
  assert.equal(readScalar('label: "News: updates"\n', 'label'), 'News: updates');
  assert.equal(readScalar('label: \'\'\n', 'label'), '');
  assert.equal(decodeScalar('\'It\'\'s useful\''), 'It\'s useful');
});

test('reads only direct mapping entries, including zero and negative weights', () => {
  assert.deepEqual(readMapping('module:\n  node: 0\n  views: 10\n  example: -1\ntheme:\n  claro: 0\n', 'module'),
    { node: '0', views: '10', example: '-1' });
  assert.deepEqual(readMapping(yaml, 'dependencies'), { config: '', module: '' });
  assert.deepEqual(readMapping(yaml, 'module'), {});
  assert.deepEqual(readMapping('module: {  }\n', 'module'), {});
});

test('reads top-level lists without collecting nested dependency lists', () => {
  assert.deepEqual(readList(yaml, 'permissions'), ['access content', 'edit own editor\'s choice content']);
  assert.deepEqual(readList(yaml, 'dependencies'), []);
  assert.deepEqual(readList('permissions: {  }\n', 'permissions'), []);
  assert.deepEqual(readList(yaml, 'missing'), []);
});

test('splits nested content into top-level blocks and detects added, removed and changed keys', () => {
  const blocks = splitBlocks(yaml);
  assert.deepEqual([...blocks.keys()], ['uuid', 'status', 'dependencies', 'label', 'id', 'display', 'permissions']);
  assert.match(blocks.get('display'), /      status: false/);
  assert.equal(blocks.get('label'), 'label: \'Editor\'\'s choice: articles\'');
  assert.deepEqual(changedKeys(yaml, yaml.replace('status: false', 'status: true')), ['display']);
  assert.deepEqual(changedKeys('label: Old\nremoved: true\n', 'label: New\nadded: true\n'), ['added', 'label', 'removed']);
  assert.deepEqual(changedKeys(yaml, yaml.replace(/\n/g, '\r\n')), []);
  assert.deepEqual(changedKeys('a: 1\nb: 2\n', 'b: 2\na: 1\n'), []);
});
