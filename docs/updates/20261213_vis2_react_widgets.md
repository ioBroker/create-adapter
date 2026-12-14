# VIS widgets are generated as vis-2 widget set (React + TypeScript)

The creator no longer generates widgets in the format of the old `vis` adapter (`widgets/<adapter>.html` with EJS templates
and jQuery). Instead, it generates a widget set for vis-2, like
[ioBroker.vis-2-widgets-react-template](https://github.com/ioBroker/ioBroker.vis-2-widgets-react-template):

- `src-widgets/` is a separate project with React components written in TypeScript. It is bundled with Vite and module federation
  into `customWidgets.js`, which vis-2 loads at runtime.
- `tasks.ts` builds `src-widgets/` and copies the result to `widgets/<adapter>/`. It is executed with `npm run build:widgets`,
  which is also part of `npm run build`.
- `common.visWidgets` in `io-package.json` tells vis-2 where to find the widget set.

You don't need to migrate an existing adapter. vis-2 still displays widgets in the old format. However, the old format
cannot use React, MUI or TypeScript, and new widgets should be written for vis-2. The following steps describe how to
convert an adapter to the new format.

## What to change

### 1. Add the widget project

Create a new adapter with the creator (with the same adapter name and the VIS feature) and copy these files and folders
to your adapter:

- `src-widgets/` (without `node_modules/` and `build/`)
- `tasks.ts`

Then rewrite your widgets as React components in `src-widgets/src`. Every widget must be listed in `exposes` in
`src-widgets/vite.config.ts`. The texts of the widgets are translated in `src-widgets/src/i18n/*.json`. vis-2 prefixes
the keys with `<adapter>_`, so you don't need to add it yourself.

### 2. `io-package.json`

Add `visWidgets` and let vis-2 upload the widgets on updates. The names in this example are for an adapter called
`my-adapter`. The key and `name` must match the `name` in `src-widgets/vite.config.ts`, and `components` lists the
exposed widgets:

```diff
 	"common": {
 		// ...
+		"visWidgets": {
+			"MyAdapterWidgets": {
+				"i18n": "component",
+				"name": "MyAdapterWidgets",
+				"url": "my-adapter/customWidgets.js",
+				"bundlerType": "module",
+				"components": ["MyAdapterWidget"]
+			}
+		},
-		"restartAdapters": ["vis"],
+		"restartAdapters": ["vis-2"],
```

### 3. `package.json`

The widgets are built now, so `widgets/` contains only generated files:

```diff
-	"main": "widgets/my-adapter.html",
+	"main": "widgets/my-adapter/customWidgets.js",
 	"files": [
-		"widgets/**/*.{html,css,png,svg,jpg,js}",
-		"widgets/**/!(tsconfig|tsconfig.*|.eslintrc).json",
+		"widgets/",
 	],
 	"scripts": {
-		"build": "build-adapter ts",
+		"build": "build-adapter ts && npm run build:widgets",
+		"build:widgets": "tsx tasks.ts --widgets",
+		"lint:widgets": "npm --prefix src-widgets run lint",
 	},
 	"devDependencies": {
+		"@iobroker/build-tools": "^3.0.3",
+		"tsx": "^4.23.16",
 	}
```

Only change `main` if the widget set is the only part of your adapter (`"onlyWWW": true`).
Use `"build": "npm run build:widgets"` if your adapter has no build step yet.

### 4. Ignore the generated files

Add the generated files to `.gitignore`, and delete the old widget files from `widgets/`:

```gitignore
# vis-2 widgets, built from src-widgets with "npm run build:widgets"
widgets/
src-widgets/node_modules/
src-widgets/build/
src-widgets/.__mf__temp/
src-widgets/.mf/
```

`src-widgets/` has its own `tsconfig.json` and `eslint.config.mjs`. Exclude it from the root configuration:

- `tsconfig.json`: add `"src-widgets/**"` to `exclude` and `"tasks.ts"` to `include`.
- `tsconfig.check.json` (JavaScript with type checking): add `"src-widgets/"` to `exclude`.
- `eslint.config.mjs`: replace the ignore pattern `'widgets/**/*.js'` (or the config block for `widgets/**/*.js`) with
  `'src-widgets/'` and `'widgets/'`.

### 5. GitHub Actions

The widgets must be built before the tests and before publishing. Add `build: true` to the steps
`ioBroker/testing-action-adapter` and `ioBroker/testing-action-deploy` in `.github/workflows/test-and-release.yml`,
if the steps don't have it yet.

## After the changes

Run `npm run build` and check that `widgets/<adapter>/customWidgets.js` was created. Then run `npm run test:package`,
install the adapter in a test system with vis-2 and check that the widget set appears in the palette of the editor.
