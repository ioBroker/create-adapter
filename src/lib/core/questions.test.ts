import { expect } from "chai";
import { questions, testCondition } from "./questions";

describe("questions/questions", () => {
	it("should be an array of question objects", () => {
		questions.should.be.an("array");
		questions.forEach(q => {
			q.should.have.property("type");
			expect(typeof q.type).to.equal("string");
		});
	});
});

describe("questions/testCondition()", () => {
	it("should return true if a question has no condition", () => {
		testCondition(undefined, {}).should.be.true;
		testCondition(null as any, {}).should.be.true;
	});

	it(`for a "value" condition, it should return whether the answer equals the desired value`, () => {
		testCondition({ name: "prop", value: "foo" }, { prop: "foo" }).should.equal(true);

		testCondition({ name: "prop", value: "bar" }, { prop: "foo" }).should.equal(false);
	});

	it(`for a "value" condition with an array, it should return whether the answer is one of the values`, () => {
		testCondition({ name: "prop", value: ["foo", "bar"] }, { prop: "foo" }).should.equal(true);
		testCondition({ name: "prop", value: ["foo", "bar"] }, { prop: "bar" }).should.equal(true);

		testCondition({ name: "prop", value: ["foo", "bar"] }, { prop: "baz" }).should.equal(false);
		testCondition({ name: "prop", value: ["foo", "bar"] }, {}).should.equal(false);
	});

	it(`the dev-server port is asked when dev-server is installed globally or locally`, () => {
		const portQuestion = questions.find(q => q.name === "devServerPort")!;
		testCondition(portQuestion.condition, { devServer: "global" }).should.equal(true);
		testCondition(portQuestion.condition, { devServer: "local" }).should.equal(true);
		testCondition(portQuestion.condition, { devServer: "no" }).should.equal(false);
	});

	it(`for a "contains" condition, it should return whether the answer array contains the desired value`, () => {
		testCondition({ name: "prop", contains: "foo" }, { prop: ["bar", "foo"] }).should.equal(true);

		testCondition({ name: "prop", contains: "baz" }, { prop: ["bar", "foo"] }).should.equal(false);
	});

	it(`for a "doesNotContain" condition, it should return whether the answer array contains the desired value`, () => {
		testCondition({ name: "prop", doesNotContain: "foo" }, { prop: ["bar", "foo"] }).should.equal(false);

		testCondition({ name: "prop", doesNotContain: "baz" }, { prop: ["bar", "foo"] }).should.equal(true);
	});

	it("should return false for invalid conditions", () => {
		testCondition({ name: "prop" } as any, {
			prop: ["bar", "foo"],
		}).should.equal(false);
	});

	it("should combine a condition array using AND", () => {
		testCondition(
			[
				{ name: "prop1", doesNotContain: "baz" },
				{ name: "prop2", value: true },
			],
			{
				prop1: ["bar", "foo"],
				prop2: true,
			},
		).should.equal(true);

		testCondition(
			[
				{ name: "prop1", doesNotContain: "baz" },
				{ name: "prop2", value: false },
			],
			{
				prop1: ["bar", "foo"],
				prop2: true,
			},
		).should.equal(false);
	});
});

describe("questions/checkAnswers()", () => {
	it.skip("TODO: This is already tested by test:baselines");
});
describe("questions/formatAnswers()", () => {
	it.skip("TODO: This is already tested by test:baselines");
});
describe("questions/validateAnswers()", () => {
	it.skip("TODO: This is already tested by test:baselines");
});

describe("questions/nodeVersion", () => {
	const nodeVersionQuestion = questions.find(q => q.name === "nodeVersion")!;

	it("should only offer Node.js 22 and newer", () => {
		expect((nodeVersionQuestion as any).choices).to.deep.equal(["22", "24", "26"]);
		expect(nodeVersionQuestion.initial).to.equal("22");
	});

	for (const oldVersion of ["18", "20"]) {
		it(`should upgrade a replayed Node.js ${oldVersion} answer to 22`, () => {
			const answers: Record<string, any> = { nodeVersion: oldVersion };
			nodeVersionQuestion.replay!(answers);
			expect(answers.nodeVersion).to.equal("22");
		});
	}

	it("should keep a replayed Node.js 24 answer", () => {
		const answers: Record<string, any> = { nodeVersion: "24" };
		nodeVersionQuestion.replay!(answers);
		expect(answers.nodeVersion).to.equal("24");
	});
});
