/*!
 * Builds the React projects of the adapter with vite:
 * - src-admin: the admin UI, copied to admin/
 * "tsx tasks.ts --react" builds the admin UI, see the scripts in package.json
 */
import { existsSync, rmSync } from 'node:fs';
import { buildReact, copyFiles, deleteFoldersRecursive, npmInstall, patchHtmlFile } from '@iobroker/build-tools';

/**
 * Installs the dependencies of a React project, if they are missing
 *
 * @param src The folder of the React project
 */
async function installDependencies(src: string): Promise<void> {
	if (!existsSync(`${src}node_modules`)) {
		await npmInstall(src);
	}
}

/** Folder of the admin UI, relative to this file */
const adminSrcDir = 'src-admin/';

/** The pages of the admin UI, which are built into the admin directory */
const adminPages = ['index_m.html', 'tab_m.html'];

/** Builds the admin UI and copies it to admin/ */
async function buildAdmin(): Promise<void> {
	const src = `${__dirname}/${adminSrcDir}`;

	deleteFoldersRecursive(`${src}build`);
	// Delete the files of the previous build. The other files in admin/ (e.g. the icon) are kept
	for (const file of ['assets', ...adminPages]) {
		rmSync(`${__dirname}/admin/${file}`, { recursive: true, force: true });
	}

	await installDependencies(src);
	// tsc checks the types first, then vite builds the bundle
	await buildReact(src, { rootDir: __dirname, vite: true, tsc: true });
	copyFiles([`${adminSrcDir}build/**/*`], 'admin');

	// In the admin, socket.io is loaded directly from the admin instance
	for (const page of adminPages) {
		await patchHtmlFile(`${__dirname}/admin/${page}`, '../..');
	}
}

buildAdmin().catch((e: unknown) => {
	console.error(`Cannot build the admin UI: ${e instanceof Error ? e.message : String(e)}`);
	process.exit(1);
});
