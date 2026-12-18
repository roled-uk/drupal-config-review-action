import { changedKeys, readList, readMapping, readScalar } from './yaml.mjs';

export function identify(config, text = '') {
  const parts = config.split('.');
  const label = readScalar(text, 'label');
  const name = readScalar(text, 'name');
  const result = (type, displayName) => ({ config, type, name: displayName || config });
  if (config.startsWith('node.type.')) return result('Content type', label);
  if (config.startsWith('taxonomy.vocabulary.')) return result('Vocabulary', name);
  if (config.startsWith('field.storage.')) return result('Field storage', `${parts.slice(3).join('.')} on ${parts[2]}`);
  if (config.startsWith('field.field.')) return result('Field', `${label ? `${label}, ` : ''}${parts.slice(4).join('.')} on ${parts[2]} ${parts[3]}`);
  if (config.startsWith('core.entity_form_display.') || config.startsWith('core.entity_view_display.')) {
    return result(parts[1] === 'entity_form_display' ? 'Form display' : 'View display', `${parts[2]} ${parts[3]}, mode ${parts.slice(4).join('.')}`);
  }
  if (config.startsWith('views.view.')) return result('View', label);
  if (config.startsWith('user.role.')) return result('Role', label);
  if (config.startsWith('block.block.')) return result('Block', readScalar(text, 'id'));
  if (config.startsWith('image.style.')) return result('Image style', label);
  if (config.startsWith('filter.format.') || config.startsWith('editor.editor.')) {
    return result(parts[0] === 'filter' ? 'Text format' : 'Editor', name || readScalar(text, 'format'));
  }
  if (config.startsWith('system.')) return result('System setting', config);
  if (config === 'core.extension') return result('Extensions', config);
  return result('Configuration', label);
}

function difference(before, after) {
  const oldValues = new Set(before);
  const newValues = new Set(after);
  return { added: [...newValues].filter((value) => !oldValues.has(value)).sort(),
    removed: [...oldValues].filter((value) => !newValues.has(value)).sort() };
}

export function describeChange({ status, file, before = '', after = '' }) {
  const config = file.split('/').at(-1).slice(0, -4);
  const row = { ...identify(config, status === 'removed' ? before : after), status,
    keys: status === 'changed' ? changedKeys(before, after) : [] };
  if (config === 'core.extension') {
    row.modules = difference(Object.keys(readMapping(before, 'module')), Object.keys(readMapping(after, 'module')));
    row.themes = difference(Object.keys(readMapping(before, 'theme')), Object.keys(readMapping(after, 'theme')));
  }
  if (config.startsWith('user.role.')) {
    row.permissions = difference(readList(before, 'permissions'), readList(after, 'permissions'));
  }
  return row;
}

export function summariseKeys(keys) {
  return keys.slice(0, 6).join(', ') + (keys.length > 6 ? ` and ${keys.length - 6} more` : '');
}
