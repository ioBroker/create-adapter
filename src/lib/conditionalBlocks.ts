/**
 * Renders the conditional blocks of a Markdown template, e.g. AGENTS.md.
 * A block starts with `<!-- if name -->` (or `<!-- if !name -->`) and ends with `<!-- endif -->`.
 * Markers on their own line are removed together with their line break. Blocks can be nested.
 *
 * @param text The text with the conditional blocks
 * @param conditions The values of the conditions
 */
export function renderConditionalBlocks(text: string, conditions: Record<string, boolean>): string {
	// Markers on their own line must not leave empty lines behind
	let result = text.replace(/^(<!-- (?:if !?\w+|endif) -->)\n/gm, "$1");
	// Replace the innermost blocks first, until no block is left
	const innermostBlock = /<!-- if (!?)(\w+) -->((?:(?!<!-- if )[\s\S])*?)<!-- endif -->/;
	let match: RegExpExecArray | null;
	while ((match = innermostBlock.exec(result))) {
		const [block, negation, name, content] = match;
		if (!(name in conditions)) {
			throw new Error(`Unknown condition "${name}"`);
		}
		const keep = negation ? !conditions[name] : conditions[name];
		result = result.slice(0, match.index) + (keep ? content : "") + result.slice(match.index + block.length);
	}
	if (/<!-- (?:if !?\w+|endif) -->/.test(result)) {
		throw new Error("Unbalanced conditional blocks");
	}
	return result;
}
