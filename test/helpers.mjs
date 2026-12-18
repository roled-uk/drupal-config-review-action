import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

export const fixturePath = (name) => fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url));
export const fixture = (name) => readFile(fixturePath(name), 'utf8');

export function output() {
  return { text: '', write(value) { this.text += value; } };
}

export async function fixtureChanges() {
  const beforeFiles = await readdir(fixturePath('before'));
  const afterFiles = await readdir(fixturePath('after'));
  const changes = [];
  for (const file of [...new Set([...beforeFiles, ...afterFiles])].sort()) {
    const before = beforeFiles.includes(file) ? await fixture(`before/${file}`) : '';
    const after = afterFiles.includes(file) ? await fixture(`after/${file}`) : '';
    if (before === after) continue;
    changes.push({ file: `config/sync/${file}`, before, after, status: !before ? 'added' : !after ? 'removed' : 'changed' });
  }
  return changes;
}
