# Changelog

All notable changes to this project are documented here, following the Keep a
Changelog format. Versions follow Semantic Versioning.

## [1.0.0] - 2026-12-18

### Added

- A GitHub Action and CLI for reviewing committed Drupal configuration changes.
- Grouped Markdown summaries of added, changed and removed configuration, including extension and permission changes.
- Warnings for field storage removal, module changes, permission grants, administrative roles and disabled aggregation.
- GitHub job summaries, optional pull request comments, outputs and an optional warning failure threshold.
- CLI Markdown and JSON output, configurable commit references and configuration directory, and exit codes for automation.
- Tests using the built-in Node.js test runner and a CI self-test of the Action.

[1.0.0]: https://github.com/roled-uk/drupal-config-review-action/releases/tag/v1.0.0
