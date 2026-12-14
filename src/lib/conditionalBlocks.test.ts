import { expect } from "chai";
import { renderConditionalBlocks } from "./conditionalBlocks";

describe("renderConditionalBlocks()", () => {
	it("keeps or removes inline blocks", () => {
		const text = "a<!-- if yes --> b<!-- endif --><!-- if no --> c<!-- endif --><!-- if !no --> d<!-- endif -->";
		expect(renderConditionalBlocks(text, { yes: true, no: false })).to.equal("a b d");
	});

	it("removes markers on their own line together with the line break", () => {
		const text = "first\n<!-- if yes -->\nkept\n<!-- endif -->\n<!-- if no -->\nremoved\n<!-- endif -->\nlast\n";
		expect(renderConditionalBlocks(text, { yes: true, no: false })).to.equal("first\nkept\nlast\n");
	});

	it("supports nested blocks", () => {
		const text = "<!-- if outer -->\nouter\n<!-- if inner -->\ninner\n<!-- endif -->\nend\n<!-- endif -->\n";
		expect(renderConditionalBlocks(text, { outer: true, inner: false })).to.equal("outer\nend\n");
		expect(renderConditionalBlocks(text, { outer: true, inner: true })).to.equal("outer\ninner\nend\n");
		expect(renderConditionalBlocks(text, { outer: false, inner: true })).to.equal("");
	});

	it("throws for unknown conditions and unbalanced blocks", () => {
		expect(() => renderConditionalBlocks("<!-- if unknown -->x<!-- endif -->", {})).to.throw(/unknown/);
		expect(() => renderConditionalBlocks("<!-- if yes -->x", { yes: true })).to.throw(/Unbalanced/);
	});
});
