import { copyFile, cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  renderCatalogPage,
  renderModelPage,
  renderPriceGuidePage,
  renderRealizationsPage,
} from '../lib/seo-pages.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const outputRoot = resolve(root, 'dist-pages');
const pagesOrigin = 'https://ales27pm.github.io';
const pagesPath = '/s-turner';
const pagesUrl = `${pagesOrigin}${pagesPath}`;

process.env.TURNER_PUBLIC_ORIGIN = pagesOrigin;
process.env.TURNER_INDEXABLE = 'false';
process.env.TURNER_PREVIEW = 'true';
process.env.TURNER_FALLBACK_ONLY = 'false';

const { officialContent, renderApp } = await import('../server.mjs');

const demoNotice = `<aside class="turner-demo-notice" aria-label="Statut du site"><strong>Démonstration 27PM</strong><span>Concept de site non encore déployé sur le domaine officiel de Maisons S. Turner. Le formulaire ne transmet aucune donnée.</span></aside>`;
const demoCss = `<style>
.turner-demo-notice{position:relative;z-index:1000;display:flex;align-items:center;justify-content:center;gap:.65rem;min-height:42px;padding:9px 18px;color:#fff;background:#8f3f28;font:700 13px/1.35 Inter,ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;text-align:center}.turner-demo-notice strong{font-weight:900;letter-spacing:.04em;text-transform:uppercase}.turner-demo-notice span{font-weight:600}@media(max-width:640px){.turner-demo-notice{align-items:flex-start;flex-direction:column;gap:2px;text-align:left}}
</style>`;

function prefixPagesUrls(html) {
  return String(html)
    .replaceAll(`${pagesOrigin}/`, `${pagesUrl}/`)
    .replace(/(["'`])\/(?=[a-z0-9?#])/gi, `$1${pagesPath}/`)
    .replace(/(["'`])\/\1/g, `$1${pagesPath}/$1`)
    .replace(/(["'`])\.\/(?=[a-z0-9])/gi, `$1${pagesPath}/`)
    .replace(/url\((['"]?)\.\//gi, `url($1${pagesPath}/`);
}

function prepareHtml(html) {
  const prefixed = prefixPagesUrls(html);
  if (!/<meta\s+name=["']robots["']\s+content=["']noindex, nofollow["']/i.test(prefixed)) {
    throw new Error('Static preview HTML must contain noindex, nofollow.');
  }
  return prefixed
    .replace('</head>', `${demoCss}</head>`)
    .replace(/<body([^>]*)>/i, `<body$1>${demoNotice}`);
}

async function writeText(relativePath, contents) {
  const target = join(outputRoot, relativePath);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, contents, 'utf8');
}

async function writePage(route, html) {
  const relativePath = route ? join(route, 'index.html') : 'index.html';
  await writeText(relativePath, prepareHtml(html));
}

if (basename(outputRoot) !== 'dist-pages' || dirname(outputRoot) !== resolve(root)) {
  throw new Error(`Refusing to replace unexpected output path: ${outputRoot}`);
}
await rm(outputRoot, { recursive: true, force: true });
await mkdir(outputRoot, { recursive: true });

await writePage('', await renderApp(false, { staticDemo: true }));
await writePage('modeles', renderCatalogPage({ content: officialContent, publicOrigin: pagesOrigin, indexable: false }));
await writePage('prix-maison-usinee-quebec', renderPriceGuidePage({ content: officialContent, publicOrigin: pagesOrigin, indexable: false }));
await writePage('realisations', renderRealizationsPage({ content: officialContent, publicOrigin: pagesOrigin }));

for (const model of officialContent.models) {
  await writePage(join('modeles', model.id), renderModelPage({ model, content: officialContent, publicOrigin: pagesOrigin, indexable: false }));
}

const notFound = `<!doctype html><html lang="fr-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow"><link rel="canonical" href="${pagesOrigin}/"><title>Page introuvable | Démonstration Maisons S. Turner</title><style>:root{color-scheme:light;font-family:Inter,ui-sans-serif,system-ui,sans-serif}body{margin:0;color:#101820;background:#f6f5f1}main{display:grid;min-height:calc(100vh - 42px);place-items:center;padding:32px}.card{width:min(620px,100%);padding:38px;background:#fff;border-top:5px solid #b45c3b;box-shadow:0 18px 50px rgba(10,47,67,.12)}h1{margin:0;color:#0a2f43;font:700 clamp(2.2rem,8vw,4.5rem)/1 Georgia,serif}p{font-size:1.05rem;line-height:1.6}a{display:inline-flex;min-height:48px;align-items:center;padding:0 18px;color:#fff;background:#0a2f43;font-weight:800;text-decoration:none}</style></head><body><main><div class="card"><h1>Page introuvable.</h1><p>Cette adresse ne fait pas partie de la démonstration Turner.</p><a href="${pagesOrigin}/">Retour à la démonstration</a></div></main></body></html>`;
await writeText('404.html', prepareHtml(notFound));
await writeText('.nojekyll', '');
await writeText('robots.txt', 'User-agent: *\nAllow: /\n');

for (const asset of ['favicon.ico', 'favicon-32x32.png', 'apple-touch-icon.png']) {
  await copyFile(join(root, asset), join(outputRoot, asset));
}
await cp(join(root, 'public'), join(outputRoot, 'public'), { recursive: true });

async function countFiles(directory) {
  let count = 0;
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    count += entry.isDirectory() ? await countFiles(join(directory, entry.name)) : 1;
  }
  return count;
}

console.log(`GitHub Pages preview exported: ${officialContent.models.length} models, ${await countFiles(outputRoot)} files -> ${outputRoot}`);
