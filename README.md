# Drupal Config Review

[![CI](https://github.com/roled-uk/drupal-config-review-action/actions/workflows/ci.yml/badge.svg)](https://github.com/roled-uk/drupal-config-review-action/actions/workflows/ci.yml) [![Licence: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

Drupal Config Review helps developers and teams understand exported Drupal configuration changes in pull requests. It turns a Git comparison into a readable summary and highlights changes that may need extra review.

- Groups added, changed and removed configuration by type, with changed keys and extension and permission changes.
- Reports warnings in a job summary and optionally creates or updates a pull request comment.
- Provides a CLI with Markdown or JSON output for local reviews.

## Usage

Add a workflow such as `.github/workflows/config-review.yml`:

```yaml
name: Drupal config review

on: pull_request

permissions:
  contents: read
  pull-requests: write

jobs:
  review:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
        with:
          fetch-depth: 0
      - uses: roled-uk/drupal-config-review-action@v1
        with:
          comment: true
```

The checkout must contain both commits. The action writes a job summary and outputs before failing when `fail-on-warning` is enabled. Commenting is optional and only runs on `pull_request` events. Fork pull requests receive a read-only token, so a forbidden comment request becomes a warning and the job summary still works.

## Action inputs

| Input | Default | Description |
| --- | --- | --- |
| `config-dir` | `config/sync` | Exported configuration directory, relative to the repository. |
| `path` | `.` | Repository to review. |
| `base` | Pull request base SHA, otherwise `HEAD~1` | Base commit reference. |
| `head` | Pull request head SHA, otherwise `HEAD` | Head commit reference. |
| `comment` | `false` | Set to `true` to create or update a pull request comment. |
| `github-token` | GitHub token | Token for the comment; needs `pull-requests: write`. |
| `fail-on-warning` | `false` | Set to `true` to fail after reporting warnings. |

## Action outputs

| Output | Description |
| --- | --- |
| `added` | Number of configuration objects added. |
| `changed` | Number of configuration objects changed. |
| `removed` | Number of configuration objects removed. |
| `warnings` | Number of warnings. |
| `summary-path` | Path to the Markdown summary on the runner. |

Counts are strings. The summary file is available to later steps in the same job and is not uploaded automatically.

## CLI

Node.js 20 or newer and Git are required. From a clone, with no install or build step:

```sh
node bin/drupal-config-review.js --base main --head HEAD
node bin/drupal-config-review.js --json
```

| Option | Default | Description |
| --- | --- | --- |
| `--base REF` | `HEAD~1` | Base commit. |
| `--head REF` | `HEAD` | Head commit. |
| `--config-dir DIR` | `config/sync` | Relative exported configuration directory. |
| `--path DIR` | `.` | Repository to review. |
| `--json` | | Print counts, warnings and changes as JSON instead of Markdown. |
| `--help`, `-h` | | Show help. |

The CLI exits **0** on success, including when warnings are present, and **2** for invalid arguments or a processing error. The action fails on an input or processing error, or when `fail-on-warning` is true and warnings exist.

Example Markdown output (excerpt):

```markdown
# Drupal Config Review

added: 0 | changed: 4 | removed: 0 | warnings: 3

## Warnings

- system.performance: CSS aggregation turned off.
- user.role.anonymous: Permission granted to anonymous: access user profiles.
- user.role.content\_editor: Permission granted to content\_editor: administer nodes.

## Changed

### Extensions

- core.extension: Module enabled: ban

### Role

- user.role.anonymous - Anonymous user
  - Changed keys: permissions
  - Permission granted: access user profiles
```

## Warnings

| Change | Warning |
| --- | --- |
| Field storage removed | Stored field data will be deleted. |
| Module uninstalled | Names the module. |
| Development module enabled | `devel`, `devel_generate`, `webprofiler`, `kint` or `stage_file_proxy`. |
| Permission granted | Any grant to anonymous or authenticated, or a permission starting with `administer` or `bypass` for any role. |
| Role becomes administrative | `is_admin` changes to `true`. |
| Aggregation turned off | CSS or JS preprocessing changes to `false` in `system.performance`. |

## Limitations

Only committed `.yml` files directly inside the configuration directory are compared; nested files and `.yaml` files are ignored. Renames are reported as a removal and an addition. The tool reads YAML text without a full YAML parser, which suits Drupal's exported format but may not interpret arbitrary YAML. Warnings cover the rules above and are not a complete security or configuration audit. Review the underlying changes before applying them.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for setup and tests.

## Security

See [SECURITY.md](SECURITY.md) for vulnerability reporting.

## Licence

[MIT](LICENSE).
