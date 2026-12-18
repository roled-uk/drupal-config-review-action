import { parseArgs } from 'node:util';
import { readChanges } from './git.mjs';
import { buildReport, renderJson, renderMarkdown } from './report.mjs';

export const usage = `Usage: drupal-config-review [--base ref] [--head ref] [--config-dir config/sync] [--path .] [--json] [--help]

  --base REF       Base commit (default: HEAD~1)
  --head REF       Head commit (default: HEAD)
  --config-dir DIR Exported configuration directory (default: config/sync)
  --path DIR       Repository to review (default: .)
  --json           Print counts, warnings and configuration changes as JSON
  --help, -h       Show this help
`;

export function parseArguments(args) {
  const { values } = parseArgs({ args, allowPositionals: false, strict: true,
    options: { base: { type: 'string', default: 'HEAD~1' }, head: { type: 'string', default: 'HEAD' },
      'config-dir': { type: 'string', default: 'config/sync' }, path: { type: 'string', default: '.' },
      json: { type: 'boolean' }, help: { type: 'boolean', short: 'h' } } });
  if (values.help) return { help: true };
  for (const key of ['base', 'head', 'config-dir', 'path']) {
    if (!values[key].trim()) throw new Error(`${key} must not be empty.`);
  }
  return { base: values.base, head: values.head, configDir: values['config-dir'], path: values.path, json: values.json || false };
}

export async function main(args, { stdout = process.stdout, stderr = process.stderr } = {}) {
  let options;
  try {
    options = parseArguments(args);
  } catch (error) {
    stderr.write(`${error.message}\n${usage}`);
    return 2;
  }
  if (options.help) {
    stdout.write(usage);
    return 0;
  }
  try {
    const report = buildReport(await readChanges(options));
    stdout.write(options.json ? renderJson(report) : renderMarkdown(report));
    return 0;
  } catch (error) {
    stderr.write(`${error.message}\n`);
    return 2;
  }
}
