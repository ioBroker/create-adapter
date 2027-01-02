# Update to TypeScript 6

Adapters created with the adapter creator now get the newest versions of all packages that fit together. For TypeScript this is 6.0 instead of 5.9.

Do not update to TypeScript 7 yet: it has no JavaScript API, so neither `typescript-eslint` (used by `@iobroker/eslint-config`) nor `ts-node` work with it.

## package.json

```diff
   "devDependencies": {
-    "typescript": "~5.9.3"
+    "typescript": "~6.0.3"
   }
```

## tsconfig.build.json

TypeScript 6 no longer derives the source folder from the compiled files. Without `rootDir`, the build stops with the error `TS5011`. Adapters without a build step do not have this file:

```diff
   "compilerOptions": {
     "allowJs": false,
     "checkJs": false,
     "noEmit": false,
-    "declaration": false
+    "declaration": false,
+    "rootDir": "./src"
   },
```

## tsconfig.json

The same applies to the tests, which `ts-node` runs with the settings of the root `tsconfig.json`. `tsconfig.build.json` overrides the value for the build:

```diff
     "noEmitOnError": true,
     "outDir": "./build/",
+    "rootDir": "./",
     "removeComments": false,
```

TypeScript 6 no longer loads all installed typings automatically. Adapters created before version 4.0.0 must list them in `types`, see [Explicit `types` in tsconfig.json](20261213_tsconfig_types_and_testing_6.md).

## .github/dependabot.yml

Dependabot would try to update to TypeScript 7 and fail with `Error while updating peer dependency`. Exclude new major versions in every `npm` entry:

```diff
     ignore:
       # @types/node must match the minimum supported Node.js version
       - dependency-name: "@types/node"
         update-types: ["version-update:semver-major"]
+      # typescript-eslint does not support a new major version of TypeScript at once, the update would fail
+      - dependency-name: "typescript"
+        update-types: ["version-update:semver-major"]
```
