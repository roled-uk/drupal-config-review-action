# Drupal Config Review

added: 1 | changed: 4 | removed: 1 | warnings: 4

## Warnings

- core.extension: Development module enabled: devel.
- core.extension: Module uninstalled: pathauto.
- field.storage.node.field\_legacy: Removing field storage deletes the field's stored data.
- user.role.editor: Permission granted to editor: administer nodes.

## Added

### Field

- field.field.node.article.field\_summary - Summary, field\_summary on node article

## Changed

### Content type

- node.type.article - Article: Changed keys: description

### Extensions

- core.extension
  - Module enabled: devel
  - Module uninstalled: pathauto

### Role

- user.role.editor - Editor
  - Changed keys: permissions
  - Permission granted: administer nodes
  - Permission granted: edit any article content
  - Permission revoked: delete any article content

### View

- views.view.articles - Recent articles: Changed keys: display, status

## Removed

### Field storage

- field.storage.node.field\_legacy - field\_legacy on node
