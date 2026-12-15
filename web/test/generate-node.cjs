// Creates the files for every answer set with create-adapter in Node.js (the reference for the browser build).
// Run with: node --require tsx/cjs web/test/generate-node.cjs <answers.json> <output.json>
process.env.TESTING = "true";
const fs = require("node:fs");
const path = require("node:path");
const { createAdapter } = require(path.resolve(__dirname, "../../src/index.ts"));

(async () => {
	const sets = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
	const results = [];
	for (const set of sets) {
		try {
			const files = await createAdapter(set.answers, set.disableValidation);
			results.push({
				test: set.test,
				files: files.map(f => ({
					name: f.name,
					content: typeof f.content === "string" ? f.content : { base64: Buffer.from(f.content).toString("base64") },
				})),
			});
		} catch (e) {
			results.push({ test: set.test, error: e.message });
		}
	}
	fs.writeFileSync(process.argv[3], JSON.stringify(results));
	console.log(`${results.length} answer sets, ${results.filter(r => r.error).length} rejected`);
})();
