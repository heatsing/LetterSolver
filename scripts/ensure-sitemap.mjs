#!/usr/bin/env node
// Only include canonical HTML pages that were actually rendered and permit indexing.
// Do not claim every document was updated whenever Netlify rebuilds the site.
import { globSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const dist = resolve(import.meta.dirname, '..', process.argv[2] || 'dist');
const site = 'https://lettersolver.net';
const ns = 'http://www.sitemaps.org/schemas/sitemap/0.9';
const urls = [];

for (const file of globSync('**/index.html', { cwd: dist })) {
  const head = readFileSync(resolve(dist, file), 'utf8').split('</head>', 1)[0];
  if (/<meta name="(?:robots|googlebot)" content="[^"]*\bnoindex\b/i.test(head)) continue;
  const url = site + '/' + file.replaceAll('\\', '/').slice(0, -'index.html'.length);
  if (!head.includes(`<link rel="canonical" href="${url}"`)) {
    throw new Error(`Missing or conflicting canonical for ${url}`);
  }
  urls.push(url);
}

if (!urls.length || urls.length > 50_000) {
  throw new Error(`Expected 1 to 50,000 URLs for sitemap.xml, found ${urls.length}`);
}
function writeXml(file, tag, lines) {
  writeFileSync(resolve(dist, file), [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<${tag} xmlns="${ns}">`, ...lines, `</${tag}>`, '',
  ].join('\n'));
}

writeXml('sitemap.xml', 'urlset', urls.sort().map(url =>
  `  <url><loc>${url.replaceAll('&', '&amp;')}</loc></url>`
));
writeXml('sitemap-index.xml', 'sitemapindex', [
  `  <sitemap><loc>${site}/sitemap.xml</loc></sitemap>`,
]);
console.log(`Wrote sitemap.xml with ${urls.length} canonical URLs.`);
