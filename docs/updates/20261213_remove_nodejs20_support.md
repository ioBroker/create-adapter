# Remove Node.js 20 support

Node.js 20 reached its end of life in April 2026, and the ioBroker ecosystem no longer supports it:

- `js-controller` 8 requires Node.js 22.22.2 or newer
- `@iobroker/testing` 6 requires Node.js 22.19 or newer
- `vis-2` (through `@iobroker/ai-core`) and `vis` 1.6 require Node.js 22 or newer

The adapter creator therefore offers only Node.js 22 and 24 as the minimum version, and Node.js 22 is the default.
The creator itself also requires Node.js 22 or newer now.

## Migration behavior

When an existing adapter is migrated (`--migrate`), an adapter that uses `@tsconfig/node18` or `@tsconfig/node20`
is upgraded to Node.js 22 as the minimum version.

When an answer file (`.create-adapter.json`) with `"nodeVersion": "18"` or `"20"` is replayed (`--replay`),
Node.js 22 is used instead.

## Manual migration for existing adapters

### 1. Update the engines field in package.json

```diff
 {
   "engines": {
-    "node": ">= 20"
+    "node": ">= 22"
   }
 }
```

### 2. Update the Node.js type definitions

```bash
npm i -D @types/node@22
```

### 3. Update the TypeScript configuration base

```bash
npm uninstall -D @tsconfig/node20
npm i -D @tsconfig/node22
```

```diff
 {
-  // https://github.com/tsconfig/bases#node-20-tsconfigjson
-  "extends": "@tsconfig/node20/tsconfig.json",
+  // https://github.com/tsconfig/bases#node-22-tsconfigjson
+  "extends": "@tsconfig/node22/tsconfig.json",
```

`@tsconfig/node22` sets `"types": ["node"]`, so check that the typings of your test runner are listed as well,
see [Explicit `types` in tsconfig.json](20261213_tsconfig_types_and_testing_6.md).

### 4. Update the GitHub Actions workflow

Edit `.github/workflows/test-and-release.yml`:

```diff
       - uses: ioBroker/testing-action-check@v1
         with:
-          node-version: '20.x'
+          node-version: '22.x'
```

```diff
     strategy:
       matrix:
-        node-version: [20.x, 22.x, 24.x]
+        node-version: [22.x, 24.x]
         os: [ubuntu-latest, windows-latest, macos-latest]
```

```diff
       - uses: ioBroker/testing-action-deploy@v1
         with:
-          node-version: '20.x'
+          node-version: '22.x'
```

### 5. Update @iobroker/testing

With Node.js 20 gone, nothing holds `@iobroker/testing` back anymore. Update it to 6.3.4 or newer:

```bash
npm i -D @iobroker/testing@latest
```
