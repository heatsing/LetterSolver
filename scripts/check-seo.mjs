#!/usr/bin/env node
// Run after the production build: node scripts/check-seo.mjs [distDir]
import { globSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { getLengthPath, lengthDirectory } from '../src/lib/length-slugs.ts';
import { combinations } from '../src/lib/combinations.ts';

const dist = resolve(import.meta.dirname, '..', process.argv[2] || 'dist');
const site = 'https://lettersolver.net';
const read = file => readFileSync(resolve(dist, file), 'utf8');
const errors = new Set();
const fail = message => errors.add(message);
const pages = new Map();
const excluded = new Set(['/component-library/', '/ui-components/']);
const hubs = new Map();
const titles = new Map();
const descriptions = new Map();
function unique(seen, value, page, label) {
  if (!value?.trim()) fail(`${page} missing ${label}`);
  else if (seen.has(value)) fail(`${page} shares ${label} with ${seen.get(value)}`);
  else seen.set(value, page);
}

// Derive coverage from the dictionary shipped with this exact build.
for (let n = 2; n <= 10; n++) {
  const words = JSON.parse(read(`data/words_${n}.json`));
  if (!words.length) fail(`Empty dictionary for length ${n}`);
  const starts = new Set(words.map(w => w[0]));
  const ends = new Set(words.map(w => w.at(-1)));
  const contains = new Set(words.join(''));
  const hub = getLengthPath(n);
  const targets = new Set();
  for (const letter of 'abcdefghijklmnopqrstuvwxyz') {
    for (const [suffix, letters] of [['starting-with/', starts], ['ending-with/', ends], ['with-', contains]]) {
      const path = `/${n}-letter-words-${suffix}${letter}/`;
      if (letters.has(letter)) targets.add(path);
      else excluded.add(path);
    }
  }
  hubs.set(hub, targets);
}
hubs.set('/', new Set([
  ...Array.from('bcps', letter => `/5-letter-words-starting-with/${letter}/`),
  ...Array.from('aegou', letter => `/5-letter-words-with-${letter}/`),
  ...Array.from('enry', letter => `/5-letter-words-ending-with/${letter}/`),
]));

hubs.set('/words-by-length/', new Set(lengthDirectory.map(getLengthPath)));
for (const { path } of combinations) {
  hubs.get('/').add(path);
  hubs.get(getLengthPath(5)).add(path);
}

// Read only static tags emitted by Astro, ignoring snippets embedded in scripts.
let maxBytes = 0;
for (const file of globSync('**/index.html', { cwd: dist })) {
  const path = '/' + file.replaceAll('\\', '/').slice(0, -'index.html'.length);
  const html = read(file);
  const bytes = Buffer.byteLength(html);
  maxBytes = Math.max(maxBytes, bytes);
  if (bytes > 2 * 1024 * 1024) fail(`${path} exceeds 2 MiB (${bytes} bytes)`);
  const markup = html.replace(/<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '');
  const links = new Set();
  const isIndexable = !excluded.has(path);
  if (isIndexable) {
    unique(titles, markup.match(/<title>([^<]*)<\/title>/i)?.[1], path, 'title');
    unique(descriptions, markup.match(/<meta name="description" content="([^"]*)"/i)?.[1], path, 'description');
    if ((markup.match(/<h1\b/gi) || []).length !== 1) fail(`${path} expected one H1`);
  }
  const canonical = [], og = [], robots = [], googlebot = [];
  for (const [, tag, raw] of markup.matchAll(/<(link|meta|a)\s+([^>]+)>/gi)) {
    const attrs = Object.fromEntries(Array.from(raw.matchAll(/(?:^|\s)([\w-]+)=(["'])(.*?)\2/gs), m => [m[1], m[3]]));
    if (tag === 'link' && attrs.rel === 'canonical') canonical.push(attrs.href);
    if (tag === 'meta' && attrs.property === 'og:url') og.push(attrs.content);
    if (tag === 'meta' && attrs.name === 'robots') robots.push(attrs.content);
    if (tag === 'meta' && attrs.name === 'googlebot') googlebot.push(attrs.content);
    if (tag !== 'a' || attrs.href == null || attrs.href.startsWith('#')) continue;
    const url = URL.parse(attrs.href.replaceAll('&amp;', '&'), site + path);
    if (!url) { fail(`${path} invalid URL: ${attrs.href}`); continue; }
    if (!['lettersolver.net', 'www.lettersolver.net'].includes(url.hostname)) continue;
    if (url.origin !== site || url.searchParams.has('q')) fail(`${path} noncanonical link: ${attrs.href}`);
    if (!/\.[\w-]+$/.test(url.pathname)) links.add(url.pathname);
  }
  for (const [label, values] of [['canonical', canonical], ['og:url', og]]) {
    if (values.length !== 1 || values[0] !== site + path) fail(`${path} invalid ${label}: ${values}`);
  }
  const directive = excluded.has(path) ? 'noindex' : 'index';
  const wrongDirective = value => value?.match(/\b(?:noindex|index)\b/i)?.[0].toLowerCase() !== directive;
  if (robots.length !== 1 || [...robots, ...googlebot].some(wrongDirective)) {
    fail(`${path} expected ${directive}, got robots=${robots}, googlebot=${googlebot}`);
  }
  pages.set(path, links);
}

for (const [path, links] of pages) {
  for (const target of links) {
    if (!target.endsWith('/') || !pages.has(target)) fail(`${path} links to noncanonical or missing ${target}`);
  }
}
// Do not depend on JavaScript, the sitemap, or a noindex page for discovery.
const reachable = new Set(['/']);
for (const path of reachable) {
  for (const link of pages.get(path) || []) {
    if (excluded.has(link)) fail(`${path} links to excluded ${link}`);
    else reachable.add(link);
  }
}
for (const path of pages.keys()) {
  if (!excluded.has(path) && !reachable.has(path)) fail(`Orphan page: ${path}`);
}
for (const [hub, targets] of hubs) {
  for (const target of targets) {
    if (!pages.get(hub)?.has(target)) fail(`${hub} missing direct link to ${target}`);
  }
}
for (const path of excluded) {
  if (!pages.has(path)) fail(`Missing retained noindex page: ${path}`);
}

function sitemap(file, index = false) {
  const xml = read(file);
  const locs = Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g), m => m[1].trim());
  if (!xml.includes(index ? '<sitemapindex' : '<urlset') || !locs.length) fail(`${file} missing sitemap data`);
  return locs;
}
const expected = new Set([...pages.keys()].filter(path => !excluded.has(path)).map(path => site + path));
const indexed = sitemap('sitemap-index.xml', true).flatMap(loc => {
  if (!/^https:\/\/lettersolver\.net\/sitemap(?:-\d+)?\.xml$/.test(loc)) {
    fail(`Invalid sitemap location: ${loc}`);
    return [];
  }
  return sitemap(new URL(loc).pathname.slice(1));
});
for (const [file, urls] of [['sitemap.xml', sitemap('sitemap.xml')], ['sitemap-index.xml', indexed]]) {
  const found = new Set(urls);
  if (found.size !== urls.length) fail(`${file} contains duplicate URLs`);
  for (const url of found.difference(expected)) fail(`${file} unexpected URL: ${url}`);
  for (const url of expected.difference(found)) fail(`${file} missing URL: ${url}`);
}

console.log(`SEO: ${pages.size} pages, ${expected.size} indexable, ${excluded.size} excluded, largest HTML ${maxBytes} bytes.`);
if (errors.size) {
  console.error(`${errors.size} SEO issue(s):\n${[...errors].slice(0, 25).join('\n')}`);
  process.exitCode = 1;
}
