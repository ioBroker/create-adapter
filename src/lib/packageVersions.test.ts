import { expect } from "chai";
import proxyquireModule from "proxyquire";
import type { SinonFakeTimers } from "sinon";
import { stub, useFakeTimers } from "sinon";
import { getPackageName, getVersionSpecifier } from "./packageVersions";

const axiosMock = stub();
const proxyquire = proxyquireModule.noPreserveCache();

const { fetchPackageVersion, fetchPackageReferences } = proxyquire<typeof import("./packageVersions")>(
	"./packageVersions",
	{
		axios: { request: axiosMock },
	},
);

function returnVersions(versions: string[]) {
	const ret: any = {
		status: 200,
		data: { versions: {} },
	};
	for (const version of versions) {
		ret.data.versions[version] = null;
	}
	axiosMock.resolves(ret);
}
function returnVersion(version: string) {
	axiosMock.resolves({
		status: 200,
		data: { version },
	});
}
function returnStatus(status: number) {
	axiosMock.resolves({ status });
}
function getRandomPackageName() {
	let ret = "";
	const digits = "abcdefghijklmnopqrstuvwxyz-_0123456789";
	while (ret.length < 8) {
		const index = Math.floor(Math.random() * digits.length);
		ret += digits[index];
	}
	return ret;
}

function getRandomPackageVersion() {
	return [0, 0, 0]
		.map(() => Math.round(Math.random() * 10))
		.map(v => v.toString())
		.join(".");
}

function getRandomPackageNameAndVersion(version: string = getRandomPackageVersion()) {
	return `${getRandomPackageName()}@${version}`;
}

const changedProcessEnv = new Map<string, any>();
function setProcessEnv(env: string, value: any) {
	if (!changedProcessEnv.has(env)) {
		changedProcessEnv.set(env, process.env[env]);
	}
	process.env[env] = value;
}
function resetProcessEnv() {
	for (const [env, value] of changedProcessEnv.entries()) {
		process.env[env] = value;
	}
}

describe("packageVersions/getVersionSpecifier()", () => {
	it("returns the version from a package@version specifier", () => {
		const tests = [
			{ nameAndVersion: "", expected: undefined },
			{ nameAndVersion: "foobar", expected: undefined },
			{ nameAndVersion: "foobar@1.2.3", expected: "1.2.3" },
			{ nameAndVersion: "@scope/foobar@4.5.6", expected: "4.5.6" },
		];
		for (const { nameAndVersion, expected } of tests) {
			expect(getVersionSpecifier(nameAndVersion)).to.equal(expected);
		}
	});
});

describe("packageVersions/getPackageName()", () => {
	it("returns the name from a package@version specifier", () => {
		const tests = [
			{ nameAndVersion: "", expected: "" },
			{ nameAndVersion: "foobar", expected: "foobar" },
			{ nameAndVersion: "foobar@1.2.3", expected: "foobar" },
			{
				nameAndVersion: "@scope/foobar@4.5.6",
				expected: "@scope/foobar",
			},
		];
		for (const { nameAndVersion, expected } of tests) {
			getPackageName(nameAndVersion).should.equal(expected);
		}
	});
});

describe("packageVersions/fetchPackageVersion(latest)", () => {
	beforeEach(() => {
		axiosMock.reset();
		resetProcessEnv();
	});

	it("for status codes other than 200, an error is thrown", async () => {
		returnStatus(403);
		await fetchPackageVersion(getRandomPackageName()).should.be.rejectedWith("403");
	});

	it("for status codes other than 200, the fallback version is returned if it is passed", async () => {
		returnStatus(403);
		const version = "1.2.3-beta";
		await fetchPackageVersion(getRandomPackageName(), version).should.become(version);
	});

	it("if the status code is 200, the latest version is extracted from the response data", async () => {
		const latest = "3.2.1";
		returnVersion(latest);
		await fetchPackageVersion(getRandomPackageName()).should.become(latest);
	});

	it("subsequent requests should return a cached version instead of issuing another request", async () => {
		const packageName = getRandomPackageName();

		const latest = "3.2.1";
		returnVersion(latest);
		await fetchPackageVersion(packageName).should.become(latest);

		// Even if the request would fail, this should work
		returnStatus(403);
		await fetchPackageVersion(packageName).should.become(latest);

		// Changes in the version should not be detected
		returnVersion("1.2.3");
		await fetchPackageVersion(packageName).should.become(latest);
	});

	it("the request object should contain an URL with the package name", async () => {
		returnVersion("1.2.3");
		await fetchPackageVersion("bar-baz");

		axiosMock.should.have.been.called;
		expect(axiosMock.getCall(0).args[0]).to.be.an("object");
		expect(axiosMock.getCall(0).args[0].url).to.match(/\/latest$/);
		expect(axiosMock.getCall(0).args[0].url).to.include(encodeURIComponent("bar-baz"));
	});

	it("the request object should contain a default timeout of 5000ms", async () => {
		returnVersion("1.2.3");
		setProcessEnv("REQUEST_TIMEOUT", undefined);
		await fetchPackageVersion(getRandomPackageName());

		axiosMock.should.have.been.called;
		const callArg = axiosMock.getCall(0).args[0];
		expect(callArg).to.be.an("object");
		expect(callArg.timeout).to.equal(5000);
	});

	it("if the REQUEST_TIMEOUT env variable is set, that should be the request timeout", async () => {
		returnVersion("1.2.3");
		setProcessEnv("REQUEST_TIMEOUT", 7865);
		await fetchPackageVersion(getRandomPackageName());

		axiosMock.should.have.been.called;
		const callArg = axiosMock.getCall(0).args[0];
		expect(callArg).to.be.an("object");
		expect(callArg.timeout).to.equal(7865);
	});

	it("if the HTTPS_PROXY env variable is set, the proxy param should be set appropriately", async () => {
		returnVersion("1.2.3");
		setProcessEnv("HTTPS_PROXY", "https://foo.bar:8961");
		await fetchPackageVersion(getRandomPackageName());

		const callArg = axiosMock.getCall(0).args[0];
		expect(callArg.proxy).to.deep.equal({
			host: "foo.bar",
			port: 8961,
		});
	});

	it("the proxy port should default to 443", async () => {
		returnVersion("1.2.3");
		setProcessEnv("HTTPS_PROXY", "https://foo.bar");
		await fetchPackageVersion(getRandomPackageName());

		const callArg = axiosMock.getCall(0).args[0];
		expect(callArg.proxy.port).to.equal(443);
	});

	it("if the proxy has no valid hostname, it should not be used", async () => {
		returnVersion("1.2.3");
		setProcessEnv("HTTPS_PROXY", "/bar:80");
		await fetchPackageVersion(getRandomPackageName());

		const callArg = axiosMock.getCall(0).args[0];
		expect(callArg.proxy).to.be.undefined;
	});
});

describe("packageVersions/fetchPackageVersion(specific)", () => {
	const testVersions = ["0.1.5", "1.2.3", "1.3.5", "1.2.4", "1.1.1", "2.3.4"];

	beforeEach(() => {
		axiosMock.reset();
		resetProcessEnv();
	});

	it("for status codes other than 200, an error is thrown", async () => {
		returnStatus(403);
		await fetchPackageVersion(getRandomPackageNameAndVersion()).should.be.rejectedWith("403");
	});

	it("for status codes other than 200, the fallback version is returned if it is passed", async () => {
		returnStatus(403);
		const version = "1.2.3-beta";
		await fetchPackageVersion(getRandomPackageNameAndVersion(), version).should.become(version);
	});

	it("if the status code is 200, the highest matching version is extracted from the response data", async () => {
		returnVersions(testVersions);
		await fetchPackageVersion(`${getRandomPackageName()}@1`).should.become("1.3.5");
		await fetchPackageVersion(`${getRandomPackageName()}@~1.2`).should.become("1.2.4");
		await fetchPackageVersion(`${getRandomPackageName()}@2`).should.become("2.3.4");
	});

	it("subsequent requests should return a cached version instead of issuing another request", async () => {
		const packageName = getRandomPackageNameAndVersion("2");
		const expected = "2.3.4";

		returnVersions(testVersions);
		await fetchPackageVersion(packageName).should.become(expected);

		// Even if the request would fail, this should work
		returnStatus(403);
		await fetchPackageVersion(packageName).should.become(expected);

		// Changes in the version should not be detected
		returnVersions([...testVersions, "2.9.99"]);
		await fetchPackageVersion(packageName).should.become(expected);
	});

	it("the request object should contain an URL with the package name", async () => {
		returnVersions(testVersions);
		await fetchPackageVersion("bar-baz@1");

		axiosMock.should.have.been.called;
		expect(axiosMock.getCall(0).args[0]).to.be.an("object");
		expect(axiosMock.getCall(0).args[0].url).to.not.match(/\/latest$/);
		expect(axiosMock.getCall(0).args[0].url).to.include(encodeURIComponent("bar-baz"));
	});
});

describe("packageVersions/fetchPackageReferences()", () => {
	type Registry = Record<string, { latest: string; versions: Record<string, Record<string, string>> }>;

	/**
	 * Simulates the npm registry. The names get a random suffix, because the results are cached
	 *
	 * @param registry The latest version and the peerDependencies of all versions by package name
	 */
	function returnRegistry(registry: Registry): (name: string) => string {
		const suffix = `-${getRandomPackageName()}`;
		const withSuffix = (peers: Record<string, string>): Record<string, string> =>
			Object.fromEntries(Object.entries(peers).map(([name, range]) => [name + suffix, range]));
		axiosMock.callsFake(({ url }: { url: string }) => {
			const [, encodedName, tag] = /registry\.npmjs\.org\/([^/]+)(\/latest)?$/.exec(url)!;
			const { latest, versions } = registry[decodeURIComponent(encodedName).replace(suffix, "")];
			return Promise.resolve({
				status: 200,
				data: tag
					? { version: latest, peerDependencies: withSuffix(versions[latest]) }
					: {
							versions: Object.fromEntries(
								Object.entries(versions).map(([version, peers]) => [
									version,
									{ version, peerDependencies: withSuffix(peers) },
								]),
							),
						},
			});
		});
		return name => name + suffix;
	}

	beforeEach(() => {
		axiosMock.reset();
		resetProcessEnv();
	});

	it("uses the latest versions if they fit together, with one request per package", async () => {
		const n = returnRegistry({
			react: { latest: "19.3.1", versions: { "19.3.1": {}, "20.0.0-rc.1": {} } },
			mui: { latest: "9.6.0", versions: { "9.6.0": { react: "^18.0.0 || ^19.0.0" } } },
		});
		await fetchPackageReferences([n("react"), n("mui")]).should.become({
			[n("mui")]: "^9.6.0",
			[n("react")]: "^19.3.1",
		});
		expect(axiosMock.callCount).to.equal(2);
	});

	it("uses the newest version that the other packages support", async () => {
		const n = returnRegistry({
			vite: { latest: "9.0.0", versions: { "7.1.0": {}, "8.3.0": {}, "8.4.6": {}, "9.0.0": {} } },
			"@vitejs/plugin-react": { latest: "6.4.0", versions: { "6.4.0": { vite: "^8.0.0" } } },
		});
		await fetchPackageReferences([n("vite"), n("@vitejs/plugin-react")]).should.become({
			[n("@vitejs/plugin-react")]: "^6.4.0",
			[n("vite")]: "^8.4.6",
		});
	});

	it("considers packages that are not in the list, but must support the version", async () => {
		const n = returnRegistry({
			eslint: { latest: "10.17.0", versions: { "9.39.5": {}, "10.17.0": {} } },
			parser: { latest: "8.79.0", versions: { "8.79.0": { eslint: "^9.0.0" } } },
		});
		await fetchPackageReferences([n("eslint")], [n("parser")]).should.become({ [n("eslint")]: "^9.39.5" });
	});

	it("considers the peerDependencies of the selected version instead of the latest one", async () => {
		// The latest mui needs react 20, but components supports neither of them yet
		const n = returnRegistry({
			components: { latest: "10.8.7", versions: { "10.8.7": { mui: "^9.0.0", react: "^19.0.0" } } },
			mui: { latest: "10.0.0", versions: { "9.6.0": { react: "^19.0.0" }, "10.0.0": { react: "^20.0.0" } } },
			react: { latest: "20.0.0", versions: { "19.3.1": {}, "20.0.0": {} } },
		});
		await fetchPackageReferences([n("react"), n("mui"), n("components")]).should.become({
			[n("components")]: "^10.8.7",
			[n("mui")]: "^9.6.0",
			[n("react")]: "^19.3.1",
		});
	});

	it("limits the version with a version specifier", async () => {
		const n = returnRegistry({
			types: { latest: "26.1.0", versions: { "22.20.7": {}, "22.20.8": {}, "24.0.0": {}, "26.1.0": {} } },
		});
		await fetchPackageReferences([`${n("types")}@22`]).should.become({ [n("types")]: "^22.20.8" });
	});

	it("allows only patches of TypeScript and ignores pre-releases", async () => {
		axiosMock.callsFake(({ url }: { url: string }) =>
			Promise.resolve({
				status: 200,
				data: url.includes("parser")
					? { version: "8.79.0", peerDependencies: { typescript: ">=4.8.4 <6.1.0" } }
					: url.endsWith("/latest")
						? { version: "7.1.2" }
						: { versions: { "5.9.3": {}, "6.0.3": {}, "6.1.0-beta": {}, "7.1.2": {} } },
			}),
		);
		await fetchPackageReferences(["typescript"], [`parser-${getRandomPackageName()}`]).should.become({
			typescript: "~6.0.3",
		});
	});

	it("throws an error with the reason if no version fits", async () => {
		const n = returnRegistry({
			react: { latest: "19.3.1", versions: { "18.3.1": {}, "19.3.1": {} } },
			a: { latest: "1.0.0", versions: { "1.0.0": { react: "^18.0.0" } } },
			b: { latest: "1.0.0", versions: { "1.0.0": { react: "^19.0.0" } } },
		});
		await fetchPackageReferences([n("react"), n("a"), n("b")]).should.be.rejectedWith(
			`${n("react")} (^18.0.0 and ^19.0.0)`,
		);
	});
});

describe("packageVersions/retries", () => {
	let clock: SinonFakeTimers;

	function axiosError(status?: number): Error {
		return Object.assign(
			new Error(status ? `Request failed with status code ${status}` : "timeout of 5000ms exceeded"),
			{
				isAxiosError: true,
				response: status ? { status } : undefined,
			},
		);
	}

	beforeEach(() => {
		axiosMock.reset();
		resetProcessEnv();
		clock = useFakeTimers({ toFake: ["setTimeout"] });
	});

	afterEach(() => {
		clock.restore();
	});

	it("retries a request that got no response (e.g. a timeout) and returns the version", async () => {
		axiosMock.onCall(0).rejects(axiosError());
		axiosMock.onCall(1).resolves({ status: 200, data: { version: "1.2.3" } });

		const promise = fetchPackageVersion(getRandomPackageName());
		await clock.tickAsync(5000);
		await promise.should.become("1.2.3");
		axiosMock.should.have.been.calledTwice;
	});

	it("retries a request that was rate limited (429) or failed on the server (5xx)", async () => {
		axiosMock.onCall(0).rejects(axiosError(429));
		axiosMock.onCall(1).rejects(axiosError(503));
		axiosMock.onCall(2).resolves({ status: 200, data: { versions: { "1.0.0": null, "1.4.2": null } } });

		const promise = fetchPackageVersion(`${getRandomPackageName()}@1`);
		await clock.tickAsync(5000);
		await promise.should.become("1.4.2");
		axiosMock.should.have.been.calledThrice;
	});

	it("does not retry a request that the registry answered with a client error like 404", async () => {
		axiosMock.rejects(axiosError(404));

		// no retry, so no waiting either: the error comes without advancing the clock
		await fetchPackageVersion(getRandomPackageName()).should.be.rejectedWith("404");
		axiosMock.should.have.been.calledOnce;
	});

	it("gives up after three attempts and throws the last error", async () => {
		axiosMock.rejects(axiosError(503));

		const promise = fetchPackageVersion(getRandomPackageName());
		// avoid an unhandled rejection while the clock is advanced
		promise.catch(() => {});
		await clock.tickAsync(5000);
		await promise.should.be.rejectedWith("503");
		axiosMock.should.have.been.calledThrice;
	});
});
