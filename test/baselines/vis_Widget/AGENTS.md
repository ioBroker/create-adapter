# AGENTS.md

Instructions for AI coding agents (Claude Code, GitHub Copilot, Codex, Cursor, Gemini and others) working on **ioBroker.test-widget**, a vis-2 widget set for ioBroker. The project was created with [`@iobroker/create-adapter`](https://github.com/ioBroker/create-adapter); the answers are stored in `.create-adapter.json`.

Read this file completely before you change anything. ioBroker changes faster than your training data: when this file contradicts what you remember, this file wins. When you are not sure, read the linked documentation instead of guessing. Keep this file up to date when the project structure changes.

## Project

- Language: TypeScript and React in `src-widgets/`.
- Minimum Node.js version: 22. Do not use APIs that are newer.
- Build output (`widgets/`, see `.gitignore`) is not in git, and `common.nogit` in `io-package.json` is `true`: users install the adapter from npm only, never from GitHub. Do not commit build output, and do not add a `prepare`, `install` or `postinstall` script that builds; the repository checker rejects those.

| Path | Purpose |
| --- | --- |
| `io-package.json` | ioBroker metadata: name, titles, news, dependencies, default config (`native`), objects created on install |
| `package.json` | npm metadata, dependencies and scripts |
| `src-widgets/` | vis-2 widgets (React and TypeScript) with their own `package.json`. `npm run build:widgets` builds them into `widgets/`. Never edit `widgets/` |
| `test/` | Package tests |
| `.github/workflows/test-and-release.yml` | CI: checks, tests on all supported Node.js versions and OSes |

## Commands

- `npm run build`: build the project. Run it after every change of the sources.
- `npm test`: package tests (`package.json` and `io-package.json`).
- `npm run translate`: translates new English texts into all languages (see below).

### Definition of done

A change is finished only when these commands pass, and you have run them yourself:

- `npm run build`
- `npm test`

Do not report success without running them, and report failures honestly.

For bigger changes, run the ioBroker repository checker in the project folder. It needs network access and the repository on GitHub:

```bash
npx @iobroker/repochecker https://github.com/AlCalzone/ioBroker.test-widget --local
```

## Never do this without an explicit request of the user

- Create a release, change the version, edit `common.news`, publish to npm, create git tags. npm versions cannot be reused.
- Push to the remote, open or comment on issues and pull requests, post in the forum, or add the adapter to the ioBroker repositories (latest/stable).
- Rename the adapter or change `common.name`. The name cannot be changed after the first release.
- Weaken checks to make them pass: no `eslint-disable`, `@ts-ignore`, `any` casts, skipped tests or changes of the CI workflow as a workaround. Fix the cause.
- Rewrite or reformat code that is not part of the task.
- Commit secrets: no API keys, passwords, tokens or personal data in code, tests, fixtures, logs or commits.
- Rewrite git history with `git commit --amend`, rebase, or force-push. These can destroy commits on shared branches; only do them when the user explicitly asks for it in clear words.

## Before you add something new

If the user asks for support of a device or a service, search first whether an ioBroker adapter for it already exists:

- [`sources-dist.json`](https://raw.githubusercontent.com/ioBroker/ioBroker.repositories/master/sources-dist.json) (compare `meta` and `io-package.json` where useful)
- npm packages named `iobroker.*`
- GitHub repositories in the ioBroker org and [ioBroker Community Adapters](https://github.com/iobroker-community-adapters)
- open and closed [adapter requests](https://github.com/ioBroker/AdapterRequests/issues)

Summarize briefly for the user before you scaffold a new repository:

```
Search — device/API:
Existing adapters:
Recommendation: USE | CONTRIBUTE | NEW — because:
```

- **USE:** an existing adapter already fits; no new project.
- **CONTRIBUTE:** fork the existing adapter repo and implement the missing feature or fix there. Do not start a second adapter for the same device without the user's confirmation.
- **NEW:** only after the search and the user's agreement. Comment on or open an [adapter request](https://github.com/ioBroker/AdapterRequests/issues) (claim the work, add the repo link later).

Do not create `io-package.json`, a GitHub repository, or a full project scaffold until the user has confirmed **USE**, **CONTRIBUTE**, or **NEW**.

## ioBroker rules

### Names and language

- Code, identifiers, comments, log messages, README and commit messages are in English. Other languages only come from the translation files.
- The repository is called `ioBroker.test-widget`, the npm package `iobroker.test-widget`.

### io-package.json and package.json

- Do not change `version` by hand.
- Keep `common.dependencies` (`js-controller`) and `common.globalDependencies` (`admin`) as `>=` versions. Never add `iobroker.js-controller` or `@iobroker/plugin-sentry` as npm dependencies.
- Validate against the [io-package.json schema](https://raw.githubusercontent.com/ioBroker/ioBroker.js-controller/master/schemas/io-package.json).

### vis-2 widgets

- The widgets are React components in `src-widgets/src/` based on `@iobroker/types-vis-2`. Build with `npm run build:widgets`; install packages for the widgets in `src-widgets/`.
- Widget texts are in `src-widgets/src/i18n/<lang>.json`. `npm run translate` does not find them automatically: add new texts to `en.json` and pass the file with `--base`.

### Translations, README and documentation

- ioBroker supports 11 languages: en, de, ru, pt, nl, fr, it, es, pl, uk, zh-cn. Write new texts in English and let `npm run translate` create the others; do not remove languages. You may also translate into all languages yourself; either way, every language file must be complete and not left in English by mistake.
- `npm run translate` is not always complete. After running it, check the non-English files for leftover English and translate those strings yourself or fix them with the user's help.
- If the repository has `docs/en`, `docs/de`, and similar folders, use them for extended documentation in those languages.
- Put **developer** documentation (build from source, debugging, contributing) in `DEVELOPMENT.md`, not in `README.md`.
- `README.md` is in English: what the adapter does, which devices or services it supports, the configuration and the most important states. Keep `## Changelog` and `## License` as the last sections.
- Do not add installation instructions that use npm git URLs, GitHub checkouts, or release `.tgz` archives in any project documentation, especially not in `README.md`. End users install released adapters through ioBroker Admin or the CLI (`iob add <adapter-name>`).
- If the README must mention installation at all, limit it to a short pointer to ioBroker Admin or `iob add <adapter-name>`.

### Dependencies

- Keep dependencies few and maintained, prefer Node.js built-ins. Runtime packages go into `dependencies`, everything else into `devDependencies`.
- Install with `npm install <package>` so `package-lock.json` stays in sync, and commit both files.
- Do not upgrade major versions of `@iobroker/*` packages, TypeScript or ESLint as a side effect of another task.

## Typical mistakes of AI agents in ioBroker adapters

- Writing `io-package.json`, the CI workflow or the ESLint configuration from memory instead of keeping the generated files.
- `role: "state"` everywhere, states without `type`, `read` or `write`, states created below other states, missing parent objects.
- Ignoring `ack`, or writing commands with `ack: true`.
- `setObject()` on every start, which deletes the user's settings of the object.
- Global `setTimeout()`/`setInterval()` that keep running after the adapter stopped, `process.exit()`.
- Passwords in plain text in `native` or in the log.
- A settings page in HTML when jsonConfig is used, languages hard-coded in the UI.
- Logging every polling cycle with `info`.
- A missing or outdated `info.connection`.
- Unsanitized object IDs from external data.
- Inventing APIs of js-controller, admin or `@iobroker/*` packages instead of looking them up.

## References

- Adapter development: https://github.com/ioBroker/ioBroker.docs/blob/master/docs/en/dev/adapterdev.md
- Best practices: https://github.com/ioBroker/ioBroker.docs/blob/master/docs/en/dev/bestpractices.md
- State roles: https://github.com/ioBroker/ioBroker.docs/blob/master/docs/en/dev/stateroles.md
- Object schema: https://github.com/ioBroker/ioBroker.docs/blob/master/docs/en/dev/objectsschema.md
- jsonConfig: https://github.com/ioBroker/ioBroker.docs/blob/master/docs/en/dev/adapterjsonconfig.md
- Review checklist for new adapters: https://github.com/ioBroker/ioBroker.repositories/blob/master/REVIEW_CHECKLIST.md
- Repository checker: https://github.com/ioBroker/ioBroker.repochecker
- Testing: https://github.com/ioBroker/testing
- Dev server: https://github.com/ioBroker/dev-server
- Release script: https://github.com/AlCalzone/release-script
