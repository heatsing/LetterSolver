#!/usr/bin/env node
// Only list canonical HTML pages that exist and permit indexing.
import { globSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { checkDate, contentKey, verifiedDate } from './sitemap-history.mjs';

const [distDir = 'dist', action, date, pathsFile] = process.argv.slice(2);
const dist = resolve(import.meta.dirname, '..', distDir);
const site = 'https://lettersolver.net';
const ns = 'http://www.sitemaps.org/schemas/sitemap/0.9';
const historyFile = resolve(import.meta.dirname, '../data/sitemap-history.json');
const history = JSON.parse(readFileSync(historyFile, 'utf8'));
const pages = new Map();

for (const file of globSync('**/index.html', { cwd: dist })) {
  const html = readFileSync(resolve(dist, file), 'utf8');
  const head = html.split('</head>', 1)[0];
  if (/<meta name="(?:robots|googlebot)" content="[^"]*\bnoindex\b/i.test(head)) continue;
  const path = '/' + file.replaceAll('\\', '/').slice(0, -'index.html'.length);
  if (!head.includes(`<link rel="canonical" href="${site}${path}"`)) {
    throw new Error(`Missing or conflicting canonical for ${path}`);
  }
  pages.set(path, contentKey(html));
}

if (!pages.size || pages.size > 50_000) {
  throw new Error(`Expected 1 to 50,000 URLs for sitemap.xml, found ${pages.size}`);
}
if (action) {
  if (action !== '--record' || !pathsFile) throw new Error('Usage: node scripts/ensure-sitemap.mjs dist --record YYYY-MM-DD paths.txt');
  checkDate(date);
  const paths = readFileSync(pathsFile, 'utf8').split(/\r?\n/).map(p => p.trim()).filter(Boolean);
  if (!paths.length) throw new Error('Empty list of reviewed paths');
  for (const path of new Set(paths)) {
    if (!pages.has(path)) throw new Error('Not an indexable path in this build: ' + path);
    const key = pages.get(path);
    if (verifiedDate(history[path], key)) continue;
    if (history[path]?.[0] > date) throw new Error('Cannot backdate ' + path);
    history[path] = [date, key];
  }
  const entries = Object.keys(history).sort().map(path => `  ${JSON.stringify(path)}: ${JSON.stringify(history[path])}`);
  writeFileSync(historyFile, '{\n' + entries.join(',\n') + '\n}\n');
}

function writeXml(file, tag, lines) {
  writeFileSync(resolve(dist, file), [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<${tag} xmlns="${ns}">`, ...lines, `</${tag}>`, '',
  ].join('\n'));
}

let dated = 0;
const changed = [];
writeXml('sitemap.xml', 'urlset', [...pages.keys()].sort().map(path => {
  const lastmod = verifiedDate(history[path], pages.get(path));
  if (lastmod) dated++;
  else if (history[path]) changed.push(path);
  const escaped = (site + path).replaceAll('&', '&amp;');
  return `  <url><loc>${escaped}</loc>${lastmod ? '<lastmod>' + lastmod + '</lastmod>' : ''}</url>`;
}));
writeXml('sitemap-index.xml', 'sitemapindex', [
  `  <sitemap><loc>${site}/sitemap.xml</loc></sitemap>`,
]);
console.log(`Wrote sitemap.xml with ${pages.size} canonical URLs and ${dated} verified dates.`);
if (changed.length) console.warn('Omitted stale dates for ' + changed.length + ' changed pages. Review: ' + changed.slice(0, 5).join(', '));
