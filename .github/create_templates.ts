import { blue, green, red } from "ansi-colors";
import type { ExecSyncOptions } from "child_process";
import { execSync } from "child_process";
import * as fs from "fs-extra";
import * as path from "path";
import { createAdapter } from "../src";
import type { Answers } from "../src/lib/core/questions";
import { writeFiles } from "../src/lib/createAdapter";

const outDir = path.join(process.cwd(), "ioBroker.template");

function getTemplateDir(templateName: string): string {
	return path.join(outDir, templateName);
}

async function generateTemplates(templateName: string, answers: Answers): Promise<void> {
	const files = await createAdapter(answers, ["adapterName", "title"]);

	const templateDir = getTemplateDir(templateName);
	await fs.emptyDir(templateDir);
	await writeFiles(templateDir, files);
}

/* Define the desired templates here */

const baseAnswers = {
	cli: true,
	target: "directory",
	adapterName: "template",
	description: "Template for adapter development",
	authorName: "Author",
	authorGithub: "Author",
	authorEmail: "author@mail.com",
	gitRemoteProtocol: "HTTPS",
	dependabot: "yes",
	license: "MIT License" as any,
	releaseScript: "yes",
	gitCommit: "no",
	defaultBranch: "main",
} as Answers;

const adapterAnswers: Answers = {
	...baseAnswers,
	startMode: "daemon",
	features: ["adapter"],
	connectionIndicator: "no",
	type: "general",
	adminFeatures: ["custom", "tab"],
	adminUi: "json",
	tabReact: "no",
	eslintConfig: "official", // Use official ESLint config as default and main rules
};

const templates: Record<string, Answers> = {
	JavaScript: {
		...adapterAnswers,
		language: "JavaScript",
		title: "Template (JavaScript)",
		tools: ["ESLint", "type checking"],
		indentation: "Space (4)",
		quotes: "single",
	},
	JavaScriptReact: {
		...adapterAnswers,
		language: "JavaScript",
		title: "Template (JavaScript)",
		tools: ["ESLint", "type checking"],
		indentation: "Space (4)",
		quotes: "single",
		adminUi: "react",
		tabReact: "yes",
	},
	TypeScript: {
		...adapterAnswers,
		language: "TypeScript",
		title: "Template (TypeScript)",
		tools: ["ESLint", "code coverage"],
		indentation: "Tab",
		quotes: "double",
	},
	TypeScriptWithoutBuild: {
		...adapterAnswers,
		language: "TypeScript (without build)",
		title: "Template (TypeScript without build)",
		tools: ["ESLint"],
		indentation: "Tab",
		quotes: "double",
	},
	TypeScriptReact: {
		...adapterAnswers,
		language: "TypeScript",
		title: "Template (TypeScript with React)",
		tools: ["ESLint", "code coverage"],
		indentation: "Tab",
		quotes: "double",
		adminUi: "react",
		tabReact: "yes",
	},
	JavaScriptVIS: {
		...adapterAnswers,
		features: ["adapter", "vis"],
		language: "JavaScript",
		title: "Template (JavaScript with VIS)",
		tools: ["ESLint", "type checking"],
		indentation: "Space (4)",
		quotes: "single",
		widgetIsMainFunction: "main",
	},
	TypeScriptVIS: {
		...adapterAnswers,
		features: ["adapter", "vis"],
		language: "TypeScript",
		title: "Template (TypeScript with VIS)",
		tools: ["ESLint", "code coverage"],
		indentation: "Tab",
		quotes: "double",
		widgetIsMainFunction: "main",
	},
	VIS: {
		...baseAnswers,
		features: ["vis"],
		title: "Template (VIS only)",
		type: "visualization-widgets",
		widgetIsMainFunction: "main",
	},
};

void (async () => {
	console.log();
	console.log(green("Removing old templates"));
	console.log(green("======================"));
	const directories = (await fs.readdir(outDir))
		.filter(entry => !/^\./.test(entry)) // Don't delete dotfiles/dotdirs
		.map(entry => path.join(outDir, entry))
		.filter(entry => fs.statSync(entry).isDirectory());
	await Promise.all(directories.map(dir => fs.remove(dir)));

	console.log();
	console.log(green("Creating templates"));
	console.log(green("======================"));
	const keys = Object.keys(templates);
	for (let i = 0; i < keys.length; i++) {
		const tplName = keys[i];
		console.log();
		console.log(blue(`[${i + 1}/${keys.length}] `) + tplName);
		await generateTemplates(tplName, templates[tplName]);
	}

	if (process.env.TESTING) {
		let hadError = false;
		console.log();
		console.log(green("Type-Check and Lint templates"));
		console.log(green("============================="));
		for (let i = 0; i < keys.length; i++) {
			const tplName = keys[i];
			console.log();
			console.log(blue(`[${i + 1}/${keys.length}] `) + tplName);
			const template = templates[tplName];
			const typecheck = template.tools?.includes("type checking");
			const lint = template.tools?.includes("ESLint");
			if (!typecheck && !lint) {
				console.log("nothing to do, skipping this template...");
				continue;
			}
			const templateDir = getTemplateDir(tplName);
			const cmdOpts: ExecSyncOptions = {
				cwd: templateDir,
				stdio: "inherit",
			};
			console.log("installing dependencies...");
			execSync(`npm install --loglevel error --no-audit`, cmdOpts);
			if (lint) {
				console.log("executing ESLint...");
				try {
					execSync(`npm run lint`, cmdOpts);
				} catch (e) {
					console.error(red(`ESLint failed for template ${tplName}:`));
					console.error((e as Error).message || e);
					hadError = true;
				}
			}
			if (typecheck) {
				console.log("performing a type-check...");
				try {
					execSync(`npm run check`, cmdOpts);
				} catch (e) {
					console.error(red(`Type check failed for template ${tplName}:`));
					console.error((e as Error).message || e);
					hadError = true;
				}
			}
		}
		if (hadError) {
			console.error(red("At least one template had lint or check errors!"));
			process.exit(1);
		}

		console.log();
		console.log(green("Test templates"));
		console.log(green("==============="));
		for (let i = 0; i < keys.length; i++) {
			const tplName = keys[i];
			console.log();
			console.log(blue(`[${i + 1}/${keys.length}] `) + tplName);
			const template = templates[tplName];
			const isAdapter = template.features?.includes("adapter");
			const isWidget = template.features?.includes("vis");
			if (!isAdapter && !isWidget) {
				console.log("neither an adapter nor a widget template, skipping tests...");
				continue;
			}
			const templateDir = getTemplateDir(tplName);
			const cmdOpts: ExecSyncOptions = {
				cwd: templateDir,
				stdio: "inherit",
			};
			if (!template.tools?.includes("ESLint") && !template.tools?.includes("type checking")) {
				// The dependencies were not installed for linting
				console.log("installing dependencies...");
				execSync(`npm install --loglevel error --no-audit`, cmdOpts);
			}
			// TypeScript adapters, the React admin UI and vis-2 widgets need to be built before testing
			const isTypeScript = template.language === "TypeScript";
			const useReactAdmin = template.adminUi === "react" || template.tabReact === "yes";
			const needsBuild = isTypeScript || useReactAdmin || isWidget;
			if (needsBuild) {
				console.log(`building ${isAdapter ? "adapter" : "widgets"}...`);
				try {
					execSync(`npm run build`, cmdOpts);
				} catch (e) {
					console.error(red(`Build failed for template ${tplName}:`));
					console.error((e as Error).message || e);
					hadError = true;
					continue; // Skip tests if build fails
				}
			}
			if (useReactAdmin && template.tools?.includes("ESLint")) {
				// The admin UI has its own ESLint configuration, its dependencies are installed by the build
				console.log("executing ESLint for the admin UI...");
				try {
					execSync(`npm run lint:react`, cmdOpts);
				} catch (e) {
					console.error(red(`ESLint failed for the admin UI of template ${tplName}:`));
					console.error((e as Error).message || e);
					hadError = true;
				}
			}
			if (isWidget && template.tools?.includes("ESLint")) {
				// The widgets have their own ESLint configuration, their dependencies are installed by the build
				console.log("executing ESLint for the widgets...");
				try {
					execSync(`npm run lint:widgets`, cmdOpts);
				} catch (e) {
					console.error(red(`ESLint failed for the widgets of template ${tplName}:`));
					console.error((e as Error).message || e);
					hadError = true;
				}
			}
			if (isAdapter) {
				// ioBroker/testing-action-adapter runs this script in the CI of the adapter
				console.log("running unit tests...");
				try {
					execSync(`npm run test:unit`, cmdOpts);
				} catch (e) {
					console.error(red(`Unit tests failed for template ${tplName}:`));
					console.error((e as Error).message || e);
					hadError = true;
				}
			}
			console.log("running package tests...");
			try {
				execSync(`npm run test:package`, cmdOpts);
			} catch (e) {
				console.error(red(`Package tests failed for template ${tplName}:`));
				console.error((e as Error).message || e);
				hadError = true;
			}
			if (!isAdapter) {
				console.log("not an adapter template, skipping integration tests...");
				continue;
			}
			console.log("running integration tests...");
			try {
				execSync(`npm run test:integration`, cmdOpts);
			} catch (e) {
				console.error(red(`Integration tests failed for template ${tplName}:`));
				console.error((e as Error).message || e);
				hadError = true;
			}
		}
		if (hadError) {
			console.error(red("At least one template had test errors!"));
			process.exit(1);
		}

		console.log();
		console.log(green("Test non-interactive replay mode"));
		console.log(green("================================="));
		// Test with TypeScript template
		const testTemplate = "TypeScript";
		console.log(blue(`Testing non-interactive replay with ${testTemplate} template`));
		const templateDir = getTemplateDir(testTemplate);
		const replayFile = path.join(templateDir, ".create-adapter.json");
		
		// Check if the replay file exists
		if (!(await fs.pathExists(replayFile))) {
			console.error(red(`Replay file not found: ${replayFile}`));
			console.error(red("Skipping non-interactive test"));
			hadError = true;
		} else {
			// Read the original replay file
			const originalReplay = await fs.readJSON(replayFile);
			
			// Create a modified replay file with some fields removed
			const modifiedReplay = { ...originalReplay };
			
			// Remove a required field with default (startMode)
			delete modifiedReplay.startMode;
			
			// Remove a choice with default (tools - this is multiselect)
			delete modifiedReplay.tools;
			
			// Remove an optional field (description) - note: this might not be in the file anyway
			delete modifiedReplay.description;
			
			// Write the modified replay file
			const testReplayFile = path.join(templateDir, ".create-adapter-test.json");
			await fs.writeJSON(testReplayFile, modifiedReplay, { spaces: "\t" });
			
			// Run the adapter creator with non-interactive mode
			const testOutputDir = path.join(outDir, "NonInteractiveTest");
			await fs.emptyDir(testOutputDir);
			
			console.log("Running adapter creator in non-interactive mode...");
			try {
				// The script is run from .github directory, so go up one level to find bin/
				const binPath = path.join(process.cwd(), "..", "bin", "create-adapter.js");
				execSync(
					`node "${binPath}" --replay "${testReplayFile}" --nonInteractive --target "${testOutputDir}" --noInstall --skipAdapterExistenceCheck`,
					{
						cwd: path.join(process.cwd(), ".."),
						stdio: "pipe",
						encoding: "utf8",
					}
				);
			} catch (e: any) {
				console.error(red("Non-interactive mode test failed!"));
				console.error(red("Error message:"), e.message);
				if (e.stdout) console.error(red("stdout:"), e.stdout);
				if (e.stderr) console.error(red("stderr:"), e.stderr);
				hadError = true;
			}
			
			// Verify the result
			const resultReplayFile = path.join(testOutputDir, "ioBroker.template", ".create-adapter.json");
			if (await fs.pathExists(resultReplayFile)) {
				const resultReplay = await fs.readJSON(resultReplayFile);
				
				// Verify that defaults were applied
				if (resultReplay.startMode === "daemon") {
					console.log(green("✓ Required field with default (startMode) was correctly applied"));
				} else {
					console.error(red(`✗ startMode was not correctly applied: ${resultReplay.startMode}`));
					hadError = true;
				}
				
				// Verify that tools were converted from indices to values
				if (Array.isArray(resultReplay.tools) && resultReplay.tools.includes("ESLint")) {
					console.log(green("✓ Choice with default (tools) was correctly applied and converted"));
				} else {
					console.error(red(`✗ tools was not correctly applied: ${JSON.stringify(resultReplay.tools)}`));
					hadError = true;
				}
				
				// Verify that the adapter was created successfully (has package.json and main.ts)
				const packageJsonPath = path.join(testOutputDir, "ioBroker.template", "package.json");
				const mainTsPath = path.join(testOutputDir, "ioBroker.template", "src", "main.ts");
				if (await fs.pathExists(packageJsonPath)) {
					console.log(green("✓ package.json was created successfully"));
				} else {
					console.error(red("✗ package.json was not created"));
					hadError = true;
				}
				if (await fs.pathExists(mainTsPath)) {
					console.log(green("✓ src/main.ts was created successfully"));
				} else {
					console.error(red("✗ src/main.ts was not created"));
					hadError = true;
				}
			} else {
				console.error(red("Non-interactive test output file not found!"));
				hadError = true;
			}
			
			// Clean up test files
			await fs.remove(testReplayFile);
			await fs.remove(testOutputDir);
		}
		
		if (hadError) {
			console.error(red("Non-interactive mode test had errors!"));
			process.exit(1);
		}
	}
})();

// Make sure errors fail the build
process.on("unhandledRejection", e => {
	throw e;
});
