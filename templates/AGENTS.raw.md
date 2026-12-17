# AGENTS.md

Instructions for AI coding agents (Claude Code, GitHub Copilot, Codex, Cursor, Gemini and others) working on **ioBroker.{{adapterName}}**, <!-- if adapter -->an ioBroker adapter<!-- endif --><!-- if widgetsOnly -->a vis-2 widget set for ioBroker<!-- endif -->. The project was created with [`@iobroker/create-adapter`](https://github.com/ioBroker/create-adapter); the answers are stored in `.create-adapter.json`.

Read this file completely before you change anything. ioBroker changes faster than your training data: when this file contradicts what you remember, this file wins. When you are not sure, read the linked documentation instead of guessing. Keep this file up to date when the project structure changes.

## Project

<!-- if typescript -->
- Language: TypeScript, compiled by `build-adapter` from `src/` into `build/`. Never edit `build/`.
<!-- endif -->
<!-- if typescriptWithoutBuild -->
- Language: TypeScript that Node.js runs directly from `src/` (type stripping, no build step). Use only erasable TypeScript syntax: no `enum`, no `namespace`, no parameter properties. `npm run check` type-checks the code.
<!-- endif -->
<!-- if widgetsOnly -->
- Language: TypeScript and React in `src-widgets/`.
<!-- endif -->
<!-- if javascript -->
- Language: JavaScript (CommonJS)<!-- if typeChecking -->, type-checked with TypeScript and JSDoc comments<!-- endif -->.
<!-- endif -->
- Minimum Node.js version: {{minNodeVersion}}. Do not use APIs that are newer.
<!-- if build -->
- Build output (<!-- if typescript -->`build/`, <!-- endif --><!-- if reactAdmin -->the built admin UI in `admin/`, <!-- endif --><!-- if widgets -->`widgets/`, <!-- endif -->see `.gitignore`) is not in git, and `common.nogit` in `io-package.json` is `true`: users install the adapter from npm only, never from GitHub. Do not commit build output, and do not add a `prepare`, `install` or `postinstall` script that builds; the repository checker rejects those.
<!-- endif -->

| Path | Purpose |
| --- | --- |
| `io-package.json` | ioBroker metadata: name, titles, news, dependencies, default config (`native`), objects created on install |
| `package.json` | npm metadata, dependencies and scripts |
<!-- if adapter -->
| `{{mainFile}}` | Adapter code, starts in `onReady()` |
| `{{configTypes}}` | Types of `this.config`, keep them in sync with `native` in `io-package.json` |
<!-- endif -->
<!-- if jsonConfig -->
| `admin/jsonConfig.json` | Settings UI (jsonConfig), texts in `admin/i18n/<lang>.json` |
<!-- endif -->
<!-- if htmlAdmin -->
| `admin/index_m.html` | Settings UI (HTML with materialize CSS) |
<!-- endif -->
<!-- if reactAdmin -->
| `src-admin/` | Admin UI (React 19, MUI, `@iobroker/gui-components`, Vite) with its own `package.json`. `npm run build:react` builds it into `admin/`. Never edit the build output in `admin/` (`admin/assets/`<!-- if reactSettings -->, `admin/index_m.html`<!-- endif --><!-- if reactTab -->, `admin/tab_m.html`<!-- endif -->) |
<!-- endif -->
<!-- if widgets -->
| `src-widgets/` | vis-2 widgets (React and TypeScript) with their own `package.json`. `npm run build:widgets` builds them into `widgets/`. Never edit `widgets/` |
<!-- endif -->
| `test/` | Package tests<!-- if adapter --> and integration tests<!-- endif --> |
| `.github/workflows/test-and-release.yml` | CI: checks, tests on all supported Node.js versions and OSes<!-- if releaseScript -->, release to npm<!-- endif --> |

## Commands

<!-- if build -->
- `npm run build`: build the project. Run it after every change of the sources.
<!-- endif -->
<!-- if check -->
- `npm run check`: type-check the code.
<!-- endif -->
<!-- if eslintRoot -->
- `npm run lint`: ESLint<!-- if officialEslint --> with `@iobroker/eslint-config`<!-- endif --><!-- if prettier --> and Prettier<!-- endif -->.
<!-- endif -->
<!-- if eslintReact -->
- `npm run lint:react`: ESLint for `src-admin`.
<!-- endif -->
<!-- if eslintWidgets -->
- `npm run lint:widgets`: ESLint for `src-widgets`.
<!-- endif -->
- `npm test`: <!-- if adapter -->unit tests and <!-- endif -->package tests (`package.json` and `io-package.json`).
<!-- if adapter -->
- `npm run test:integration`: starts a real js-controller with the adapter and checks that it runs.
<!-- endif -->
- `npm run translate`: translates new English texts into all languages (see below).
<!-- if devServerLocal -->
- `npm run dev-server -- setup` once, then `npm run dev-server -- watch`: runs the adapter in a local ioBroker test installation with admin.
<!-- endif -->
<!-- if devServerGlobal -->
- `dev-server setup` once, then `dev-server watch` (globally installed `@iobroker/dev-server`): runs the adapter in a local ioBroker test installation with admin.
<!-- endif -->
<!-- if releaseScript -->
- `npm run release patch|minor|major`: creates a release. **Only when the user explicitly asks for it.**
<!-- endif -->

### Definition of done

A change is finished only when these commands pass, and you have run them yourself:

<!-- if build -->
- `npm run build`
<!-- endif -->
<!-- if check -->
- `npm run check`
<!-- endif -->
<!-- if eslintRoot -->
- `npm run lint`
<!-- endif -->
<!-- if eslintReact -->
- `npm run lint:react`
<!-- endif -->
<!-- if eslintWidgets -->
- `npm run lint:widgets`
<!-- endif -->
- `npm test`
<!-- if adapter -->
- `npm run test:integration`
<!-- endif -->

Do not report success without running them, and report failures honestly.

For bigger changes, run the ioBroker repository checker in the project folder. It needs network access and the repository on GitHub:

```bash
npx @iobroker/repochecker https://github.com/{{authorGithub}}/ioBroker.{{adapterName}} --local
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
- The repository is called `ioBroker.{{adapterName}}`, the npm package `iobroker.{{adapterName}}`.
<!-- if adapter -->
- Object IDs: use stable IDs (serial numbers, device IDs), not display names that the user can change. A dot separates hierarchy levels and must not appear inside a part. Clean IDs built from external data with `name.replace(this.FORBIDDEN_CHARS, "_")` and prefer `A-Za-z0-9-_`.
<!-- endif -->

### io-package.json and package.json

- Do not change `version` by hand<!-- if releaseScript -->; the release script updates `package.json`, `io-package.json`, `common.news` and the changelog together<!-- endif -->.
<!-- if releaseScript -->
- Describe every user-visible change in `README.md` under `### **WORK IN PROGRESS**` in the changelog section, one line per change. The release script turns it into the next version.
<!-- endif -->
- Keep `common.dependencies` (`js-controller`) and `common.globalDependencies` (`admin`) as `>=` versions. Never add `iobroker.js-controller` or `@iobroker/plugin-sentry` as npm dependencies.
<!-- if adapter -->
- Every config option needs a default value in `native`. Passwords, tokens and API keys go into **both** `encryptedNative` and `protectedNative`; js-controller decrypts them into `this.config` automatically.
- Naming: use `bind` and `v6bind` for the address the adapter listens on; use `ip` (or a similar name) for the **target** host or device the adapter connects to. Do not use `bind` for a remote IP.
- Keep `common.connectionType`, `common.dataSource` and `common.tier` correct when the adapter changes.
<!-- endif -->
- Validate against the [io-package.json schema](https://raw.githubusercontent.com/ioBroker/ioBroker.js-controller/master/schemas/io-package.json).

<!-- if adapter -->
### Objects and states

- Structure: `device` > `channel` > `state`, `folder` for other grouping. Create the parent objects before their children. A state is always a leaf, never a parent.
- Create objects once at startup with `setObjectNotExistsAsync()`, and use `extendObjectAsync()` to change parts of them. Do not use `setObject()` for existing objects, it overwrites what the user configured (custom settings, history, names). The functions `createState()`, `createChannel()` and `createDevice()` are deprecated.
- Every state needs `common.name`, `common.type`, `common.role`, `common.read` and `common.write`, plus `unit`, `min`, `max` and `states` where they apply.
- To replace the enum in `common.states` (allowed values for a state), call `extendObjectAsync()` with `common: { states: null }` first to clear the old list, then call `extendObjectAsync()` again with the new `states` object. Do not leave old keys merged with new ones.
- Use the most specific [state role](https://github.com/ioBroker/ioBroker.docs/blob/master/docs/en/dev/stateroles.md), never the generic `state` when a specific role exists. `value.*`, `indicator.*` and `sensor.*` are read-only (`write: false`); `level.*` and `switch.*` are writable; `button` is write-only (`read: false`).
- `ack`: values that come from the device or service are written with `ack: true`. A state change with `ack: false` is a command from the user or a script: in `onStateChange()` react only to `ack: false`, send the command, then write the confirmed value with `ack: true`. Confirm every command, also one that the device rejects or cannot carry out: then write the value the device really has, with `ack: true`. The system health of admin reports a command of a device that is still without `ack` after 10 minutes as not confirmed.
- Write a state only when its value changed, e.g. with `setStateChangedAsync()`.
<!-- if connectionIndicator -->
- `info.connection` shows whether the adapter is connected to the device or service. Set it to `true` or `false` on every change of the connection and to `false` in `onUnload()`.
<!-- endif -->
<!-- if !connectionIndicator -->
- When the adapter connects to a device or service, add the state `info.connection` (role `indicator.connected`) to `instanceObjects` in `io-package.json` and keep it up to date.
<!-- endif -->
- Delete the adapter's own objects that no longer exist on the device or service (`delObjectAsync(id, { recursive: true })`).
- See the [object schema](https://github.com/ioBroker/ioBroker.docs/blob/master/docs/en/dev/objectsschema.md) for all object types and their properties.

### Adapter code

- Talk to ioBroker only through the adapter object of `@iobroker/adapter-core`: no direct access to the databases or to the files of the ioBroker installation.
- `onUnload(callback)` must stop all timers, close all connections, sockets and servers, and call `callback()` in every case (use `try`/`finally`). It must finish quickly.
- Timers: use `this.setTimeout()`, `this.setInterval()`, `this.clearTimeout()` and `this.clearInterval()` instead of the global functions.
- Never call `process.exit()`, use `this.terminate()`.
- Use `async`/`await`. No synchronous file or network I/O while the adapter runs. Handle every rejected promise: unhandled rejections crash the adapter.
- Logging: `info` only for important events (start, connected, disconnected), details with `debug`. An error message says what failed and what the user can do. Never log passwords or tokens, not even with `debug`. Do not repeat the same error in every polling cycle.
- Polling: never more often than the data changes, the interval comes from the config with a sensible minimum. Schedule the next poll with `this.setTimeout()` after the current one has finished, so requests cannot pile up. Back off on errors and respect the rate limits of the API.
- HTTP requests: use the built-in `fetch()`. Do not use the deprecated `request` package.
- Files: store data in `utils.getAbsoluteInstanceDataDir(this)` or in the ioBroker file storage (`this.writeFileAsync()`). Never write into the adapter's own directory, it is replaced on every update.
- When the adapter answers messages (`common.messagebox`), answer with `this.sendTo(obj.from, obj.command, result, obj.callback)` and implement the [`help` message for AI agents](https://github.com/ioBroker/ioBroker.docs/blob/master/docs/en/dev/adapterhelp.md).
- If the adapter knows of problems that admin cannot see in the objects and states (a license that expires, a login that the service rejects, a device that needs a firmware update), declare `common.supportedMessages.health` and answer the message [`getHealth`](https://github.com/ioBroker/ioBroker.docs/blob/master/docs/en/dev/adapterhealth.md). admin shows the findings on its page "System health".
- If the adapter refers to states of other adapters in its configuration or its files (scripts, views, scenes, flows), declare `common.supportedMessages.stateUsages` and answer the message [`getStateUsages`](https://github.com/ioBroker/ioBroker.docs/blob/master/docs/en/dev/adapterstateusages.md), so admin can show where a state is used and warn before it is deleted.
<!-- if schedule -->
- The adapter is started by a schedule: do the work in `onReady()` and call `this.terminate()` when it is done.
<!-- endif -->
<!-- endif -->

<!-- if anyAdminUi -->
### Admin UI

<!-- if jsonConfig -->
- The settings page is defined in `admin/jsonConfig.json` ([documentation](https://github.com/ioBroker/ioBroker.docs/blob/master/docs/en/dev/adapterjsonconfig.md), [schema](https://raw.githubusercontent.com/ioBroker/ioBroker.admin/master/packages/jsonConfig/schemas/jsonConfig.json)). Do not create an HTML or React settings page.
- Labels are English texts and are translated through `admin/i18n/<lang>.json` (`"i18n": true`). Add new texts to `admin/i18n/en.json`, then run `npm run translate`.
- For a new option: add the field to `jsonConfig.json`, the default value to `native` in `io-package.json` and the type to `{{configTypes}}`. Secrets use `"type": "password"` and the lists `encryptedNative`/`protectedNative`.
<!-- endif -->
<!-- if htmlAdmin -->
- The settings page is `admin/index_m.html` (materialize CSS)<!-- if wordsJs --> with the translations in `admin/words.js`<!-- endif --><!-- if !wordsJs --> with the translations in `admin/i18n/<lang>.json`<!-- endif -->. New adapters should use jsonConfig instead; suggest the migration to the user, but do not do it unasked.
<!-- endif -->
<!-- if reactAdmin -->
- The React UI lives in `src-admin/src/`<!-- if reactSettings -->: `App` and `components/Settings` for the settings page<!-- endif --><!-- if reactTab -->, `TabApp` for the tab<!-- endif -->. It uses MUI and `@iobroker/gui-components` (`GenericApp`, `I18n`, theme and dialogs). Use these components instead of adding other UI libraries.
- Texts: `I18n.t("English text")` with the translations in `src-admin/src/i18n/<lang>.json`. Add new texts to `en.json`, then run `npm run translate`.
- Build with `npm run build:react`, develop with `npm run watch:react`. Install packages for the UI in `src-admin/`, not in the root.
<!-- endif -->
<!-- endif -->

<!-- if widgets -->
### vis-2 widgets

- The widgets are React components in `src-widgets/src/` based on `@iobroker/types-vis-2`. Build with `npm run build:widgets`; install packages for the widgets in `src-widgets/`.
- Widget texts are in `src-widgets/src/i18n/<lang>.json`. `npm run translate` does not find them automatically: add new texts to `en.json` and pass the file with `--base`.
<!-- endif -->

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

<!-- if adapter -->
### Tests

- Unit tests are `*.test.<!-- if typescriptAny -->ts<!-- endif --><!-- if javascript -->js<!-- endif -->` files next to the code (Mocha from `@iobroker/testing`, assertions with `node:assert/strict`). Add tests for new logic. Do not use chai.
- `npm run test:unit` runs the unit tests. The CI runs only this script for them, so keep its name.
- `test/integration.js` uses `@iobroker/testing` to start the adapter in a real js-controller; add checks for new features there when it is practical.
- Tests never call real cloud services with real credentials: mock the network.
<!-- endif -->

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
