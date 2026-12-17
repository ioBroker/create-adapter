# Run the unit tests in CI

The adapter creator called the script for the unit tests `test:js` (JavaScript) or `test:ts` (TypeScript). The workflow `.github/workflows/test-and-release.yml` tests the adapter with `ioBroker/testing-action-adapter`, and this action runs only `npm run test:unit` and `npm run test:integration`. Without a `test:unit` script it logs `No unit tests defined, skipping...`. So the unit tests (`*.test.js` or `*.test.ts` files, for example `main.test.ts`) never ran in CI.

Newly created adapters call the script `test:unit`. The CI runs it on every Node.js version and operating system of the test matrix. Rename the script in your adapter to get the same.

## package.json

TypeScript:

```diff
-    "test:ts": "mocha --config test/mocharc.custom.json src/**/*.test.ts",
+    "test:unit": "mocha --config test/mocharc.custom.json \"src/**/*.test.ts\"",
     "test:package": "mocha test/package --exit",
     "test:integration": "mocha test/integration --exit",
-    "test": "npm run test:ts && npm run test:package",
+    "test": "npm run test:unit && npm run test:package",
```

Also put the glob in quotes as shown. Without quotes, `sh` on Linux reads `**` like `*`: as soon as there is a test file in a subfolder of `src`, mocha no longer gets `src/main.test.ts`.

If you use code coverage:

```diff
-    "coverage": "nyc npm run test:ts",
+    "coverage": "nyc npm run test:unit",
```

JavaScript (keep your command, only the name changes):

```diff
-    "test:js": "mocha --config test/mocharc.custom.json \"{!(node_modules|test)/**/*.test.js,*.test.js,test/**/test!(PackageFiles|Startup).js}\"",
+    "test:unit": "mocha --config test/mocharc.custom.json \"{!(node_modules|test)/**/*.test.js,*.test.js,test/**/test!(PackageFiles|Startup).js}\"",
     "test:package": "mocha test/package --exit",
     "test:integration": "mocha test/integration --exit",
-    "test": "npm run test:js && npm run test:package",
+    "test": "npm run test:unit && npm run test:package",
```

## An old test:unit script

Old adapters may still have `"test:unit": "mocha test/unit --exit"` and the file `test/unit.js`. These are the deprecated adapter unit tests, not your own tests. Remove both first, see [Remove deprecated unit tests](20220506_remove_unit_tests.md), then rename your script.

## Other places

Replace `test:js` or `test:ts` everywhere else you call it, for example in the table of scripts in `README.md`, in `.vscode/tasks.json`, in a lint-staged or husky configuration or in your own workflows. In `AGENTS.md`, the section "Tests" now says:

```diff
 - Unit tests are `*.test.ts` files next to the code (Mocha from `@iobroker/testing`, assertions with `node:assert/strict`). Add tests for new logic. Do not use chai.
+- `npm run test:unit` runs the unit tests. The CI runs only this script for them, so keep its name.
```

## Check

Run `npm run test:unit` locally and fix failing tests before you push: from now on they fail the CI. In the log of the job `adapter-tests`, the step "Run unit tests" shows `Unit test script found` and the results of mocha.

## Keeping the old name

If you want to keep `test:js` or `test:ts`, tell the action in `.github/workflows/test-and-release.yml` which script to run instead:

```diff
       - uses: ioBroker/testing-action-adapter@v1
         with:
           node-version: ${{ matrix.node-version }}
           os: ${{ matrix.os }}
+          unit-test-check-pattern: 'test:ts'
+          unit-test-command: 'npm run test:ts'
```
