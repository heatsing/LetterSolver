import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { validateSitemap } from '../scripts/validate-sitemap.mjs';

const base = 'http://localhost:4321/preview';
const site = 'https://lettersolver.net/';
const header = '<?xml version="1.0" encoding="UTF-8"?>\n';
const ns = 'xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"';
const chunk = '<sitemap><loc>' + site + 'sitemap.xml</loc></sitemap>';
const index = header + '<sitemapindex ' + ns + '>' + chunk + '</sitemapindex>';
const pages = [site, ...Array.from({ length: 9 }, (_, i) => site + 'page-' + i + '/')];
const urlSet = urls => header + '<urlset ' + ns + '>\n' +
  urls.map(loc => '  <url><loc>' + loc + '</loc></url>').join('\n') + '\n</urlset>';
const list = urlSet(pages);
const dated = list.replace('</loc>', '</loc><lastmod>2024-02-29</lastmod>');

function preview({ indexXml = index, listXml = list, override = {} } = {}) {
  const seen = [];
  async function request(url, options) {
    assert.equal(options.redirect, 'manual');
    assert.ok(url.href.startsWith(base + '/'), 'Unexpected request to ' + url);
    seen.push(url.href);
    const file = url.pathname.split('/').at(-1);
    const isIndex = file === 'sitemap-index.xml';
    const type = isIndex ? 'application/xml; charset=utf-8' : 'text/xml';
    return new Response(isIndex ? indexXml : listXml, {
      headers: { 'Content-Type': type },
      ...override[file],
    });
  }
  return { seen, request };
}

test('a preview fetches both paths locally and accepts optional lastmod', async () => {
  const { request, seen } = preview({ listXml: dated });
  assert.equal(await validateSitemap(base, { request }), pages.length);
  assert.deepEqual(seen, [base + '/sitemap-index.xml', base + '/sitemap.xml']);
});

test('both endpoints must return direct 200 XML responses', async () => {
  for (const file of ['sitemap-index.xml', 'sitemap.xml']) {
    for (const status of [301, 404, 500]) {
      const override = { [file]: { status, headers: { Location: site + file } } };
      await assert.rejects(validateSitemap(base, preview({ override })), /direct 200/);
    }
    const override = { [file]: { headers: { 'Content-Type': 'text/html; charset=utf-8' } } };
    await assert.rejects(validateSitemap(base, preview({ override })), /Content-Type/);
  }
});

test('only the canonical index is accepted and rejected locations are never fetched', async () => {
  for (const indexXml of [list, index.replace(chunk, ''), index.replace(chunk, chunk + chunk),
    index.replace(site, 'https://wrong.test/'), index.replace('sitemap.xml', 'sitemap-0.xml')]) {
    const mock = preview({ indexXml });
    await assert.rejects(validateSitemap(base, mock), /sitemap-index\.xml/);
    assert.deepEqual(mock.seen, [base + '/sitemap-index.xml']);
  }
});

test('reject malformed XML, wrong namespaces, stray elements and impossible dates', async () => {
  for (const listXml of [
    header + '<html>' + list + '</html>', list.replace(ns, ''), list.replace('</urlset>', ''),
    list.replace('</url>', '</sitemap>'), list.replace('<url>', '<unexpected/><url>'),
    list.replace('</loc>', '</loc><loc>' + site + '</loc>'), list + '<!-- extra -->',
    dated.replace('2024-02-29', '2023-02-29'), dated.replace('2024-02-29', '17/12/2026'),
    dated.replace('2024-02-29', '9999-12-31'),
  ]) {
    await assert.rejects(validateSitemap(base, preview({ listXml })), /sitemap\.xml/);
  }
});

test('reject duplicate URLs, insufficient coverage and noncanonical page locations', async () => {
  await assert.rejects(validateSitemap(base, preview({ listXml: urlSet([...pages, site]) })), /duplicate/);
  await assert.rejects(validateSitemap(base, preview({ listXml: urlSet(pages.slice(1)) })), /entry count/);
  for (const loc of [
    '/page/', 'http://lettersolver.net/', 'https://lettersolver.net.wrong.test/', site + 'page',
    site + 'page/?q=abc', site + 'page/#fragment', site + 'one/../two/', site + 'two//',
  ]) {
    await assert.rejects(validateSitemap(base, preview({ listXml: urlSet([...pages, loc]) })), /noncanonical/);
  }
});

test('optional dist verification compares locations and dates independently of order', async t => {
  const dist = await mkdtemp(join(tmpdir(), 'lettersolver-sitemap-'));
  t.after(() => rm(dist, { recursive: true, force: true }));
  await writeFile(join(dist, 'sitemap-index.xml'), index);
  await writeFile(join(dist, 'sitemap.xml'), list);
  const check = listXml => validateSitemap(base + '/', { dist, ...preview({ listXml }) });
  assert.equal(await check(urlSet(pages.toReversed())), pages.length);
  await assert.rejects(check(list.replace('page-1/', 'other/')), /missing deployed/);
  await assert.rejects(check(urlSet([...pages, site + 'other/'])), /extra deployed/);
  await assert.rejects(check(dated), /lastmod differs/);
});
