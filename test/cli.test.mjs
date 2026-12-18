import test from 'node:test';
import assert from 'node:assert/strict';
import { main, parseArguments, usage } from '../src/cli.mjs';
import { output } from './helpers.mjs';

test('CLI defaults and flags map to the Git review options', () => {
  assert.deepEqual(parseArguments([]), { base: 'HEAD~1', head: 'HEAD', configDir: 'config/sync', path: '.', json: false });
  assert.deepEqual(parseArguments(['--base', 'main', '--head', 'branch', '--config-dir', 'config/export', '--path', 'project', '--json']),
    { base: 'main', head: 'branch', configDir: 'config/export', path: 'project', json: true });
});

test('CLI returns 2 for invalid usage and 0 for help without Git access', async () => {
  for (const args of [['--invalid'], ['unexpected'], ['--base'], ['--head'], ['--path'], ['--config-dir'], ['--base', ''], ['--path', ' ']]) {
    const stderr = output();
    assert.equal(await main(args, { stdout: output(), stderr }), 2);
    assert.ok(stderr.text.includes(usage));
  }
  for (const flag of ['--help', '-h']) {
    const stdout = output();
    const stderr = output();
    assert.equal(await main([flag], { stdout, stderr }), 0);
    assert.equal(stdout.text, usage);
    assert.equal(stderr.text, '');
  }
});
