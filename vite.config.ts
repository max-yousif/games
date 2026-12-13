import { cpSync, mkdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { configDefaults, defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * Python in de browser (Codewedstrijd): de bestanden van Pyodide komen mee met de site als
 * pyodide/ (geen externe server nodig). Ze worden enkel geladen op de laptop van de leerkracht.
 */
const PYODIDE = ['pyodide.mjs', 'pyodide.asm.mjs', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json'];
const TYPES: Record<string, string> = { mjs: 'text/javascript', wasm: 'application/wasm', json: 'application/json', zip: 'application/zip' };
function pyodide(): Plugin {
  const bron = resolve('node_modules/pyodide');
  return {
    name: 'pyodide',
    configureServer(server) {
      server.middlewares.use('/pyodide', (req, res, next) => {
        const f = (req.url ?? '').split('?')[0].replace(/^\//, '');
        if (!PYODIDE.includes(f)) return next();
        res.setHeader('Content-Type', TYPES[f.split('.').pop()!]);
        res.end(readFileSync(join(bron, f)));
      });
    },
    writeBundle(opties) {
      const doel = join(opties.dir!, 'pyodide');
      mkdirSync(doel, { recursive: true });
      for (const f of PYODIDE) cpSync(join(bron, f), join(doel, f));
    },
  };
}

export default defineConfig({
  // Relatieve paden, zodat de site werkt op GitHub Pages (https://<naam>.github.io/games/).
  base: './',
  plugins: [react(), tailwindcss(), pyodide()],
  // KaTeX maakt de bundel groter dan 500 kB; dat is geen probleem voor deze site.
  build: { chunkSizeWarningLimit: 1000 },
  test: {
    environment: 'jsdom',
    // Browsertests draaien met Playwright (npm run test:e2e).
    exclude: [...configDefaults.exclude, 'tests/e2e/**', 'tests/belasting/**'],
  },
});
