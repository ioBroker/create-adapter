# Pass the current ioBroker repository checker

The [ioBroker repository checker](https://github.com/ioBroker/ioBroker.repochecker) (`@iobroker/repochecker` 5.24) reports several errors and warnings for adapters created with older versions of the adapter creator. This guide shows how to fix them in an existing adapter.

You can run the checker on your local working copy before you push:

```bash
npx @iobroker/repochecker https://github.com/<your-user>/ioBroker.<adapter-name> --local
```

## Test with Node.js 26

The test matrix must contain every Node.js version from your minimum version up to Node.js 26. In `.github/workflows/test-and-release.yml`:

```diff
     strategy:
       matrix:
-        node-version: [22.x, 24.x]
+        node-version: [22.x, 24.x, 26.x]
```

## Run the adapter tests after the checks and use `testing-action-check@v2`

```diff
     steps:
-      - uses: ioBroker/testing-action-check@v1
+      - uses: ioBroker/testing-action-check@v2
```

```diff
   adapter-tests:
+    needs: [check-and-lint]
+
     if: contains(github.event.head_commit.message, '[skip ci]') == false
```

## Do not enable Sentry without a token

Older versions generated the Sentry options of the deploy step active, although the comment above says to uncomment them. If you don't use Sentry, the release fails after publishing to npm. Comment the options out unless you have configured the `SENTRY_AUTH_TOKEN` secret:

```diff
-          sentry: true
-          sentry-token: ${{ secrets.SENTRY_AUTH_TOKEN }}
-          sentry-project: "iobroker-<adapter-name>"
-          sentry-version-prefix: "iobroker.<adapter-name>"
+          # sentry: true
+          # sentry-token: ${{ secrets.SENTRY_AUTH_TOKEN }}
+          # sentry-project: "iobroker-<adapter-name>"
+          # sentry-version-prefix: "iobroker.<adapter-name>"
```

## Update the Dependabot configuration

The checker expects a randomized cron schedule, a cooldown for npm updates, an ignore rule for major updates of `@types/node` and an entry for every directory with a `package.json` (e.g. `src-admin` and `src-widgets`). Replace `.github/dependabot.yml` with something like this (choose your own minute, hour and day):

```yaml
version: 2
updates:
    - package-ecosystem: npm
      directory: "/"
      schedule:
          interval: "cron"
          cronjob: "28 4 18 * *"
          timezone: "Europe/Berlin"
      open-pull-requests-limit: 15
      versioning-strategy: increase
      cooldown:
          default-days: 7
      ignore:
          - dependency-name: "@types/node"
            update-types: ["version-update:semver-major"]

    # Only if the adapter has a React admin UI
    - package-ecosystem: npm
      directory: "/src-admin"
      schedule:
          interval: "cron"
          cronjob: "28 4 18 * *"
          timezone: "Europe/Berlin"
      open-pull-requests-limit: 15
      versioning-strategy: increase
      cooldown:
          default-days: 7

    - package-ecosystem: github-actions
      directory: "/"
      schedule:
          interval: "cron"
          cronjob: "28 4 18 * *"
          timezone: "Europe/Berlin"
      open-pull-requests-limit: 15
```

## Replace the auto-merge workflow

`ahmadnassri/action-dependabot-auto-merge` no longer works. Delete `.github/workflows/dependabot-auto-merge.yml` and create `.github/workflows/automerge-dependabot.yml`:

```yaml
name: Auto-Merge Dependabot PRs

on:
    pull_request:
        types: [opened, synchronize, reopened]

jobs:
    auto-merge:
        runs-on: ubuntu-latest
        if: github.actor == 'dependabot[bot]'

        permissions:
            contents: write
            pull-requests: write

        steps:
            - name: Auto-merge Dependabot PRs
              uses: iobroker-bot-orga/action-automerge-dependabot@v1
              with:
                  github-token: ${{ secrets.GITHUB_TOKEN }}
                  merge-method: "squash"
```

The new action no longer needs the `AUTO_MERGE_TOKEN` secret. It reads the rules from `.github/auto-merge.yml` as before, but only supports `semver:patch`, `semver:minor` and `semver:major` as `update_type`. Remove rules with `security:*`:

```diff
 - match:
     dependency_type: production
     update_type: "semver:patch"
-- match:
-    dependency_type: production
-    update_type: "security:minor"
 - match:
     dependency_type: development
     update_type: "semver:minor"
```

## Require admin 7.6.20

In `io-package.json`:

```diff
     "globalDependencies": [
-      { "admin": ">=7.0.23" }
+      { "admin": ">=7.6.20" }
     ],
```

## Add the keyword `ioBroker`

In `package.json`:

```diff
   "keywords": [
+    "ioBroker",
     ...
   ],
```
