/*
 * Turns the Vite output in dist/artifact into one page that Claude can host as an artifact:
 * CSS and JS are inlined, and the document wrapper is removed because Claude adds its own.
 * Output: dist/capwaktu-artifact.html
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = 'dist/artifact';
let html = readFileSync(join(dir, 'index.html'), 'utf8');

const read = (href) => readFileSync(join(dir, href.replace(/^\.\//, '')), 'utf8');
const styles = [];
const scripts = [];
html = html.replace(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>\s*/g, (_, href) => { styles.push(read(href)); return ''; });
html = html.replace(/<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>\s*/g, (_, src) => { scripts.push(read(src)); return ''; });

const pick = (re) => (html.match(re) || [''])[0];
const title = pick(/<title>[\s\S]*?<\/title>/);
const claudeMeta = pick(/<meta name="claude:[^>]*>/);
const body = (html.match(/<body[^>]*>([\s\S]*)<\/body>/) || ['', ''])[1].trim();
const safe = (code) => code.replace(/<\/script/gi, '<\\/script');

const page = [
  title,
  claudeMeta,
  `<style>\n${styles.join('\n')}\n</style>`,
  body,
  ...scripts.map((code) => `<script type="module">\n${safe(code)}\n</script>`)
].filter(Boolean).join('\n');

writeFileSync('dist/capwaktu-artifact.html', page + '\n');
console.log(`dist/capwaktu-artifact.html  ${(page.length / 1024).toFixed(0)} KB`);
