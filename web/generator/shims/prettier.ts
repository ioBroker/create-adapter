// The browser build of Prettier needs its parsers as plugins
import * as babel from "prettier/plugins/babel";
import * as estree from "prettier/plugins/estree";
import * as typescript from "prettier/plugins/typescript";
import * as standalone from "prettier/standalone";

const plugins = [babel, estree, typescript];

export function format(source: string, options: Record<string, any> = {}): Promise<string> {
	return standalone.format(source, { ...options, plugins: [...plugins, ...(options.plugins ?? [])] });
}

export default { format };
