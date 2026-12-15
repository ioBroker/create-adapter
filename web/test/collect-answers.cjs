// Collects the answer sets of create-adapter's baseline tests (test/create-adapter.test.ts) into a JSON file.
// Run with: node --require tsx/cjs web/test/collect-answers.cjs <output.json>
const fs = require("node:fs");
const path = require("node:path");

const rootDir = path.resolve(__dirname, "../..");
const recorded = [];
let currentTest = "";

// Replace createAdapter() of the tests: record the answers and stop the test before it writes files
const indexPath = require.resolve(path.join(rootDir, "src/index.ts"));
require.cache[indexPath] = {
	id: indexPath,
	filename: indexPath,
	loaded: true,
	exports: {
		createAdapter: async (answers, disableValidation = []) => {
			recorded.push({ test: currentTest, answers: structuredClone(answers), disableValidation });
			throw new Error("__recorded__");
		},
	},
};

const tests = [];
const titles = [];
global.describe = (title, fn) => {
	titles.push(title);
	fn.call({ timeout() {} });
	titles.pop();
};
global.it = (title, fn) => tests.push({ title: [...titles, title].join(" > "), fn });
global.before = () => {};
global.after = () => {};

require(path.join(rootDir, "test/mocha.setup.js"));
require(path.join(rootDir, "test/create-adapter.test.ts"));

(async () => {
	for (const test of tests) {
		currentTest = test.title;
		try {
			await test.fn.call({ timeout() {} });
		} catch {
			// expected: the replaced createAdapter() stops every test
		}
	}
	fs.writeFileSync(process.argv[2], JSON.stringify(recorded, null, "\t"));
	console.log(`${tests.length} tests, ${recorded.length} answer sets`);
})();
