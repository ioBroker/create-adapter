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

## Update @iobroker/testing to 6.3.4 or newer

On Node.js 22 and newer, the integration tests install the `dev` version of `js-controller` by default, which is now version 8.
`@iobroker/testing` 5.x and 6.x before 6.3.4 fail with it, because the test installation gets no `iobroker.json`:

```
Error: /tmp/test-iobroker.<adapter>/iobroker-data/iobroker.json: ENOENT: no such file or directory
```

Update `@iobroker/testing` in the `devDependencies` of your `package.json`:

```diff
-   "@iobroker/testing": "^5.2.2",
+   "@iobroker/testing": "^6.3.4",
```

Notes on version 6:

- Its `engines` field requires Node.js 22.19 or newer, so `npm install` warns about it on Node.js 20.
  The integration tests still run there: on Node.js 20 and older, `@iobroker/testing` installs `js-controller` 7.2.2.
- The package tests fail if `package.json` defines a `prepare` script.
- Since 6.1.0, `harness.changeAdapterConfig()` encrypts the properties listed in `encryptedNative` itself.
  Integration tests must pass those values as plain text.

See the [changelog of @iobroker/testing](https://github.com/ioBroker/testing/blob/master/CHANGELOG.md).

## After the changes

1. Run `npm install`
2. Run `npm run check` (if you use type checking) or `npx tsc --noEmit`, then `npm test` and `npm run test:integration`
