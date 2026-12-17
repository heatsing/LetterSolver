const BASE = 'https://lettersolver.net';

export interface PageMeta {
  title: string;
  description: string;
  canonical: string;
  noindex?: boolean;
  ogType?: 'website' | 'article';
  ogImage?: string;
  twitterCard?: 'summary' | 'summary_large_image';
  twitterSite?: string;
  noTitleSuffix?: boolean;
}

export function getMeta(
  path: string,
  title: string,
  description: string,
  options?: {
    noindex?: boolean;
    ogType?: 'website' | 'article';
    ogImage?: string;
    twitterCard?: 'summary' | 'summary_large_image';
    twitterSite?: string;
    noTitleSuffix?: boolean;
  }
): PageMeta {
  // Netlify serves each public HTML page at its directory URL.
  const pathname = new URL(path, BASE).pathname.replace(/\/+$/, '');
  const canonical = `${BASE}${pathname}/`;
  return {
    title,
    description,
    canonical,
    noindex: options?.noindex,
    ogType: options?.ogType,
    ogImage: options?.ogImage,
    twitterCard: options?.twitterCard,
    twitterSite: options?.twitterSite,
    noTitleSuffix: options?.noTitleSuffix,
  };
}

export const DEFAULT_TITLE = 'Word Finder – Unscramble Letters & Find Words | Letter Solver';
export const DEFAULT_DESCRIPTION =
  'Find words with your letters, blanks or a known pattern. Compare English word lists, narrow Wordle guesses and check base Scrabble tile points for free.';
