import { expect } from "chai";
import { getVisWidgetNames, hasVisWidgets } from "./visWidgets";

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
