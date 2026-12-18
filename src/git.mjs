import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execute = promisify(execFile);

function configDirectory(value) {
  const directory = value.replace(/\\/g, '/');
  const parts = directory.split('/');
  if (directory.startsWith('/') || /^[A-Za-z]:/.test(directory) || parts.includes('..') || /[\x00-\x1f]/.test(directory)) {
    throw new Error('config-dir must be a relative directory inside the repository.');
  }
  return parts.filter((part) => part && part !== '.').join('/') || '.';
}

export async function readChanges({ path = '.', configDir = 'config/sync', base = 'HEAD~1', head = 'HEAD' } = {}) {
  const directory = configDirectory(configDir);
  const git = async (args) => (await execute('git', args, { cwd: path, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 })).stdout;
  const resolve = async (ref, isBase) => {
    if (!ref || ref.startsWith('-') || /[\x00-\x1f]/.test(ref)) throw new Error('base and head must be Git commit references.');
    try {
      return (await git(['rev-parse', '--verify', '--end-of-options', `${ref}^{commit}`])).trim();
    } catch (error) {
      if (error.code === 'ENOENT') throw new Error('Cannot run git in the repository at path. Check that git and the repository exist.');
      if (isBase) throw new Error('Base commit is not available. Check out the repository with fetch-depth: 0.');
      throw new Error('Head commit is not available. Check the head input and the checkout.');
    }
  };
  const baseCommit = await resolve(base, true);
  const headCommit = await resolve(head, false);
  let fields;
  try {
    fields = (await git(['--literal-pathspecs', 'diff', '--name-status', '-M', '-z', baseCommit, headCommit, '--', directory])).split('\0');
  } catch {
    throw new Error('Cannot compare the base and head commits with git diff.');
  }
  const directFile = (file) => {
    const relative = directory === '.' ? file : file.startsWith(`${directory}/`) ? file.slice(directory.length + 1) : '';
    return relative.endsWith('.yml') && !relative.includes('/');
  };
  const changes = [];
  const add = async (status, file) => {
    if (!directFile(file)) return;
    try {
      const before = status === 'added' ? '' : await git(['show', `${baseCommit}:${file}`]);
      const after = status === 'removed' ? '' : await git(['show', `${headCommit}:${file}`]);
      changes.push({ status, file, before, after });
    } catch {
      throw new Error('Cannot read a configuration file with git show. Check the base and head commits.');
    }
  };
  for (let index = 0; index < fields.length && fields[index];) {
    const status = fields[index++];
    const file = fields[index++];
    if (status.startsWith('R')) {
      const destination = fields[index++];
      await add('removed', file);
      await add('added', destination);
    } else if (status === 'A') {
      await add('added', file);
    } else if (status === 'D') {
      await add('removed', file);
    } else if (status === 'M' || status === 'T') {
      await add('changed', file);
    }
  }
  return changes;
}
