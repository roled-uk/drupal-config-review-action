import { appendFile, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { readChanges } from './git.mjs';
import { buildReport, countsLine, renderMarkdown } from './report.mjs';
import { updateComment } from './comment.mjs';

function command(level, message) {
  return `::${level}::${String(message).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A')}\n`;
}

export async function main({ env = process.env, stdout = process.stdout, stderr = process.stderr, fetchImpl = globalThis.fetch } = {}) {
  try {
    // The runner preserves hyphens in input names.
    const input = (name, fallback) => env[`INPUT_${name.toUpperCase()}`]?.trim() || fallback;
    const boolean = (name) => {
      const value = input(name, 'false');
      if (!['true', 'false'].includes(value)) throw new Error(`${name} must be true or false.`);
      return value === 'true';
    };
    const comment = boolean('comment');
    const failOnWarning = boolean('fail-on-warning');
    const event = env.GITHUB_EVENT_PATH ? JSON.parse(await readFile(env.GITHUB_EVENT_PATH, 'utf8')) : {};
    const report = buildReport(await readChanges({ path: input('path', '.'), configDir: input('config-dir', 'config/sync'),
      base: input('base', event.pull_request?.base?.sha || 'HEAD~1'), head: input('head', event.pull_request?.head?.sha || 'HEAD') }));
    const summary = renderMarkdown(report);
    const directory = await mkdtemp(join(env.RUNNER_TEMP || tmpdir(), 'drupal-config-review-'));
    const summaryPath = join(directory, 'summary.md');
    await writeFile(summaryPath, summary);
    if (env.GITHUB_OUTPUT) {
      const outputs = ['added', 'changed', 'removed', 'warnings'].map((key) => `${key}=${report.counts[key]}`);
      outputs.push(`summary-path=${summaryPath}`);
      await appendFile(env.GITHUB_OUTPUT, outputs.join('\n') + '\n');
    }
    if (env.GITHUB_STEP_SUMMARY) await appendFile(env.GITHUB_STEP_SUMMARY, summary);
    stdout.write(countsLine(report) + '\n');
    if (comment && env.GITHUB_EVENT_NAME === 'pull_request' && event.pull_request) {
      const repository = env.GITHUB_REPOSITORY || event.repository?.full_name;
      const number = event.pull_request.number || event.number;
      if (!repository || !number) throw new Error('The pull request event must identify its repository and number.');
      await updateComment({ apiUrl: env.GITHUB_API_URL, repository, number, token: input('github-token', ''), summary, fetchImpl,
        warn: (message) => stderr.write(command('warning', message)) });
    }
    if (failOnWarning && report.counts.warnings) {
      stderr.write(command('error', 'Drupal config review found warnings and fail-on-warning is true.'));
      return 1;
    }
    return 0;
  } catch (error) {
    stderr.write(command('error', error.message));
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await main();
}
