// These helpers read Drupal's exported YAML, not arbitrary YAML documents.
export function splitBlocks(text = '') {
  const blocks = new Map();
  let key;
  for (const line of text.replace(/\r\n/g, '\n').split('\n')) {
    const match = /^([A-Za-z0-9_.-]+):(?:\s|$)/.exec(line);
    if (match) {
      key = match[1];
      blocks.set(key, []);
    }
    if (key) blocks.get(key).push(line);
  }
  return new Map([...blocks].map(([name, lines]) => [name, lines.join('\n').trimEnd()]));
}

export function decodeScalar(value) {
  const text = value.trim();
  if (text.startsWith('\'') && text.endsWith('\'')) return text.slice(1, -1).replace(/''/g, '\'');
  if (text.startsWith('"') && text.endsWith('"')) {
    try { return JSON.parse(text); } catch { return text.slice(1, -1); }
  }
  return text;
}

export function readScalar(text, key) {
  const block = splitBlocks(text).get(key);
  if (!block) return undefined;
  const value = block.split('\n')[0].slice(key.length + 1).trim();
  if (!value || ['{}', '[]', '|', '>', '|-', '>-'].includes(value)) return undefined;
  return decodeScalar(value);
}

export function readMapping(text, key) {
  const block = splitBlocks(text).get(key) || '';
  return Object.fromEntries(block.split('\n').slice(1).flatMap((line) => {
    const match = /^  ([A-Za-z0-9_.-]+):\s*(.*)$/.exec(line);
    return match ? [[match[1], decodeScalar(match[2])]] : [];
  }));
}

export function readList(text, key) {
  const block = splitBlocks(text).get(key) || '';
  return block.split('\n').slice(1).flatMap((line) => {
    const match = /^  - (.+)$/.exec(line);
    return match ? [decodeScalar(match[1])] : [];
  });
}

export function changedKeys(before, after) {
  const oldBlocks = splitBlocks(before);
  const newBlocks = splitBlocks(after);
  return [...new Set([...oldBlocks.keys(), ...newBlocks.keys()])]
    .filter((key) => oldBlocks.get(key) !== newBlocks.get(key)).sort();
}
