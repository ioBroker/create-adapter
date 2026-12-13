# Explicit `types` in tsconfig.json and @iobroker/testing 6

## List the global typings in `tsconfig.json`

Current versions of `@tsconfig/node20`, `@tsconfig/node22` and `@tsconfig/node24` set `"types": ["node"]`.
TypeScript then no longer loads the other packages in `node_modules/@types` automatically,
so the type check fails in test files with errors like:

```
main.test.js(15,1): error TS2593: Cannot find name 'describe'.
```

TypeScript 6 has the same behavior by default.
To fix this, add the typings of the test runner to the `compilerOptions` in your root `tsconfig.json`
(`@types/mocha` is installed as a dependency of `@iobroker/testing`):

```diff
 	"compilerOptions": {
 		// ...
 		"resolveJsonModule": true,
+
+		// @tsconfig/node20 only includes the Node.js typings, so the typings
+		// of the test runner (mocha, installed with @iobroker/testing) must be listed here
+		"types": ["node", "mocha"],
```

If your adapter uses other global typings, for example `chai/register-should` or `sinon-chai`, add them to this list as well.
The other `tsconfig.*.json` files extend the root `tsconfig.json` and need no change.

## Choose the matching @iobroker/testing version

`@iobroker/testing` 6.0.0 dropped support for Node.js 18 and 20 and requires Node.js 22.19 or newer.

- If your adapter still supports Node.js 20 (`"engines": { "node": ">=20" }` and Node.js 20.x in the test matrix of
  `.github/workflows/test-and-release.yml`), stay on version 5:

  ```diff
  -   "@iobroker/testing": "^5.2.2",
  +   "@iobroker/testing": "^5.3.0",
  ```

- If your adapter requires Node.js 22 or newer, you can update to version 6:

  ```diff
  -   "@iobroker/testing": "^5.2.2",
  +   "@iobroker/testing": "^6.3.4",
  ```

  Version 6 fails the package tests if `package.json` defines a `prepare` script, and since 6.1.0
  `harness.changeAdapterConfig()` encrypts the properties listed in `encryptedNative` itself:
  integration tests must pass those values as plain text.
  See the [changelog of @iobroker/testing](https://github.com/ioBroker/testing/blob/master/CHANGELOG.md).

Dependabot does not distinguish between these cases. If your adapter supports Node.js 20, do not merge a Dependabot PR
that updates `@iobroker/testing` to version 6.

## After the changes

1. Run `npm install`
2. Run `npm run check` (if you use type checking) or `npx tsc --noEmit` and `npm test` to verify everything works
