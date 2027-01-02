# Use new workflow badge link with branch

The GitHub Actions status badge in `README.md` now uses the workflow filename URL with the `branch` query parameter so that it only reflects the status of the default branch (instead of failing on Dependabot or feature PRs).

## Update `README.md`

In `README.md`, update the `**Tests:**` badge URL from:

```markdown
**Tests:** ![Test and Release](https://github.com/<user>/ioBroker.<adapter>/workflows/Test%20and%20Release/badge.svg)
```

to:

```markdown
**Tests:** ![Test and Release](https://github.com/<user>/ioBroker.<adapter>/actions/workflows/test-and-release.yml/badge.svg?branch=<default branch>)
```

Replace `<user>`, `<adapter>`, and `<default branch>` (e.g. `main` or `master`) with your repository's values.
