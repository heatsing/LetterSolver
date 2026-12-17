import src from '../../public/site-logo.png';

// Size for the widest placement (footer) and reuse the same URL at each pixel density.
export const siteLogo = {
  src,
  alt: 'Letter Solver',
  width: 240,
  densities: [1, 2],
  format: 'webp' as const,
  quality: 90,
};
