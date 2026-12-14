import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
	// "npm run watch" builds with the mode "watch" directly into the admin directory of the adapter,
	// so the dev-server always shows the current state.
	// "npm run build" in the adapter directory builds into "build" and copies the result to the admin directory.
	const watch = mode === 'watch';

	return {
		plugins: [react()],
		// The pages are loaded from the admin directory of the adapter
		base: './',
		build: {
			outDir: watch ? '../admin' : 'build',
			// The admin directory also contains other files, e.g. the icon of the adapter
			emptyOutDir: !watch,
			// The library of ioBroker (@iobroker/gui-components) and MUI are bundled into one big chunk
			chunkSizeWarningLimit: 3000,
			rolldownOptions: {
				// The pages of the admin UI
				input: {
					index_m: 'index_m.html',
					tab_m: 'tab_m.html',
				},
				// Without hashes in the file names, every build in the watch mode replaces the files of the previous one
				output: watch
					? {
							entryFileNames: 'assets/[name].js',
							chunkFileNames: 'assets/[name].js',
							assetFileNames: 'assets/[name][extname]',
						}
					: undefined,
			},
		},
		// The development server (npm run start), open e.g. http://localhost:3000/index_m.html
		server: {
			port: 3000,
		},
	};
});
