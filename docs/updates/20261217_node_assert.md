# Use node:assert instead of chai in tests

Adapters created with the adapter creator now write their assertions with the assert module of Node.js (`node:assert/strict`). chai is no longer used. `node:assert` needs no dependency, has no major versions of its own and always matches the Node.js version. Mocha stays the test runner and still comes with `@iobroker/testing`.

## test/mocha.setup.js

Remove the lines that load chai and its plugins:

```diff
 // Don't silently swallow unhandled rejections
 process.on("unhandledRejection", (e) => {
 	throw e;
 });
-
-// enable the should interface with sinon
-// and load chai-as-promised and sinon-chai by default
-const sinonChai = require("sinon-chai");
-const chaiAsPromised = require("chai-as-promised");
-const { should, use } = require("chai");
-
-should();
-use(sinonChai);
-use(chaiAsPromised);
```

## Unit tests

Import `assert` instead of chai:

```diff
-import { expect } from "chai";
+import assert from "node:assert/strict";
```

In JavaScript:

```diff
-const { expect } = require("chai");
+const assert = require("node:assert/strict");
```

Then replace the assertions. In strict mode, `assert.equal` and `assert.deepEqual` compare strictly.

| chai                                         | node:assert/strict           |
| -------------------------------------------- | ---------------------------- |
| `expect(x).to.equal(y)`, `x.should.equal(y)` | `assert.equal(x, y)`         |
| `expect(x).to.deep.equal(y)`                 | `assert.deepEqual(x, y)`     |
| `expect(x).to.be.true`                       | `assert.equal(x, true)`      |
| `expect(x).to.be.ok`                         | `assert.ok(x)`               |
| `expect(x).to.have.lengthOf(n)`              | `assert.equal(x.length, n)`  |
| `expect(s).to.contain(sub)`                  | `assert.ok(s.includes(sub))` |
| `expect(fn).to.throw()`                      | `assert.throws(fn)`          |
| `await p.should.be.rejected`                 | `await assert.rejects(p)`    |
| `await p.should.become(x)`                   | `assert.equal(await p, x)`   |

## package.json

If they are still listed, remove `chai`, `chai-as-promised`, `sinon-chai`, `should` and their `@types/*` packages from `devDependencies` and run `npm install`.

## tsconfig.json

If `compilerOptions.types` lists chai typings such as `chai` or `chai/register-should`, remove them.

## AGENTS.md

```diff
-- Unit tests are `*.test.ts` files next to the code (Mocha, Chai and Sinon from `@iobroker/testing`). Add tests for new logic.
+- Unit tests are `*.test.ts` files next to the code (Mocha from `@iobroker/testing`, assertions with `node:assert/strict`). Add tests for new logic. Do not use chai.
```
