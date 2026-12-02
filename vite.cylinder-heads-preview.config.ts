import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// Standalone static build of the cylinder-heads page (see resources/js/cylinder-heads-preview/main.tsx).
// The GLBs are not bundled: docker/cylinder-heads-preview/Dockerfile copies public/models next to the output.
export default defineConfig({
    root: resolve(__dirname, 'resources/js/cylinder-heads-preview'),
    publicDir: false,
    plugins: [react(), tailwindcss()],
    resolve: { alias: { '@': resolve(__dirname, 'resources/js') } },
    build: { outDir: resolve(__dirname, 'dist/cylinder-heads-preview'), emptyOutDir: true },
});
