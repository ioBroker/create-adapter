# Adapter creator in the browser

The web version of `@iobroker/create-adapter`: a wizard that creates the adapter **in the browser** and downloads it as a zip file. There is no server. The page can be hosted on GitHub Pages.

## How it works

- **The wizard** (`src/`, React + MUI) is built from the question definitions in `../src/lib/core`, so it asks the same questions as the CLI.
- **The generator** (`generator/`) is create-adapter itself: `../src` and `../templates`, bundled for the browser with esbuild (`generator/build.mjs`):
    - `fs`/`fs-extra` only read the raw files of the templates (`*.raw.*`, the default icon); they are bundled into the generator.
    - `path`, `os`, `url`, `Buffer` and `process` are replaced by small browser versions (`generator/shims/`).
    - Prettier uses its standalone build. ESLint (quote style) uses its universal build with the TypeScript parser.
    - Translations use the same Google Translate endpoint as the CLI, via https. Package versions come from the npm registry. Both allow requests from other sites (CORS).
- The page loads the generator (about 2 MB with gzip) in the background while the user answers the questions.
- `generator/prepare.ts` checks and completes the answers of the wizard (taken over from the former AWS Lambda), then `createFiles()` creates the files and `fflate` zips them.

## Commands

Run `npm ci` and `npm run build` in the root of create-adapter first: the type check of the wizard uses `../build/core.d.ts`.

```bash
npm ci
npm run dev          # builds the generator, starts Vite
npm run build        # generator + type check + page in dist/
npm run test:parity  # creates the files for all answer sets of the baseline tests in Node.js and in Chrome and compares them
npm run test:e2e     # after "npm run build": goes through the wizard in Chrome and checks the downloaded zip
node test/network-check.mjs  # creates one adapter with real translations and reports what was downloaded
```

The tests need Chrome or Edge (`CHROME_PATH` if it is not found). `test:e2e` answers the translation requests itself; `node test/ui-e2e.mjs --real-translations` uses Google Translate.

## Publishing

The workflow `.github/workflows/web-creator.yml` builds the page and runs both tests for every pull request and push to master. It publishes the page on GitHub Pages with every release (the commit `chore: release vX.Y.Z` of the release script) or when it is started by hand (Actions → Web creator → Run workflow). This needs GitHub Pages with the source "GitHub Actions" (Settings → Pages).
