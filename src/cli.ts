import { blueBright, bold, gray, green, red, reset, underline } from "ansi-colors";
import { prompt } from "enquirer";
import * as fs from "fs-extra";
import * as path from "path";
import * as semver from "semver";
import yargs from "yargs";
import { hideBin } from "yargs/helpers";
import type { CheckResult } from "./lib/core/actionsAndTransformers";
import type { MigrationContextBase } from "./lib/core/migrationContextBase";
import type { Answers, Question, QuestionGroup } from "./lib/core/questions";
import { questionGroups, testCondition } from "./lib/core/questions";
import type { File } from "./lib/createAdapter";
import { createFiles, writeFiles } from "./lib/createAdapter";
import { LocalMigrationContext } from "./lib/localMigrationContext";
import { getReactAdmin } from "./lib/guiProjects";
import { fetchPackageVersion } from "./lib/packageVersions";
import { error, executeCommand, executeNpmCommand, getOwnVersion, isWindows } from "./lib/tools";

export type ConditionalTitle = (answers: Record<string, any>) => string | undefined;

/** Define command line arguments */
const argv = yargs(hideBin(process.argv))
	.env("CREATE_ADAPTER")
	.strict()
	.usage("ioBroker adapter creator\n\nUsage: $0 [options]")
	.alias("h", "help")
	.alias("v", "version")
	.options({
		target: {
			alias: "t",
			type: "string",
			desc: "Output directory for adapter files\n(default: current directory)",
		},
		skipAdapterExistenceCheck: {
			alias: "x",
			type: "boolean",
			default: false,
			desc: "Skip check if an adapter with the same name already exists on npm",
		},
		replay: {
			alias: "r",
			type: "string",
			desc: "Replay answers from the given .create-adapter.json file",
		},
		migrate: {
			alias: "m",
			type: "string",
			desc: "Use answers from an existing adapter directory (must be the base directory of an adapter where you find io-package.json)",
		},
		noInstall: {
			alias: "n",
			type: "boolean",
			default: false,
			desc: "Skip installation of dependencies",
		},
		install: {
			alias: "i",
			hidden: true,
			type: "boolean",
			default: false,
			desc: "Force installation of dependencies",
		},
		ignoreOutdatedVersion: {
			type: "boolean",
			default: false,
			desc: "Skip check if this version is outdated",
		},
		nonInteractive: {
			alias: "y",
			type: "boolean",
			default: false,
			desc: "Enable non-interactive mode - use defaults for missing answers in replay mode",
		},
	})
	.parseSync();

/** Where the output should be written */
const rootDir = path.resolve(argv.target || process.cwd());

async function checkAdapterExistence(name: string): Promise<CheckResult> {
	try {
		await fetchPackageVersion(`iobroker.${name}`);
		return `The adapter ioBroker.${name} already exists!`;
	} catch {
		return true;
	}
}

const creatorOptions = {
	checkAdapterExistence: !argv.skipAdapterExistenceCheck && !argv.migrate ? checkAdapterExistence : undefined,
};

/** Asks a series of questions on the CLI */
async function ask(): Promise<Answers> {
	let answers: Record<string, any> = { cli: true, target: "directory" };
	let migrationContext: MigrationContextBase | undefined;

	if (argv.replay) {
		const replayFile = path.resolve(argv.replay);
		const json = await fs.readFile(replayFile, "utf8");
		answers = JSON.parse(json);
		answers.replay = replayFile;
	}

	if (argv.migrate) {
		try {
			const migrationDir = path.resolve(argv.migrate);
			const ctx = new LocalMigrationContext(migrationDir);
			console.log(`Migrating from ${migrationDir}`);
			await ctx.load();
			migrationContext = ctx;
		} catch (error) {
			console.error(error);
			throw new Error("Please ensure that --migrate points to a valid adapter directory");
		}
		if (await migrationContext.fileExists(".create-adapter.json")) {
			// it's just not worth trying to figure out things if the adapter was already created with create-adapter
			throw new Error(
				"Use --replay instead of --migrate for an adapter created with a recent version of create-adapter.",
			);
		}
	}

	/**
	 * Converts an initial value (which may be an index or array of indices) to the actual answer value
	 * This is necessary because enquirer's select/multiselect questions use indices in their initial property
	 */
	function convertInitialToValue(q: Question, initial: any): any {
		if (initial === undefined) {
			return initial;
		}

		// For select questions, convert index to value
		if (q.type === "select" && typeof initial === "number" && q.choices) {
			const choice = q.choices[initial];
			return choice && typeof choice === "object" && "value" in choice ? choice.value : choice;
		}

		// For multiselect questions, convert array of indices to array of values
		if (q.type === "multiselect" && Array.isArray(initial) && q.choices) {
			return initial
				.map(index => {
					const choice = q.choices![index];
					if (typeof choice === "object" && "message" in choice) {
						// If choice has a value property, use it, otherwise use the message
						return "value" in choice ? choice.value : choice.message;
					}
					return choice;
				})
				.filter(v => v !== undefined);
		}

		// For other question types, return the initial value as-is
		return initial;
	}

	async function askQuestion(q: Question): Promise<void> {
		if (testCondition(q.condition, answers)) {
			if (q.replay) {
				q.replay(answers);
			}
			// Make properties dependent on previous answers
			if (typeof q.initial === "function") {
				q.initial = q.initial(answers);
			}
			if (migrationContext && q.migrate) {
				let migrated = q.migrate(migrationContext, answers, q);
				if (migrated instanceof Promise) {
					migrated = await migrated;
				}
				q.initial = migrated;
			}
			while (true) {
				let answer: Record<string, any>;
				if (Object.prototype.hasOwnProperty.call(answers, q.name as string)) {
					// answer was loaded using the "replay" feature
					answer = { [q.name as string]: answers[q.name as string] };
				} else {
					if (answers.expert !== "yes" && q.expert && q.initial !== undefined) {
						// In non-expert mode, prefill the default answer for expert questions
						answer = { [q.name as string]: convertInitialToValue(q, q.initial) };
					} else if (argv.nonInteractive && argv.replay) {
						// In non-interactive replay mode, use the default answer for missing questions
						if (q.initial !== undefined) {
							answer = { [q.name as string]: convertInitialToValue(q, q.initial) };
						} else if (q.optional) {
							// For optional questions without defaults, use empty string
							answer = { [q.name as string]: "" };
						} else {
							// For required questions without defaults in non-interactive mode, fail
							error(
								`Cannot run in non-interactive mode: required question "${q.label}" is missing from replay file and has no default value`,
							);
							return process.exit(1);
						}
					} else {
						// Ask the user for an answer
						try {
							answer = await prompt(q);
							// Cancel the process if necessary
							if (answer[q.name as string] == undefined) {
								throw new Error();
							}
						} catch (e) {
							error((e as Error).message || "Adapter creation canceled!");
							return process.exit(1);
						}
					}
					// Apply an optional transformation
					if (typeof q.resultTransform === "function") {
						const transformed = q.resultTransform(answer[q.name as string]);
						answer[q.name as string] = transformed instanceof Promise ? await transformed : transformed;
					}
					// Test the result
					if (q.action != undefined) {
						const testResult = await q.action(answer[q.name as string], creatorOptions);
						if (typeof testResult === "string") {
							error(testResult);
							continue;
						}
					}
				}
				// And remember it
				answers = { ...answers, ...answer };
				break;
			}
		}
	}

	const questionsAndText: (QuestionGroup | string | ConditionalTitle)[] = [
		"",
		green.bold("====================================================="),
		green.bold(`   Welcome to the ioBroker adapter creator v${getOwnVersion()}!`),
		green.bold("====================================================="),
		"",
		gray(`You can cancel at any point by pressing Ctrl+C.`),
		answers => (answers.replay ? green(`Replaying file`) : undefined),
		answers => (answers.replay ? green(answers.replay) : undefined),
		...questionGroups,
		"",
		underline("That's it. Please wait a minute while I get this working..."),
	];

	for (const entry of questionsAndText) {
		if (typeof entry === "string") {
			// Headlines
			console.log(entry);
		} else if (typeof entry === "function") {
			// Conditional headlines
			const text = entry(answers);
			if (text !== undefined) {
				console.log(text);
			}
		} else {
			// only print the headline if any of the questions are necessary
			if (entry.questions.find(qq => testCondition(qq.condition, answers))) {
				console.log();
				console.log(underline(entry.headline));
			}
			for (const qq of entry.questions) {
				await askQuestion(qq);
			}
		}
	}
	return answers as Answers;
}

let currentStep = 0;
let maxSteps = 1;
function logProgress(message: string): void {
	console.log(blueBright(`[${++currentStep}/${maxSteps}] ${message}...`));
}

/** Whether dependencies should be installed */
const installDependencies = !argv.noInstall || !!argv.install;
/** Whether an initial build should be performed */
let needsBuildStep: boolean;
/** Whether the initial commit should be performed automatically */
let gitCommit: boolean;
/** Whether dev-server should be installed */
let devServer: boolean;

/**
 * CLI-specific functionality for creating the adapter directory
 *
 * @param answers
 * @param files
 */
async function setupProject_CLI(answers: Answers, files: File[]): Promise<void> {
	const rootDirName = path.basename(rootDir);
	// make sure we are working in a directory called ioBroker.<adapterName>
	const targetDir =
		rootDirName.toLowerCase() === `iobroker.${answers.adapterName.toLowerCase()}`
			? rootDir
			: path.join(rootDir, `ioBroker.${answers.adapterName}`);
	await writeFiles(targetDir, files);

	if (installDependencies) {
		logProgress("Installing dependencies");
		await executeNpmCommand(["install"], { cwd: targetDir });

		if (needsBuildStep) {
			logProgress("Compiling source files");
			await executeNpmCommand(["run", "build"], {
				cwd: targetDir,
				stdout: "ignore",
			});
		}
	}

	if (devServer) {
		if (answers.devServer === "global") {
			logProgress("Installing dev-server globally");
			await executeNpmCommand(["install", "--global", "@iobroker/dev-server"], { cwd: targetDir });
			await executeCommand(
				isWindows ? "iobroker-dev-server.cmd" : "iobroker-dev-server",
				["setup", "--adminPort", `${answers.devServerPort}`],
				{ cwd: targetDir },
			);
		} else if (answers.devServer === "local") {
			logProgress("Configuring dev-server as local dependency");
			// For local installation, dev-server is added to devDependencies in package.json
			// and a npm script is added - no additional installation needed here
		}
	}

	if (gitCommit) {
		logProgress("Initializing git repo");
		// As described here: https://help.github.com/articles/adding-an-existing-project-to-github-using-the-command-line/
		const gitUrl =
			answers.gitRemoteProtocol === "HTTPS"
				? `https://github.com/${answers.authorGithub}/ioBroker.${answers.adapterName}`
				: `git@github.com:${answers.authorGithub}/ioBroker.${answers.adapterName}.git`;
		const gitCommandArgs = [
			["init", "-b", answers.defaultBranch || "main"],
			["config", "--local", "user.name", answers.authorName],
			["config", "--local", "user.email", answers.authorEmail],
			["add", "."],
			["commit", "-m", "Initial commit"],
			["remote", "add", "origin", gitUrl],
		];
		for (const args of gitCommandArgs) {
			await executeCommand("git", args, {
				cwd: targetDir,
				stdout: "ignore",
				stderr: "ignore",
			});
		}
	}

	console.log();
	console.log();
	console.log(blueBright("All done! Have fun programming! ") + red("♥"));
	console.log(blueBright(`Just open `) + bold(reset(targetDir)) + blueBright(` in your favorite editor.`));
	console.log();
	console.log(gray("Hint: try CTRL-clicking the path if you have the editor open already."));
}

/**
 * Checks if the current version is outdated and warns the user
 */
async function checkVersion(): Promise<void> {
	if (argv.ignoreOutdatedVersion) {
		return;
	}

	// Skip version check in CI environments
	if (process.env.CI || process.env.GITHUB_ACTIONS || process.env.TRAVIS || process.env.CIRCLECI) {
		return;
	}

	try {
		const packageName = "@iobroker/create-adapter";
		const localVersion = getOwnVersion();
		const latestVersion = await fetchPackageVersion(packageName);

		if (localVersion !== "unknown" && latestVersion && localVersion !== latestVersion) {
			if (semver.gt(latestVersion, localVersion)) {
				console.log();
				console.log(red("═".repeat(60)));
				console.log(red("  WARNING: You are using an outdated version!"));
				console.log();
				console.log(`  Current version:  ${bold(localVersion)}`);
				console.log(`  Latest version:   ${bold(green(latestVersion))}`);
				console.log();
				console.log("  Please update by running:");
				console.log(bold(`    npx ${packageName}@latest`));
				console.log();
				console.log(gray("  To skip this check, use --ignore-outdated-version"));
				console.log(red("═".repeat(60)));
				console.log();
				process.exit(1);
			}
		}
	} catch (e) {
		// Silently ignore version check errors
	}
}

// Enable CI testing without stalling
if (process.env.TEST_STARTUP) {
	console.log(green("Startup test succeeded - exiting..."));
	throw process.exit(0);
}

(async function main() {
	await checkVersion();
	const answers = await ask();

	if (installDependencies) {
		maxSteps++;
		// TypeScript adapters, the React admin UI and vis-2 widgets are built after the installation
		needsBuildStep =
			answers.language === "TypeScript" || getReactAdmin(answers).any || !!answers.features?.includes("vis");
		if (needsBuildStep) {
			maxSteps++;
		}
	}
	devServer = answers.devServer === "global" || answers.devServer === "local";
	if (devServer) {
		maxSteps++;
	}
	gitCommit = answers.gitCommit === "yes";
	if (gitCommit) {
		maxSteps++;
	}

	logProgress("Generating files");
	const files = await createFiles(answers);

	await setupProject_CLI(answers, files);
})().catch(e => {
	console.error(e);
	// Otherwise the process ends with exit code 0 and callers (scripts, CI) think the adapter was created
	process.exit(1);
});

process.on("exit", () => {
	if (fs.pathExistsSync("npm-debug.log")) {
		fs.removeSync("npm-debug.log");
	}
});
