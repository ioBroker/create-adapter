import type { TemplateFunction } from "../src/lib/createAdapter";

// Claude Code reads CLAUDE.md, the instructions for all AI agents are in AGENTS.md
const templateFunction: TemplateFunction = () => `# CLAUDE.md

The instructions for AI coding agents are in AGENTS.md:

@AGENTS.md
`;

templateFunction.noReformat = true;
export = templateFunction;
