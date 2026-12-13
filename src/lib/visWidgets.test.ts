import { expect } from "chai";
import { formatVisWidgetSource, getVisWidgetNames, hasVisWidgets } from "./visWidgets";

describe("visWidgets/hasVisWidgets()", () => {
	it("returns true only if the feature vis is selected", () => {
		hasVisWidgets({ features: ["adapter", "vis"] }).should.be.true;
		hasVisWidgets({ features: ["vis"] }).should.be.true;
		hasVisWidgets({ features: ["adapter"] }).should.be.false;
	});
});

describe("visWidgets/getVisWidgetNames()", () => {
	it("derives the names of the widget set from the adapter name", () => {
		expect(getVisWidgetNames({ adapterName: "my-cool_adapter" })).to.deep.equal({
			component: "MyCoolAdapterWidget",
			federation: "MyCoolAdapterWidgets",
			id: "tplMyCoolAdapterWidget",
		});
	});
});

describe("visWidgets/formatVisWidgetSource()", () => {
	it("uses the indentation and quotes chosen by the user", async () => {
		const source = `const a = {b: "c"};\nif (a) {\nconsole.log(a);\n}\n`;
		(await formatVisWidgetSource(source, { indentation: "Tab", quotes: "single" }, "ts")).should.equal(
			`const a = { b: 'c' };\nif (a) {\n\tconsole.log(a);\n}\n`,
		);
		(await formatVisWidgetSource(source, { indentation: "Space (4)", quotes: "double" }, "ts")).should.equal(
			`const a = { b: "c" };\nif (a) {\n    console.log(a);\n}\n`,
		);
	});

	it("puts every JSX attribute on its own line, as @iobroker/eslint-config expects it", async () => {
		const source = `const x = <div a="1" b="2" />;\n`;
		(await formatVisWidgetSource(source, { indentation: "Tab", quotes: "double" }, "tsx")).should.equal(
			`const x = (\n\t<div\n\t\ta="1"\n\t\tb="2"\n\t/>\n);\n`,
		);
	});
});
