import { describeChange } from './describe.mjs';
import { readMapping, readScalar, splitBlocks } from './yaml.mjs';

const developmentModules = new Set(['devel', 'devel_generate', 'webprofiler', 'kint', 'stage_file_proxy']);

export function warningsFor(change, row = describeChange(change)) {
  const warnings = [];
  const { before = '', after = '' } = change;
  const warn = (message) => warnings.push({ config: row.config, message });
  if (row.type === 'Field storage' && row.status === 'removed') {
    warn('Removing field storage deletes the field\'s stored data.');
  }
  if (row.modules) {
    for (const module of row.modules.removed) warn(`Module uninstalled: ${module}.`);
    for (const module of row.modules.added) {
      if (developmentModules.has(module)) warn(`Development module enabled: ${module}.`);
    }
  }
  if (row.permissions) {
    const role = row.config.slice('user.role.'.length);
    for (const permission of row.permissions.added) {
      if (['anonymous', 'authenticated'].includes(role) || /^(administer|bypass)/.test(permission)) {
        warn(`Permission granted to ${role}: ${permission}.`);
      }
    }
    if (readScalar(after, 'is_admin') === 'true' && readScalar(before, 'is_admin') !== 'true') {
      warn(`Role ${role} now has is_admin: true.`);
    }
  }
  if (row.config === 'system.performance' && row.status !== 'removed') {
    const oldBlocks = splitBlocks(before);
    const newBlocks = splitBlocks(after);
    for (const asset of ['css', 'js']) {
      if (oldBlocks.get(asset) !== newBlocks.get(asset)
        && readMapping(after, asset).preprocess === 'false' && readMapping(before, asset).preprocess !== 'false') {
        warn(`${asset.toUpperCase()} aggregation turned off.`);
      }
    }
  }
  return warnings;
}
