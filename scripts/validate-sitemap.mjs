#!/usr/bin/env node
// Usage: node scripts/validate-sitemap.mjs [baseUrl] [--dist dist]
import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { checkDate } from './sitemap-history.mjs';

const DEFAULT_BASE = 'http://localhost:4321';
const INDEX = 'sitemap-index.xml';
const LIST = 'sitemap.xml';
const SITE = 'https://lettersolver.net/';
const NS = 'http://www.sitemaps.org/schemas/sitemap/0.9';
const MIN_URLS = 10;

// Accept only the XML subset emitted by ensure-sitemap.mjs. Consume each
// complete entry at the current offset, so stray markup cannot be skipped.
function parseSitemap(file, text) {
  const index = file === INDEX;
  const root = index ? 'sitemapindex' : 'urlset';
  const tag = index ? 'sitemap' : 'url';
  const header = /^<\?xml version="1\.0"(?: encoding="(?:UTF-8|utf-8)")?\?>\s*/.exec(text);
  if (!header) throw new Error(file + ': invalid XML declaration');
  const open = '<' + root + ' xmlns="' + NS + '">';
  const close = '</' + root + '>';
  const xml = text.slice(header[0].length).trimEnd();
  if (!xml.startsWith(open) || !xml.endsWith(close)) {
    throw new Error(file + ': invalid namespace or root');
  }
  const body = xml.slice(open.length, -close.length).trim();
  const entry = /<(url|sitemap)>\s*<loc>([^<>]+)<\/loc>\s*(?:<lastmod>([^<>]+)<\/lastmod>\s*)?<\/\1>\s*/y;
  const entries = new Map();
  while (entry.lastIndex < body.length) {
    const offset = entry.lastIndex;
    const match = entry.exec(body);
    if (!match || match[1] !== tag) throw new Error(file + ': malformed entry at offset ' + offset);
    const [, , loc, date] = match;
    // The production index points directly at the URL set. Page slugs are
    // lowercase directory paths, with no escapes, fragments or search terms.
    const canonical = index ? loc === SITE + LIST :
      loc.startsWith(SITE) && /^(?:[a-z0-9]+(?:-[a-z0-9]+)*\/)*$/.test(loc.slice(SITE.length));
    if (!canonical) throw new Error(file + ': noncanonical location ' + loc);
    if (entries.has(loc)) throw new Error(file + ': duplicate location ' + loc);
    if (date !== undefined) {
      try { checkDate(date); }
      catch (error) { throw new Error(file + ': invalid lastmod for ' + loc + '. ' + error.message); }
    }
    entries.set(loc, date);
  }
  if (index ? entries.size !== 1 : entries.size < MIN_URLS || entries.size > 50_000) {
    throw new Error(file + ': unexpected entry count ' + entries.size);
  }
  return entries;
}

async function checkFile(base, file, dist, request) {
  const url = new URL(file, base);
  const response = await request(url, {
    redirect: 'manual',
    headers: { Accept: 'application/xml, text/xml' },
    signal: AbortSignal.timeout(15_000),
  });
  if (response.status !== 200 || response.redirected) {
    throw new Error(url + ': expected a direct 200, got ' + response.status);
  }
  const type = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  if (type !== 'application/xml' && type !== 'text/xml') throw new Error(url + ': invalid Content-Type ' + type);
  const entries = parseSitemap(file, await response.text());
  if (dist) {
    const local = parseSitemap(file, await readFile(join(dist, file), 'utf8'));
    for (const [loc, date] of local) {
      if (!entries.has(loc)) throw new Error(file + ': missing deployed location ' + loc);
      if (entries.get(loc) !== date) throw new Error(file + ': lastmod differs from dist for ' + loc);
    }
    if (entries.size !== local.size) throw new Error(file + ': extra deployed locations compared with dist');
  }
  return entries.size;
}

export async function validateSitemap(baseUrl = DEFAULT_BASE, { dist, request = fetch } = {}) {
  const base = new URL(baseUrl);
  if (!['http:', 'https:'].includes(base.protocol) || base.username || base.password || base.search || base.hash) {
    throw new Error('Expected an HTTP(S) base URL without credentials, query or fragment');
  }
  if (!base.pathname.endsWith('/')) base.pathname += '/';
  // Always fetch both files from the deployment under test. The canonical
  // production URL inside a preview index is data, never a fetch target.
  await checkFile(base, INDEX, dist, request);
  return checkFile(base, LIST, dist, request);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  try {
    const { positionals, values } = parseArgs({ allowPositionals: true, options: { dist: { type: 'string' } } });
    if (positionals.length > 1 || values.dist === '') throw new Error('Usage: validate-sitemap.mjs [baseUrl] [--dist dist]');
    const base = positionals[0] ?? DEFAULT_BASE;
    const total = await validateSitemap(base, { dist: values.dist });
    console.log('Validation passed.', base, 'Total URLs:', total, values.dist ? '(matches ' + values.dist + ')' : '');
  } catch (error) {
    console.error('Validation FAILED:', error.message);
    process.exitCode = 1;
  }
}
