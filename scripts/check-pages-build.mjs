import { readFile, readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const outputRoot = join(root, 'dist-pages');
const pagesUrl = 'https://ales27pm.github.io/s-turner';
const content = JSON.parse(await readFile(join(root, 'data', 'official-content.json'), 'utf8'));

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function listHtmlFiles(directory, relative = '') {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const childRelative = join(relative, entry.name);
    if (entry.isDirectory()) files.push(...await listHtmlFiles(join(directory, entry.name), childRelative));
    else if (entry.name.endsWith('.html')) files.push(childRelative);
  }
  return files.sort();
}

const expectedHtml = [
  'index.html',
  '404.html',
  join('modeles', 'index.html'),
  join('prix-maison-usinee-quebec', 'index.html'),
  join('realisations', 'index.html'),
  ...content.models.map(model => join('modeles', model.id, 'index.html')),
].sort();
const actualHtml = await listHtmlFiles(outputRoot);
assert(JSON.stringify(actualHtml) === JSON.stringify(expectedHtml), `Unexpected HTML tree. Expected ${expectedHtml.length} pages, received ${actualHtml.length}.`);

async function assertOutputTarget(urlPath, sourceFile) {
  if (!urlPath.startsWith('/s-turner/') || urlPath.includes('${')) return;
  const relative = decodeURIComponent(urlPath.slice('/s-turner/'.length).split(/[?#]/, 1)[0]);
  const candidate = join(outputRoot, relative || 'index.html');
  try {
    const target = await stat(candidate);
    if (target.isDirectory()) await stat(join(candidate, 'index.html'));
  } catch {
    throw new Error(`${sourceFile} links to missing static output: ${urlPath}`);
  }
}

for (const relativePath of actualHtml) {
  const html = await readFile(join(outputRoot, relativePath), 'utf8');
  assert(/<meta\s+name=["']robots["']\s+content=["']noindex, nofollow["']/i.test(html), `${relativePath} must be noindex, nofollow.`);
  assert(html.includes('Démonstration 27PM'), `${relativePath} must expose the demo notice.`);
  assert(!/\.ts\.net/i.test(html), `${relativePath} must not expose a Tailscale URL.`);
  assert(!/\/api\//i.test(html), `${relativePath} must not call a server API.`);
  for (const match of html.matchAll(/(?:href|src|action)=["'](\/(?!\/)[^"']*)/gi)) {
    assert(match[1].startsWith('/s-turner/'), `${relativePath} contains a link outside the project path: ${match[1]}`);
  }
  for (const match of html.matchAll(/["'`](\/[a-z0-9][^"'`\s<]*)/gi)) {
    assert(match[1].startsWith('/s-turner/'), `${relativePath} contains a JavaScript URL outside the project path: ${match[1]}`);
  }
  const localTargets = new Set([
    ...[...html.matchAll(/(?:href|src|action)=["'](\/s-turner\/[^"']*)/gi)].map(match => match[1]),
    ...[...html.matchAll(/url\(["']?(\/s-turner\/[^"')]+)/gi)].map(match => match[1]),
  ]);
  for (const target of localTargets) await assertOutputTarget(target, relativePath);
  for (const match of html.matchAll(/https:\/\/ales27pm\.github\.io[^\s"'<)]*/g)) {
    assert(match[0].startsWith(`${pagesUrl}/`), `${relativePath} escapes the /s-turner/ project path: ${match[0]}`);
  }
  const canonical = html.match(/<link\s+rel=["']canonical["']\s+href=["']([^"']+)/i)?.[1];
  assert(canonical?.startsWith(`${pagesUrl}/`), `${relativePath} has an invalid canonical URL: ${canonical || 'missing'}`);
}

const home = await readFile(join(outputRoot, 'index.html'), 'utf8');
assert(home.includes(`const staticDemo = true;`), 'Homepage must use the static demonstration form mode.');
assert(home.includes('Mode démonstration : aucune donnée n’a été envoyée.'), 'Homepage must explain that form data is not transmitted.');
assert(home.includes(`${content.models.length} modèles`), `Homepage must expose the complete ${content.models.length}-model catalogue.`);

const catalog = await readFile(join(outputRoot, 'modeles', 'index.html'), 'utf8');
for (const model of content.models) {
  assert(catalog.includes(`${pagesUrl}/modeles/${model.id}/`), `Catalogue is missing the ${model.name} model link.`);
}

for (const required of ['.nojekyll', 'robots.txt', 'favicon.ico', 'favicon-32x32.png', 'apple-touch-icon.png', join('public', 'images', 'brand-materials.avif')]) {
  await readFile(join(outputRoot, required));
}

console.log(`GitHub Pages build verified: ${actualHtml.length} HTML pages, ${content.models.length} model sheets, no API or Tailscale dependency.`);
