import { defineConfig } from 'vite';

// Static build with relative paths so it runs from GitHub Pages or any subfolder.
// The game reads its numbers from ../data/*.json (handoff section 12), so the dev server may serve the parent folder.
export default defineConfig( {
	base: './',
	build: { target: 'esnext', outDir: 'dist', chunkSizeWarningLimit: 2000 },
	server: { port: 5180, strictPort: true, fs: { allow: [ '..' ] } },
	preview: { port: 5181, strictPort: true }
} );
