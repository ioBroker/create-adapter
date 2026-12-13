import { expect } from "chai";
import { formatGuiSource, getReactAdmin } from "./guiProjects";

describe("guiProjects/getReactAdmin()", () => {
	it("detects the React settings page and tab of adapters", () => {
		expect(
			getReactAdmin({
				features: ["adapter"],
				adminUi: "react",
				adminFeatures: ["tab"],
				tabReact: "yes",
				language: "TypeScript",
			}),
		).to.deep.equal({ settings: true, tab: true, any: true, typeScript: true });
		expect(
			getReactAdmin({
				features: ["adapter"],
				adminUi: "html",
				adminFeatures: ["tab"],
				tabReact: "yes",
				language: "JavaScript",
			}),
		).to.deep.equal({ settings: false, tab: true, any: true, typeScript: false });
	});

	it("ignores the tab answer if the adapter has no tab", () => {
		getReactAdmin({
			features: ["adapter"],
			adminUi: "json",
			adminFeatures: [],
			tabReact: "yes",
			language: "JavaScript",
		}).any.should.be.false;
	});

	it("generates no admin UI for widget-only projects", () => {
		getReactAdmin({ features: ["vis"], adminUi: "react", language: "TypeScript" }).any.should.be.false;
	});

	it("uses TypeScript for the sources of TypeScript adapters without build", () => {
		getReactAdmin({ features: ["adapter"], adminUi: "react", language: "TypeScript (without build)" }).typeScript
			.should.be.true;
	});
});

describe("guiProjects/formatGuiSource()", () => {
	it("uses the indentation and quotes chosen by the user", async () => {
		const source = `const a = {b: "c"};\nif (a) {\nconsole.log(a);\n}\n`;
		(await formatGuiSource(source, { indentation: "Tab", quotes: "single" }, "ts")).should.equal(
			`const a = { b: 'c' };\nif (a) {\n\tconsole.log(a);\n}\n`,
		);
		(await formatGuiSource(source, { indentation: "Space (4)", quotes: "double" }, "ts")).should.equal(
			`const a = { b: "c" };\nif (a) {\n    console.log(a);\n}\n`,
		);
	});

	it("puts every JSX attribute on its own line, as @iobroker/eslint-config expects it", async () => {
		const source = `const x = <div a="1" b="2" />;\n`;
		(await formatGuiSource(source, { indentation: "Tab", quotes: "double" }, "tsx")).should.equal(
			`const x = (\n\t<div\n\t\ta="1"\n\t\tb="2"\n\t/>\n);\n`,
		);
		(await formatGuiSource(source, { indentation: "Tab", quotes: "double" }, "jsx")).should.equal(
			`const x = (\n\t<div\n\t\ta="1"\n\t\tb="2"\n\t/>\n);\n`,
		);
	});
});
