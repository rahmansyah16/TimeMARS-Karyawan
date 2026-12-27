import { defineConfig } from 'vite';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

/*
 * One source, two builds:
 *   npm run build           -> dist/app       installable web app (PWA) for any HTTPS host
 *   npm run build:artifact  -> dist/artifact  one self-contained page for Claude
 *                                            (finished by scripts/build-artifact.mjs)
 */
export default defineConfig(({ mode }) => {
  const artifact = mode === 'artifact';
  return {
    base: './',
    publicDir: artifact ? false : 'public',
    define: { __ARTIFACT__: JSON.stringify(artifact) },
    build: {
      outDir: artifact ? 'dist/artifact' : 'dist/app',
      emptyOutDir: true,
      target: 'es2020',
      cssCodeSplit: false,
      // the Claude page must carry its fonts inside the file
      assetsInlineLimit: artifact ? Number.MAX_SAFE_INTEGER : 4096,
      modulePreload: false
    },
    plugins: [artifact ? stripPwaTags() : serviceWorker()]
  };
});

/* Tags marked data-pwa (manifest, icons) only make sense on a hosted copy. */
function stripPwaTags() {
  return {
    name: 'capwaktu:strip-pwa-tags',
    transformIndexHtml: (html) => html.replace(/^.*data-pwa.*\n/gm, '')
  };
}

/* Writes dist/app/sw.js with the exact list of built files, so the app opens offline. */
function serviceWorker() {
  return {
    name: 'capwaktu:service-worker',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      const hash = createHash('sha1');
      const built = Object.values(bundle).map((f) => {
        hash.update(f.fileName).update(f.type === 'chunk' ? f.code : f.source);
        return f.fileName;
      });
      const files = [...new Set(['index.html', ...built, ...listFiles('public')])].filter((f) => !f.endsWith('.map'));
      const source = readFileSync('src/pwa/sw-template.js', 'utf8')
        .replace('__VERSION__', hash.digest('hex').slice(0, 10))
        .replace('__PRECACHE__', JSON.stringify(['./', ...files.map((f) => './' + f)]));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    }
  };
}
function listFiles(dir, root = dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? listFiles(p, root) : [relative(root, p).split('\\').join('/')];
  });
}
