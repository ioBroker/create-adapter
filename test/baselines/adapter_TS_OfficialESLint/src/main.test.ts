/**
 * This is a dummy TypeScript test file using mocha and the assert module of Node.js
 *
 * It's automatically excluded from npm and its build output is excluded from both git and npm.
 * It is advised to test all your modules with accompanying *.test.ts-files
 */

import assert from 'node:assert/strict';
// import { functionToTest } from "./moduleToTest";

describe('module to test => function to test', () => {
	// initializing logic
	const expected = 5;

	it(`should return ${expected}`, () => {
		const result = 5;
		// assign result a value from functionToTest
		assert.equal(result, expected);
		// compare objects and arrays with assert.deepEqual(),
		// check promises with `await assert.rejects()` or `await assert.doesNotReject()`
	});
	// ... more tests => it
});
// ... more test suites => describe
