# VIS widgets depend on vis-2 instead of vis

Adapters whose widget is the main adapter functionality now depend on `vis-2` instead of the old `vis` adapter.
`vis-2` also displays widgets in the classic `vis` format, like the ones older versions of the creator generated.

The old `vis` adapter (1.6.0 and newer) requires Node.js 22 or newer. With `"vis"` as a dependency, the integration tests
of `@iobroker/testing` fail on Node.js 20, because the dependency cannot be installed in the test installation:

```
Error: Adding the adapter instance failed!
stderr: host.xyz Unknown packet name <adapter>. Please install packages from outside the repository using "iobroker url <url-or-package>"!
```

## What to change

Only adapters with `"vis"` in `common.dependencies` or `common.restartAdapters` of their `io-package.json` are affected.
Replace `vis` with `vis-2` there:

```diff
 	"common": {
 		// ...
-		"restartAdapters": ["vis"],
+		"restartAdapters": ["vis-2"],
 		// ...
 		"dependencies": [
 			{ "js-controller": ">=6.0.11" },
-			"vis"
+			"vis-2"
 		],
```

If your users still use the old `vis` adapter and your widgets should be uploaded there as well after an update,
you can list both adapters in `restartAdapters`: `["vis", "vis-2"]`.

## After the changes

Run `npm run test:integration` to verify that the adapter instance can be added in the test installation.
