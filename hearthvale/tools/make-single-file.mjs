// Bundles the production build (dist/) into one self-contained HTML file: dist/hearthvale.html.
// Useful for hosting the game as a single page. Run after `npm run build`.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist');
let html = readFileSync(join(dist, 'index.html'), 'utf8');
const css = [], js = [];
html = html.replace(/<link rel="stylesheet"[^>]*href="\.\/(assets\/[^"]+\.css)"[^>]*>/g, (_, f) => { css.push(readFileSync(join(dist, f), 'utf8')); return ''; });
html = html.replace(/<script type="module"[^>]*src="\.\/(assets\/[^"]+\.js)"[^>]*><\/script>/g, (_, f) => { js.push(readFileSync(join(dist, f), 'utf8')); return ''; });
for (const code of js) if (/<\/script/i.test(code)) throw new Error('bundle contains </script');
const head = html.match(/<head>([\s\S]*?)<\/head>/)[1]
  .replace(/<meta charset[^>]*>/i, '')
  .replace(/<meta name="viewport"[^>]*>/i, '');
const body = html.match(/<body>([\s\S]*?)<\/body>/)[1];
const out = `${head.trim()}
<style>${css.join('\n')}</style>
${body.trim()}
<script type="module">${js.join('\n')}</script>
`;
writeFileSync(join(dist, 'hearthvale.html'), out);
console.log(`wrote dist/hearthvale.html (${(out.length / 1024).toFixed(0)} KB)`);
