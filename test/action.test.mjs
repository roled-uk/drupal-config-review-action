import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { isAbsolute, join, relative } from 'node:path';
import { main } from '../src/action.mjs';
import { main as cli } from '../src/cli.mjs';
import { readChanges } from '../src/git.mjs';
import { buildReport } from '../src/report.mjs';
import { fixture, fixtureChanges, fixturePath, output } from './helpers.mjs';

test('action and CLI review a two-commit repository, write outputs and honour runner settings', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'drupal-config-review-test-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const repository = join(directory, 'repository');
  const runner = join(directory, 'runner');
  await mkdir(repository);
  await mkdir(runner);
  const git = (...args) => execFileSync('git', args, { cwd: repository, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  git('init');
  git('config', '--local', 'user.name', 'Fixture');
  git('config', '--local', 'user.email', ['fixture', 'example.com'].join('@'));
  git('config', '--local', 'commit.gpgsign', 'false');
  git('config', '--local', 'core.autocrlf', 'false');
  await mkdir(join(repository, 'config'), { recursive: true });
  const config = join(repository, 'config', 'sync');
  await cp(fixturePath('before'), config, { recursive: true });
  git('add', '.');
  git('commit', '-m', 'Before configuration changes');
  const base = git('rev-parse', 'HEAD');
  await rm(config, { recursive: true });
  await cp(fixturePath('after'), config, { recursive: true });
  await mkdir(join(config, 'nested'));
  await writeFile(join(config, 'nested', 'ignored.yml'), 'label: Ignored\n');
  await writeFile(join(config, 'ignored.yaml'), 'label: Ignored\n');
  await writeFile(join(repository, 'outside.yml'), 'label: Ignored\n');
  git('add', '.');
  git('commit', '-m', 'After configuration changes');
  const head = git('rev-parse', 'HEAD');
  const env = { RUNNER_TEMP: runner, GITHUB_OUTPUT: join(runner, 'output'), GITHUB_STEP_SUMMARY: join(runner, 'summary'),
    INPUT_PATH: repository, INPUT_CONFIG_DIR: 'ignored', GITHUB_EVENT_NAME: 'push' };
  await writeFile(env.GITHUB_OUTPUT, 'existing=value\n');
  await writeFile(env.GITHUB_STEP_SUMMARY, 'Existing summary\n\n');
  const stdout = output();
  const stderr = output();
  const noFetch = async () => assert.fail('No comment request expected.');
  assert.equal(await main({ env, stdout, stderr, fetchImpl: noFetch }), 0);
  assert.equal(stderr.text, '');
  assert.equal(stdout.text, 'added: 1 | changed: 4 | removed: 1 | warnings: 4\n');
  const outputs = Object.fromEntries((await readFile(env.GITHUB_OUTPUT, 'utf8')).trim().split('\n').map((line) => {
    const index = line.indexOf('=');
    return [line.slice(0, index), line.slice(index + 1)];
  }));
  assert.equal(outputs.existing, 'value');
  for (const [key, expected] of Object.entries({ added: '1', changed: '4', removed: '1', warnings: '4' })) assert.equal(outputs[key], expected);
  const summaryPath = relative(runner, outputs['summary-path']);
  assert.ok(summaryPath && !summaryPath.startsWith('..') && !isAbsolute(summaryPath));
  const summary = await fixture('summary.md');
  assert.equal(await readFile(outputs['summary-path'], 'utf8'), summary);
  assert.equal(await readFile(env.GITHUB_STEP_SUMMARY, 'utf8'), `Existing summary\n\n${summary}`);

  const failError = output();
  const failOutput = join(runner, 'fail-output');
  assert.equal(await main({ env: { ...env, 'INPUT_FAIL-ON-WARNING': 'true', GITHUB_OUTPUT: failOutput },
    stdout: output(), stderr: failError, fetchImpl: noFetch }), 1);
  assert.match(failError.text, /^::error::.*fail-on-warning/);
  assert.match(await readFile(failOutput, 'utf8'), /warnings=4\n/);

  const cliJson = output();
  assert.equal(await cli(['--path', repository, '--json'], { stdout: cliJson, stderr: output() }), 0);
  assert.deepEqual(JSON.parse(cliJson.text), buildReport(await fixtureChanges()));
  const cliMarkdown = output();
  assert.equal(await cli(['--path', repository], { stdout: cliMarkdown, stderr: output() }), 0);
  assert.equal(cliMarkdown.text, summary);
  const cliError = output();
  assert.equal(await cli(['--path', repository, '--base', 'missing-base'], { stdout: output(), stderr: cliError }), 2);
  assert.match(cliError.text, /fetch-depth: 0/);
  await assert.rejects(readChanges({ path: repository, head: 'missing-head' }), /Head commit is not available/);
  await assert.rejects(readChanges({ path: repository, base: '--help' }), /Git commit references/);
  await assert.rejects(readChanges({ path: repository, configDir: '../outside' }), /relative directory/);

  // A rename is a removal and an addition, including names containing spaces.
  const renamed = 'field.field.node.article.field summary.yml';
  await rename(join(config, 'field.field.node.article.field_summary.yml'), join(config, renamed));
  git('add', '.');
  git('commit', '-m', 'Rename configuration');
  const renamedReport = buildReport(await readChanges({ path: repository, configDir: './config/sync/' }));
  assert.deepEqual(renamedReport.counts, { added: 1, changed: 0, removed: 1, warnings: 0 });
  assert.equal(renamedReport.removed[0].config, 'field.field.node.article.field_summary');
  assert.equal(renamedReport.added[0].config, renamed.slice(0, -4));

  // Event SHAs still select the original fixture commits after another commit exists.
  const eventPath = join(runner, 'event.json');
  await writeFile(eventPath, JSON.stringify({ number: 12, pull_request: { number: 12, base: { sha: base }, head: { sha: head } } }));
  const eventEnv = { ...env, GITHUB_EVENT_NAME: 'pull_request', GITHUB_EVENT_PATH: eventPath,
    GITHUB_API_URL: 'https://example.com/api/v3', GITHUB_REPOSITORY: 'example/project',
    'INPUT_COMMENT': 'true', 'INPUT_GITHUB-TOKEN': 'test-token' };
  const eventOut = output();
  const commentWarning = output();
  let requests = 0;
  assert.equal(await main({ env: eventEnv, stdout: eventOut, stderr: commentWarning, fetchImpl: async (url) => {
    requests++;
    assert.ok(url.startsWith('https://example.com/api/v3/repos/example/project/issues/12/comments'));
    return new Response('', { status: 403 });
  } }), 0);
  assert.equal(requests, 1);
  assert.equal(eventOut.text, stdout.text);
  assert.match(commentWarning.text, /^::warning::.*pull-requests: write/);

  const noChanges = output();
  assert.equal(await main({ env: { ...eventEnv, 'INPUT_BASE': head, 'INPUT_HEAD': head, 'INPUT_COMMENT': 'false' },
    stdout: noChanges, stderr: output(), fetchImpl: noFetch }), 0);
  assert.equal(noChanges.text, 'added: 0 | changed: 0 | removed: 0 | warnings: 0\n');
  assert.equal(await main({ env: { ...eventEnv, GITHUB_EVENT_NAME: 'pull_request_target' },
    stdout: output(), stderr: output(), fetchImpl: noFetch }), 0);
  const missingBaseError = output();
  assert.equal(await main({ env: { ...env, INPUT_BASE: 'missing-base' }, stdout: output(), stderr: missingBaseError }), 1);
  assert.match(missingBaseError.text, /^::error::.*fetch-depth: 0/);
});

test('action validates boolean inputs before reading the event or invoking Git', async () => {
  for (const input of ['COMMENT', 'FAIL-ON-WARNING']) {
    const stderr = output();
    assert.equal(await main({ env: { [`INPUT_${input}`]: 'yes' }, stdout: output(), stderr }), 1);
    assert.match(stderr.text, /^::error::.*must be true or false/);
  }
});
