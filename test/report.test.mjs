import test from 'node:test';
import assert from 'node:assert/strict';
import { buildReport, escapeMarkdown, renderJson, renderMarkdown } from '../src/report.mjs';
import { fixture, fixtureChanges } from './helpers.mjs';

test('fixture Markdown matches exactly, including warning order, counts and type groups', async () => {
  const changes = await fixtureChanges();
  const report = buildReport(changes.reverse());
  assert.equal(renderMarkdown(report), await fixture('summary.md'));
  assert.deepEqual(report.counts, { added: 1, changed: 4, removed: 1, warnings: 4 });
  assert.deepEqual(JSON.parse(renderJson(report)), report);
  assert.deepEqual(Object.keys(report), ['counts', 'warnings', 'added', 'changed', 'removed']);
  assert.ok(!renderMarkdown(report).includes('| ---'));
});

test('no config changes produce a single line and zero counts', () => {
  const report = buildReport([]);
  assert.equal(renderMarkdown(report), 'No Drupal configuration changes.\n');
  assert.deepEqual(report.counts, { added: 0, changed: 0, removed: 0, warnings: 0 });
});

test('groups objects by type, sorts by config name and caps changed keys', () => {
  const report = buildReport([
    { file: 'node.type.news.yml', status: 'added', after: 'label: News\n' },
    { file: 'node.type.article.yml', status: 'added', after: 'label: Article\n' },
    { file: 'example.settings.yml', status: 'changed', after: 'a: 1\nb: 1\nc: 1\nd: 1\ne: 1\nf: 1\ng: 1\nh: 1\n' },
  ]);
  const markdown = renderMarkdown(report);
  assert.equal(markdown.split('### Content type').length, 2);
  assert.ok(markdown.indexOf('node.type.article') < markdown.indexOf('node.type.news'));
  assert.ok(markdown.includes('Changed keys: a, b, c, d, e, f and 2 more'));
  assert.ok(!markdown.includes('## Warnings'));
});

test('extension settings and theme diffs are visible without calling extensions changed', () => {
  const report = buildReport([{ file: 'core.extension.yml', status: 'changed',
    before: 'module:\n  node: 0\ntheme:\n  claro: 0\n', after: 'module:\n  node: 0\ntheme:\n  olivero: 0\n' }]);
  const markdown = renderMarkdown(report);
  assert.ok(markdown.includes('Theme enabled: olivero'));
  assert.ok(markdown.includes('Theme uninstalled: claro'));
  assert.ok(!markdown.includes('Changed keys: module'));
  const weights = buildReport([{ file: 'core.extension.yml', status: 'changed', before: 'module:\n  node: 0\n', after: 'module:\n  node: 1\n' }]);
  assert.match(renderMarkdown(weights), /Extension settings updated/);
});

test('escapes configuration text so it stays on one Markdown line', () => {
  assert.equal(escapeMarkdown('<b>&|[x]\n'), '&lt;b&gt;&amp;\\|\\[x\\] ');
  const report = buildReport([{ file: 'node.type.article.yml', status: 'added',
    after: 'label: "[link](https://example.com) <img>\\n## injected"\n' }]);
  const markdown = renderMarkdown(report);
  assert.ok(markdown.includes('\\[link\\]\\(https://example.com\\) &lt;img&gt; ## injected'));
  assert.ok(!markdown.split('\n').some((line) => line === '## injected'));
  assert.ok(!markdown.includes('](https://'));
});
