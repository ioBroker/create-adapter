// Disable API requests while testing
process.env.TESTING = "true";

import axios from "axios";
import * as fs from "fs-extra";
import { validate as validateJSON } from "jsonschema";
import * as path from "path";
import { createAdapter } from "../src/index";
import type { Answers } from "../src/lib/core/questions";
import type { File } from "../src/lib/createAdapter";
import { writeFiles } from "../src/lib/createAdapter";

const baselineDir = path.join(__dirname, "../test/baselines");
let ioPackageSchema: unknown;

async function generateBaselines(testName: string, answers: Answers, filterFilesPredicate?: (file: File) => boolean) {
	const files = await createAdapter(answers);

	const ioPackage = files.find(f => f.name.endsWith("io-package.json"));
	if (ioPackage) {
		// Download JSON schema for validation
		if (!ioPackageSchema) {
			ioPackageSchema = (
				await axios.request<any>({
					url: "https://raw.githubusercontent.com/ioBroker/ioBroker.js-controller/master/schemas/io-package.json",
				})
			).data;
		}
		// Validate io-package.json
		const result = validateJSON(JSON.parse(ioPackage.content as string), ioPackageSchema);
		if (result.errors.length) {
			throw new Error(`io-package.json had errors:\n${result.errors.map(e => e.message).join("\n")}`);
		}
	}

	const testDir = path.join(baselineDir, testName);
	await fs.emptyDir(testDir);
	await writeFiles(testDir, typeof filterFilesPredicate === "function" ? files.filter(filterFilesPredicate) : files);

	// Include the npm package content in the baselines (only for full adapter tests)
	if (!filterFilesPredicate && files.some(f => f.name === "package.json")) {
		const { execaSync } = await import("execa");
		const packageContent = JSON.parse(
			execaSync("npm", ["pack", "--dry-run", "--json"], {
				cwd: testDir,
				encoding: "utf8",
			}).stdout,
		);
		const packageFiles = packageContent[0].files
			.map((f: any) => f.path)
			.sort((a: string, b: string) => {
				// Put directories on top
				const isDirA = a.includes("/");
				const isDirB = b.includes("/");
				if (isDirA && !isDirB) {
					return -1;
				}
				if (isDirB && !isDirA) {
					return 1;
				}
				return a.localeCompare(b);
			});
		await fs.ensureDir(path.join(testDir, "__meta__"));
		await fs.writeFile(path.join(testDir, "__meta__/npm_package_files.txt"), packageFiles.join("\n"));
	}
}

// TODO: Mock network requests

async function expectSuccess(testName: string, answers: Answers, filterFilesPredicate?: (file: File) => boolean) {
	await generateBaselines(testName, answers, filterFilesPredicate);
}

async function expectFail(testName: string, answers: Partial<Answers>, message: string) {
	await generateBaselines(testName, answers as Answers).should.be.rejectedWith(message);
	const testDir = path.join(baselineDir, testName);
	await fs.pathExists(testDir).should.become(false);
}

const baseAnswers: Answers = {
	cli: true,
	target: "directory",
	adapterName: "test-adapter",
	title: "Is used to test the creator",
	startMode: "daemon",
	features: ["adapter"],
	connectionIndicator: "no",
	connectionType: "local",
	dataSource: "push",
	adminFeatures: [],
	type: "general",
	language: "TypeScript",
	adminUi: "html",
	tabReact: "no",
	releaseScript: "no",
	tools: ["ESLint"],
	eslintConfig: "custom",
	indentation: "Tab",
	quotes: "single",
	authorName: "Al Calzone",
	authorGithub: "AlCalzone",
	authorEmail: "al@calzo.ne",
	gitRemoteProtocol: "HTTPS",
	dependabot: "yes",
	gitCommit: "no",
	defaultBranch: "main",
	license: "MIT License",
	licenseInformation: { type: "free" },
};

describe("adapter creation =>", () => {
	describe("incomplete answer sets should fail =>", () => {
		it("only name", async () => {
			const answers = { adapterName: "foobar" };
			await expectFail("incompleteAnswersOnlyName", answers, "Missing answer");
		});

		it("no title", async () => {
			const { title, ...noTitle } = baseAnswers;
			await expectFail("incompleteAnswersNoTitle", noTitle, "Missing answer");
		});

		it("no type", async () => {
			const { type, ...noType } = baseAnswers;
			await expectFail("incompleteAnswersNoType", noType, "Missing answer");
		});

		it("empty title 1", async () => {
			const answers: Answers = {
				...baseAnswers,
				title: "",
			};
			await expectFail("incompleteAnswersEmptyTitle", answers, "Please enter a title");
		});

		it("empty title 2", async () => {
			const answers: Answers = {
				...baseAnswers,
				title: "   ",
			};
			await expectFail("incompleteAnswersEmptyTitle", answers, "Please enter a title");
		});

		it("invalid title 1", async () => {
			const answers: Answers = {
				...baseAnswers,
				title: "Adapter for ioBroker",
			};
			await expectFail("incompleteAnswersEmptyTitle", answers, "must not contain the words");
		});

		it("selecting Prettier without ESLint", async () => {
			const answers: Answers = {
				...baseAnswers,
				tools: ["Prettier"],
			};
			await expectFail("invalidAnswersPrettierWithoutESLint", answers, "ESLint must be selected");
		});
	});

	describe("generate baselines =>", function () {
		this.timeout(60000);

		before(async () => {
			// Clear the baselines dir, except for the README.md
			await fs.mkdirp(baselineDir);
			const files = await fs.readdir(baselineDir);
			await Promise.all(
				files.filter(file => file !== "README.md").map(file => fs.remove(path.join(baselineDir, file))),
			);
		});

		describe("full adapter dir =>", () => {
			it("Adapter (w/ custom and tab), TypeScript, ESLint, Tabs, Double quotes, MIT License", async () => {
				const answers: Answers = {
					...baseAnswers,
					adminFeatures: ["custom", "tab"],
					quotes: "double",
				};
				await expectSuccess("adapter_TS_ESLint_Tabs_DoubleQuotes_MIT", answers);
			});

			it("Adapter, TypeScript React", async () => {
				const answers: Answers = {
					...baseAnswers,
					adminUi: "react",
				};
				await expectSuccess("adapter_TS_React", answers);
			});

			it("Adapter, JavaScript React", async () => {
				const answers: Answers = {
					...baseAnswers,
					language: "JavaScript",
					adminUi: "react",
				};
				await expectSuccess("adapter_JS_React", answers);
			});

			it("Adapter, JavaScript, JSON UI, ESLint, Spaces, Single quotes, Apache License", async () => {
				const answers: Answers = {
					...baseAnswers,
					language: "JavaScript",
					adminUi: "json",
					tools: ["ESLint", "type checking"],
					indentation: "Space (4)",
					quotes: "single",
					license: "Apache License 2.0",
				};
				await expectSuccess("adapter_JS_JsonUI_ESLint_TypeChecking_Spaces_SingleQuotes_Apache-2.0", answers);
			});

			it("Adapter, JavaScript, JSON UI, ESLint, Spaces, Single quotes, Dev Container", async () => {
				const answers: Answers = {
					...baseAnswers,
					adapterName: "hello-devcontainer",
					language: "JavaScript",
					adminUi: "json",
					tools: ["ESLint", "type checking", "devcontainer"],
					indentation: "Space (4)",
					quotes: "single",
				};
				await expectSuccess("ioBroker.hello-devcontainer", answers);
			});

			it("Adapter, TypeScript, Official ESLint Config", async () => {
				const answers: Answers = {
					...baseAnswers,
					eslintConfig: "official",
				};
				await expectSuccess("adapter_TS_OfficialESLint", answers);
			});

			it("Adapter, JavaScript, Official ESLint Config", async () => {
				const answers: Answers = {
					...baseAnswers,
					language: "JavaScript",
					eslintConfig: "official",
					indentation: "Space (4)",
					quotes: "single",
				};
				await expectSuccess("adapter_JS_OfficialESLint", answers);
			});

			it("Adapter, TypeScript React, Official ESLint Config", async () => {
				const answers: Answers = {
					...baseAnswers,
					adminUi: "react",
					eslintConfig: "official",
				};
				await expectSuccess("adapter_TS_React_OfficialESLint", answers);
			});

			it("Adapter, TypeScript VIS, Official ESLint Config", async () => {
				const answers: Answers = {
					...baseAnswers,
					features: ["adapter", "vis"],
					eslintConfig: "official",
					indentation: "Tab",
					quotes: "double",
					widgetIsMainFunction: "main",
				};
				await expectSuccess("adapter_TS_VIS_OfficialESLint", answers);
			});

			it("Adapter, TypeScript VIS, Custom ESLint Config", async () => {
				const answers: Answers = {
					...baseAnswers,
					features: ["adapter", "vis"],
					eslintConfig: "custom",
					indentation: "Tab",
					quotes: "double",
					widgetIsMainFunction: "main",
				};
				await expectSuccess("adapter_TS_VIS_CustomESLint", answers);
			});

			it("Adapter, TypeScript without build", async () => {
				const answers: Answers = {
					...baseAnswers,
					language: "TypeScript (without build)",
				};
				await expectSuccess("adapter_TS_WithoutBuild", answers);
			});

			it("Widget", async () => {
				const answers: Answers = {
					cli: true,
					target: "directory",
					adapterName: "test-widget",
					title: "Is used to test the creator",
					features: ["vis"],
					type: "visualization-widgets",
					widgetIsMainFunction: "main", // Widget is main functionality, so include VIS dependency
					releaseScript: "no",
					indentation: "Tab",
					quotes: "double",
					authorName: "Al Calzone",
					authorGithub: "AlCalzone",
					authorEmail: "al@calzo.ne",
					gitRemoteProtocol: "HTTPS",
					dependabot: "yes",
					gitCommit: "no",
					defaultBranch: "main",
					license: "MIT License",
				};
				await expectSuccess("vis_Widget", answers);
			});
		});

		describe("Single-file component tests =>", () => {
			it("Valid description", async () => {
				const answers: Answers = {
					...baseAnswers,
					description: "This is a short description",
				};
				await expectSuccess("description_valid", answers, file => file.name === "io-package.json");
			});

			it("Empty description 1", async () => {
				const answers: Answers = {
					...baseAnswers,
					description: "",
				};
				await expectSuccess("description_empty_1", answers, file => file.name === "io-package.json");
			});

			it("Empty description 2", async () => {
				const answers: Answers = {
					...baseAnswers,
					description: "   ",
				};
				await expectSuccess("description_empty_2", answers, file => file.name === "io-package.json");
			});

			it(`Start mode "schedule"`, async () => {
				const answers: Answers = {
					...baseAnswers,
					startMode: "schedule",
					scheduleStartOnChange: "yes",
				};
				await expectSuccess("startMode_schedule", answers, file => file.name === "io-package.json");
			});

			it(`Adapter with type "storage"`, async () => {
				const answers: Answers = {
					...baseAnswers,
					features: ["adapter"],
					type: "storage",
				};
				await expectSuccess("type_storage", answers, file => file.name === "io-package.json");
			});

			it(`VIS with type "visualization-icons"`, async () => {
				const answers: Answers = {
					...baseAnswers,
					features: ["vis"],
					type: "visualization-icons",
					widgetIsMainFunction: "additional", // Icons are additional, so no VIS dependency
				};
				await expectSuccess("type_visualization-icons", answers, file => file.name === "io-package.json");
			});

			it(`VIS widget with main functionality`, async () => {
				const answers: Answers = {
					...baseAnswers,
					features: ["vis"],
					type: "visualization-widgets",
					widgetIsMainFunction: "main", // Widget is main functionality, includes VIS dependency
				};
				await expectSuccess("vis_widget_main_function", answers, file => file.name === "io-package.json");
			});

			it(`VIS widget with additional functionality`, async () => {
				const answers: Answers = {
					...baseAnswers,
					features: ["vis"],
					type: "visualization-widgets",
					widgetIsMainFunction: "additional", // Widget is additional, no VIS dependency
				};
				await expectSuccess("vis_widget_additional_function", answers, file => file.name === "io-package.json");
			});

			it(`Node.js 22 as minimum`, async () => {
				const answers: Answers = {
					...baseAnswers,
					nodeVersion: "22",
				};
				await expectSuccess(
					"minNodeVersion_22",
					answers,
					file => file.name === "package.json" || file.name === "tsconfig.json",
				);
			});

			it(`Node.js 24 as minimum`, async () => {
				const answers: Answers = {
					...baseAnswers,
					nodeVersion: "24",
				};
				await expectSuccess(
					"minNodeVersion_24",
					answers,
					file => file.name === "package.json" || file.name === "tsconfig.json",
				);
			});

			it(`TS(X) with single quotes`, async () => {
				const answers: Answers = {
					...baseAnswers,
					quotes: "single",
					adminUi: "react",
				};
				await expectSuccess("TS_SingleQuotes", answers, file => {
					return (
						(file.name.endsWith(".ts") && !file.name.endsWith(".d.ts")) ||
						file.name.endsWith(".tsx") ||
						file.name.startsWith(".eslint")
					);
				});
			});

			it(`TS(X) with double quotes`, async () => {
				const answers: Answers = {
					...baseAnswers,
					quotes: "double",
					adminUi: "react",
				};
				await expectSuccess("TS_DoubleQuotes", answers, file => {
					return (
						(file.name.endsWith(".ts") && !file.name.endsWith(".d.ts")) ||
						file.name.endsWith(".tsx") ||
						file.name.startsWith(".eslint")
					);
				});
			});

			it(`TS with Prettier`, async () => {
				const answers: Answers = {
					...baseAnswers,
					tools: ["ESLint", "Prettier"],
				};
				await expectSuccess("TS_Prettier", answers, file => {
					return (
						file.name.startsWith(".vscode/") ||
						file.name.startsWith(".eslint") ||
						file.name.startsWith(".prettier") ||
						file.name === "package.json"
					);
				});
			});

			it(`Connection indicator`, async () => {
				const answers: Answers = {
					...baseAnswers,
					connectionIndicator: "yes",
				};
				await expectSuccess(
					"connectionIndicator_yes",
					answers,
					file =>
						file.name.endsWith("main.ts") ||
						file.name.endsWith("main.js") ||
						file.name === "io-package.json",
				);
			});

			it(`Custom adapter settings`, async () => {
				const answers: Answers = {
					...baseAnswers,
					adapterSettings: [
						{
							key: "prop1",
							inputType: "number",
							label: "Property 1",
							defaultValue: 5,
						},
						{
							key: "prop2",
							inputType: "checkbox",
							label: "Property 2",
							defaultValue: true,
						},
					],
				};
				await expectSuccess(
					"customAdapterSettings",
					answers,
					file =>
						file.name.endsWith("main.ts") ||
						file.name.endsWith("main.js") ||
						file.name === "io-package.json" ||
						file.name.endsWith("index_m.html"),
				);
			});

			it(`Different keywords`, async () => {
				const answers: Answers = {
					...baseAnswers,
					keywords: "this, adapter,uses,   different , keywords" as any,
				};
				await expectSuccess("keywords", answers, file => file.name.endsWith("package.json"));
			});

			it(`Contributors`, async () => {
				const answers: Answers = {
					...baseAnswers,
					contributors: `Bill Gates, "Malformed JSON, ,,` as any,
				};
				await expectSuccess("contributors", answers, file => file.name === "package.json");
			});

			it(`Contributors with author duplication`, async () => {
				const answers: Answers = {
					...baseAnswers,
					contributors: `Al Calzone, Bill Gates` as any,
				};
				await expectSuccess(
					"contributors_with_author_duplication",
					answers,
					file => file.name === "package.json",
				);
			});

			it(`SSH protocol for git`, async () => {
				const answers: Answers = {
					...baseAnswers,
					gitRemoteProtocol: "SSH",
				};
				await expectSuccess("git_SSH", answers, file => file.name === "package.json");
			});

			it(`Data Source and Connection Type`, async () => {
				const answers: Answers = {
					...baseAnswers,
					connectionType: "cloud",
					dataSource: "assumption",
				};
				await expectSuccess("connectionType", answers, file => file.name === "io-package.json");
			});

			it(`VSCode devcontainer`, async () => {
				const answers: Answers = {
					...baseAnswers,
					tools: [...(baseAnswers.tools ?? []), "devcontainer"],
				};
				await expectSuccess(
					"devcontainer",
					answers,
					file =>
						file.name.startsWith(".devcontainer/") ||
						file.name === ".gitignore" ||
						file.name === ".vscode/launch.json",
				);
			});

			it("TabReact AdminReact TS", async () => {
				const answers: Answers = {
					...baseAnswers,
					adminFeatures: ["tab"],
					adminUi: "react",
					tabReact: "yes",
				};
				await expectSuccess(
					"tabReact_adminReact_TS",
					answers,
					file =>
						file.name.startsWith("admin/") ||
						file.name.startsWith("src-admin/") ||
						file.name === "tasks.ts",
				);
			});

			it("TabReact AdminHtml JS", async () => {
				const answers: Answers = {
					...baseAnswers,
					adminFeatures: ["tab"],
					tabReact: "yes",
					language: "JavaScript",
				};
				await expectSuccess(
					"tabReact_adminHtml_JS",
					answers,
					file =>
						file.name.startsWith("admin/") ||
						file.name.startsWith("src-admin/") ||
						file.name === "tasks.ts",
				);
			});

			it("I18n with JSON", async () => {
				const answers: Answers = {
					...baseAnswers,
					i18n: "JSON",
				};
				await expectSuccess("i18n_json", answers, file => file.name.startsWith("admin/"));
			});

			it("Release Script (JS)", async () => {
				const answers: Answers = {
					...baseAnswers,
					releaseScript: "yes",
					language: "JavaScript",
				};
				await expectSuccess(
					"ReleaseScript_JS",
					answers,
					file =>
						file.name === "package.json" ||
						file.name === "README.md" ||
						file.name === ".releaseconfig.json",
				);
			});

			it("Release Script (TS)", async () => {
				const answers: Answers = {
					...baseAnswers,
					releaseScript: "yes",
					language: "TypeScript",
				};
				await expectSuccess(
					"ReleaseScript_TS",
					answers,
					file =>
						file.name === "package.json" ||
						file.name === "README.md" ||
						file.name === ".releaseconfig.json",
				);
			});

			it("dev-server (global)", async () => {
				const answers: Answers = {
					...baseAnswers,
					devServer: "global",
					devServerPort: 9003,
				};
				await expectSuccess("dev-server", answers, file => file.name === "README.md");
			});

			it("dev-server (local)", async () => {
				const answers: Answers = {
					...baseAnswers,
					devServer: "local",
					devServerPort: 9004,
				};
				await expectSuccess(
					"dev-server-local",
					answers,
					file => file.name === "README.md" || file.name === "package.json",
				);
			});

			it("Start mode: schedule", async () => {
				const answers: Answers = {
					...baseAnswers,
					startMode: "schedule",
					scheduleStartOnChange: "yes",
				};
				await expectSuccess("schedule", answers, file => file.name === "test/integration.js");
			});

			it("Portal w/ GitHub", async () => {
				const answers: Answers = {
					...baseAnswers,
					cli: false,
					target: "github",
					releaseScript: "yes",
				};
				await expectSuccess(
					"portal-github",
					answers,
					file => file.name === "README.md" || file.name.endsWith("test-and-release.yml"),
				);
			});

			it("No Config", async () => {
				const answers: Answers = {
					...baseAnswers,
					adminUi: "none",
				};
				await expectSuccess(
					"no_config",
					answers,
					file => file.name.startsWith("admin/") || file.name === "io-package.json",
				);
			});
		});

		describe("GitHub Actions workflow Node.js version filtering", () => {
			it("should only test supported Node.js versions", async () => {
				const testCases = [
					{
						nodeVersion: "22",
						expectedVersions: ["22.x", "24.x", "26.x"],
						expectedLts: "22.x",
					},
					{
						nodeVersion: "24",
						expectedVersions: ["24.x", "26.x"],
						expectedLts: "24.x",
					},
					{
						nodeVersion: "26",
						expectedVersions: ["26.x"],
						expectedLts: "26.x",
					},
				];

				for (const testCase of testCases) {
					const answers: Answers = {
						...baseAnswers,
						nodeVersion: testCase.nodeVersion as "22" | "24" | "26",
						target: "github",
						releaseScript: "yes",
					};

					const files = await createAdapter(answers);
					const workflowFile = files.find(f => f.name.endsWith("test-and-release.yml"));

					if (!workflowFile) {
						throw new Error(`Workflow file not found for Node.js ${testCase.nodeVersion}`);
					}

					const content = workflowFile.content.toString();

					// Check that the matrix includes only the expected versions
					const matrixMatch = content.match(/node-version: \[(.*?)\]/);
					if (!matrixMatch) {
						throw new Error(`Matrix node versions not found for Node.js ${testCase.nodeVersion}`);
					}

					const actualVersions = matrixMatch[1].split(", ").map(v => v.trim());
					actualVersions.should.deep.equal(
						testCase.expectedVersions,
						`For Node.js ${testCase.nodeVersion}, expected versions ${testCase.expectedVersions.join(", ")} but got ${actualVersions.join(", ")}`,
					);

					// Check that the LTS version is correct
					const ltsMatches = content.match(/node-version: '(\d+\.x)'/g) || [];
					if (ltsMatches.length === 0) {
						throw new Error(`LTS node version not found for Node.js ${testCase.nodeVersion}`);
					}

					// All LTS references should use the expected version
					for (const ltsMatch of ltsMatches) {
						const ltsVersion = ltsMatch.match(/'(\d+\.x)'/)?.[1];
						ltsVersion!.should.equal(
							testCase.expectedLts,
							`For Node.js ${testCase.nodeVersion}, expected LTS ${testCase.expectedLts} but got ${ltsVersion}`,
						);
					}
				}
			});
		});

		describe("Unit test script", () => {
			it("is called test:unit, because ioBroker/testing-action-adapter runs only this script in CI", async () => {
				const languages: Answers["language"][] = ["JavaScript", "TypeScript", "TypeScript (without build)"];
				for (const language of languages) {
					const files = await createAdapter({ ...baseAnswers, language });
					const packageJson = files.find(f => f.name === "package.json");
					if (!packageJson) {
						throw new Error(`package.json not found for ${language}`);
					}
					const scripts = JSON.parse(packageJson.content as string).scripts as Record<string, string>;

					scripts.should.have.property("test:unit").that.includes("mocha --config test/mocharc.custom.json");
					scripts.should.not.have.property("test:js");
					scripts.should.not.have.property("test:ts");
					scripts.test.should.equal("npm run test:unit && npm run test:package", language);
				}
			});
		});

		describe("Workflow status badge", () => {
			it("uses the new workflow badge URL with the configured default branch", async () => {
				for (const defaultBranch of ["main", "master"] as const) {
					const files = await createAdapter({ ...baseAnswers, defaultBranch });
					const readme = files.find(f => f.name === "README.md");
					if (!readme) {
						throw new Error(`README.md not found for defaultBranch=${defaultBranch}`);
					}
					const content = readme.content.toString();
					content.should.include(
						`https://github.com/AlCalzone/ioBroker.test-adapter/actions/workflows/test-and-release.yml/badge.svg?branch=${defaultBranch}`,
					);
				}
			});
		});
	});
});
