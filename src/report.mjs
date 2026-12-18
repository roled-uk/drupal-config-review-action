import { describeChange, summariseKeys } from './describe.mjs';
import { warningsFor } from './warnings.mjs';

export function buildReport(changes) {
  const report = { counts: { added: 0, changed: 0, removed: 0, warnings: 0 }, warnings: [], added: [], changed: [], removed: [] };
  for (const change of changes) {
    const row = describeChange(change);
    report[row.status].push(row);
    report.warnings.push(...warningsFor(change, row));
  }
  for (const status of ['added', 'changed', 'removed']) {
    report[status].sort((a, b) => a.type.localeCompare(b.type) || a.config.localeCompare(b.config));
    report.counts[status] = report[status].length;
  }
  report.warnings.sort((a, b) => a.config.localeCompare(b.config) || a.message.localeCompare(b.message));
  report.counts.warnings = report.warnings.length;
  return report;
}

export function escapeMarkdown(value) {
  return String(value).replace(/[\x00-\x1f\x7f-\x9f\u2028\u2029]/g, ' ')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/\\/g, '\\\\').replace(/([|`*_[\]()])/g, '\\$1');
}

export function countsLine(report) {
  return ['added', 'changed', 'removed', 'warnings'].map((key) => `${key}: ${report.counts[key]}`).join(' | ');
}

function details(row) {
  const lines = [];
  if (row.modules) {
    for (const module of row.modules.added) lines.push(`Module enabled: ${module}`);
    for (const module of row.modules.removed) lines.push(`Module uninstalled: ${module}`);
    for (const theme of row.themes.added) lines.push(`Theme enabled: ${theme}`);
    for (const theme of row.themes.removed) lines.push(`Theme uninstalled: ${theme}`);
    if (row.status === 'changed') {
      // Weight changes do not enable or uninstall extensions, but still deserve a line.
      const otherKeys = row.keys.filter((key) => !['module', 'theme'].includes(key));
      if (otherKeys.length) lines.push(`Changed keys: ${summariseKeys(otherKeys)}`);
      if (!lines.length) lines.push('Extension settings updated');
    }
  } else if (row.status === 'changed') {
    lines.push(`Changed keys: ${summariseKeys(row.keys)}`);
  }
  if (row.permissions) {
    for (const permission of row.permissions.added) lines.push(`Permission granted: ${permission}`);
    for (const permission of row.permissions.removed) lines.push(`Permission revoked: ${permission}`);
  }
  return lines;
}

export function renderMarkdown(report) {
  if (!report.counts.added && !report.counts.changed && !report.counts.removed) return 'No Drupal configuration changes.\n';
  const lines = ['# Drupal Config Review', '', countsLine(report), ''];
  if (report.warnings.length) {
    lines.push('## Warnings', '');
    for (const warning of report.warnings) lines.push(`- ${escapeMarkdown(warning.config)}: ${escapeMarkdown(warning.message)}`);
    lines.push('');
  }
  for (const status of ['added', 'changed', 'removed']) {
    if (!report[status].length) continue;
    lines.push(`## ${status[0].toUpperCase()}${status.slice(1)}`, '');
    let type;
    for (const row of report[status]) {
      if (type !== row.type) {
        type = row.type;
        lines.push(`### ${type}`, '');
      }
      const name = row.name === row.config ? '' : ` - ${escapeMarkdown(row.name)}`;
      const descriptions = details(row);
      lines.push(`- ${escapeMarkdown(row.config)}${name}${descriptions.length === 1 ? `: ${escapeMarkdown(descriptions[0])}` : ''}`);
      if (descriptions.length > 1) {
        for (const description of descriptions) lines.push(`  - ${escapeMarkdown(description)}`);
      }
      lines.push('');
    }
  }
  return lines.join('\n').trimEnd() + '\n';
}

export function renderJson(report) {
  return JSON.stringify(report, null, 2) + '\n';
}
