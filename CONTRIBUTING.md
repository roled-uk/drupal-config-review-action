# Contributing

Clone the repository and use Node.js 20 or newer and Git. There are no dependencies to install and no build step. From the repository root, try the CLI with:

```sh
node bin/drupal-config-review.js --help
node bin/drupal-config-review.js --base HEAD~1 --head HEAD
```

Run the tests with:

```sh
npm test
```

This runs `node --test`. The suite includes a temporary Git repository for the Action and CLI; CI runs the tests on Node.js 20, 22 and 24 and also runs the local Action against a fixture repository.

Follow the existing JavaScript style: ES modules, two-space indentation, single quotes and semicolons. Use built-in Node.js APIs and keep the project free of runtime dependencies. Use UK spelling in documentation and messages. There is no separate formatter or lint command.

Keep pull requests small, add or update tests for changed behaviour, and run the suite before submitting. Describe what changed, why and how you tested it. Use `example.com` in examples and remove credentials, personal data and private site details from reports.

For vulnerabilities, follow [SECURITY.md](SECURITY.md).
