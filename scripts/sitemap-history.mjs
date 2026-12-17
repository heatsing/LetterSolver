import { createHash } from 'node:crypto';

// Track the content a visitor sees, links, and SEO fields. A rebuild can change
// Astro asset hashes, component UIDs, ads and footer years without changing a page.
export function contentKey(html) {
  const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1];
  if (!main) throw new Error('Cannot fingerprint a page without <main>');
  const body = main.replace(/<!--[\s\S]*?-->|<(script|style|svg)\b[^>]*>[\s\S]*?<\/\1>/gi, '');
  const title = html.match(/<title>([^<]*)<\/title>/i)?.[1];
  const description = html.match(/<meta name="description" content="([^"]*)"/i)?.[1];
  const text = body.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const links = Array.from(body.matchAll(/<a\b[^>]*\shref="([^"]*)"/gi), match => match[1]);
  const content = JSON.stringify([title, description, text, links]);
  return createHash('sha256').update(content).digest('base64url').slice(0, 22);
}

export function checkDate(date) {
  const iso = /^\d{4}-\d{2}-\d{2}$/.test(date) && Date.parse(date + 'T00:00:00Z');
  if (!Number.isFinite(iso) || new Date(iso).toISOString().slice(0, 10) !== date || iso > Date.now()) {
    throw new Error('Expected a real, non-future UTC date (YYYY-MM-DD)');
  }
}

// Records are explicitly reviewed release dates. Never use filesystem times or
// today's date as a fallback on a fresh Netlify checkout.
export function verifiedDate(record, fingerprint) {
  if (!record || record[1] !== fingerprint) return null;
  checkDate(record[0]);
  return record[0];
}
