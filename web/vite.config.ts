import react from '@vitejs/plugin-react';
import path from 'node:path';
import { defineConfig } from 'vite';

// The question definitions come straight from the sources of create-adapter in the parent directory.
// The generator itself (create-adapter with its templates, Prettier and ESLint) is a separate bundle in
// public/generator, built by generator/build.mjs and loaded on demand.
const rootDir = path.resolve(import.meta.dirname, '..');

export default defineConfig({
    plugins: [react()],
    // Relative asset paths, so the build also works from a sub folder (e.g. https://iobroker.github.io/create-adapter/)
    base: './',
    resolve: {
        alias: {
            '@iobroker/create-adapter/build/core.js': path.join(rootDir, 'core.ts'),
            '@iobroker/create-adapter/package.json': path.join(rootDir, 'package.json'),
        },
    },
    server: {
        fs: { allow: [rootDir] },
    },
    build: {
        outDir: 'dist',
        assetsDir: 'assets',
        chunkSizeWarningLimit: 1500,
    },
});
