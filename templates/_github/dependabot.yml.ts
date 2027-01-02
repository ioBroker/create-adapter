import type { TemplateFunction } from "../../src/lib/createAdapter";
import { getReactAdmin } from "../../src/lib/guiProjects";
import { hasVisWidgets } from "../../src/lib/visWidgets";

const templateFunction: TemplateFunction = answers => {
	const useDependabot = answers.dependabot === "yes";
	if (!useDependabot) {
		return;
	}

	// Generate a consistent random schedule based on the adapter name,
	// so the updates of all adapters are spread over the month
	const hash = Math.abs(
		answers.adapterName.split("").reduce((acc, char) => {
			return ((acc << 5) - acc + char.charCodeAt(0)) | 0;
		}, 0),
	);
	const minute = hash % 60;
	const hour = hash % 6; // Range: 0-5
	const dayOfMonth = (hash % 27) + 2; // Range: 2-28
	const schedule = `
    schedule:
      interval: "cron"
      cronjob: "${minute} ${hour} ${dayOfMonth} * *"
      timezone: "Europe/Berlin"
    open-pull-requests-limit: 15
    assignees:
      - ${answers.authorGithub}`;

	const useTypeScript =
		answers.language === "TypeScript" ||
		answers.language === "TypeScript (without build)" ||
		!!answers.tools?.includes("type checking");

	// Every npm project in the repository needs its own entry
	const npmDirectories = ["/"];
	if (getReactAdmin(answers).any) {
		npmDirectories.push("/src-admin");
	}
	if (hasVisWidgets(answers)) {
		npmDirectories.push("/src-widgets");
	}
	const getIgnoredUpdates = (directory: string): string => {
		const ignored: string[] = [];
		if (directory === "/") {
			ignored.push(`
      # @types/node must match the minimum supported Node.js version
      - dependency-name: "@types/node"
        update-types: ["version-update:semver-major"]`);
		}
		// The React projects always contain TypeScript
		if (directory !== "/" || useTypeScript) {
			ignored.push(`
      # typescript-eslint does not support a new major version of TypeScript at once, the update would fail
      - dependency-name: "typescript"
        update-types: ["version-update:semver-major"]`);
		}
		return ignored.length ? `\n    ignore:${ignored.join("")}` : "";
	};
	const npmEntries = npmDirectories
		.map(
			directory => `
  - package-ecosystem: npm
    directory: "${directory}"${schedule}
    versioning-strategy: increase
    # Wait a week before updating to new versions, security updates are not delayed
    cooldown:
      default-days: 7${getIgnoredUpdates(directory)}
`,
		)
		.join("");

	const template = `
# Dependabot configuration
# Reference: https://docs.github.com/en/code-security/dependabot/working-with-dependabot/dependabot-options-reference
version: 2
updates:${npmEntries}
  - package-ecosystem: github-actions
    directory: "/"${schedule}
`;
	return template.trimStart();
};

templateFunction.customPath = ".github/dependabot.yml";
// Reformatting this would create mixed tabs and spaces
templateFunction.noReformat = true;
export = templateFunction;
