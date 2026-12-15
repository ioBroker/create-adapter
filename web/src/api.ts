import type { Answers } from './creator/model.ts';

/** The generator bundle (public/generator/generator.js): create-adapter, running in the browser */
interface Generator {
    version: string;
    generateZip(answers: Answers): Promise<{ fileName: string; zip: Uint8Array; files: string[] }>;
}

let generator: Promise<Generator> | undefined;

/**
 * Loads the generator (about 2 MB). The page calls this early, so it is usually ready when the user clicks "Create".
 */
export function loadGenerator(): Promise<Generator> {
    generator ??= (import(/* @vite-ignore */ new URL('generator/generator.js', document.baseURI).href) as Promise<Generator>).catch(
        (e: unknown) => {
            // Allow another try, e.g. after the connection is back
            generator = undefined;
            throw e;
        },
    );
    return generator;
}

/** Creates the adapter in the browser and returns the zip file */
export async function generateAdapter(answers: Answers, signal?: AbortSignal): Promise<Blob> {
    let loaded: Generator;
    try {
        loaded = await loadGenerator();
    } catch {
        throw new Error('The generator could not be loaded. Check your internet connection and try again.');
    }
    signal?.throwIfAborted();
    // Errors of create-adapter (e.g. invalid answers) have readable messages
    const { zip } = await loaded.generateZip(answers);
    signal?.throwIfAborted();
    return new Blob([zip as Uint8Array<ArrayBuffer>], { type: 'application/zip' });
}

export function downloadBlob(blob: Blob, fileName: string): void {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Whether the npm package iobroker.<name> already exists (null if this cannot be checked) */
export async function adapterExistsOnNpm(name: string, signal?: AbortSignal): Promise<boolean | null> {
    try {
        const response = await fetch(`https://registry.npmjs.org/iobroker.${encodeURIComponent(name)}`, {
            method: 'HEAD',
            signal,
        });
        if (response.status === 404) {
            return false;
        }
        return response.ok ? true : null;
    } catch {
        return null;
    }
}
