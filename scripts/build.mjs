import { cp, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
await mkdir('dist', { recursive: true });
await Promise.all([
  build({
    entryPoints: {
      'service-worker': 'src/background/service-worker.ts',
      controller: 'src/content/controller.ts',
      popup: 'src/popup/popup.ts',
    },
    outdir: 'dist',
    bundle: true,
    minify: true,
    format: 'iife',
    target: 'chrome120',
    loader: { '.css': 'text' },
    logLevel: 'info',
  }),
  ...[
    ['manifest.json', 'manifest.json'],
    ['src/content/host.css', 'host.css'],
    ['src/popup/popup.html', 'popup.html'],
    ['src/popup/popup.css', 'popup.css'],
    ['assets/icons', 'icons'],
    ['LICENSE', 'LICENSE'],
  ].map(([from, to]) => cp(from, `dist/${to}`, { recursive: true })),
]);
