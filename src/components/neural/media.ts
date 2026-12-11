/**
 * The NEURAL footage, served from the Motionsites CDN exactly as the specification requires
 * (remote URLs, never downloaded or proxied). Allowed by the CSP's img-src and media-src.
 * Used only on public pages: the workspace shows no video.
 */
export const NEURAL_VIDEO =
  'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260912_104303_0c6d60b2-9353-408e-9449-585108a22fb5.mp4';
export const NEURAL_POSTER =
  'https://d2ol7oe51mr4n9.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/130837c4-0244-4f37-9c61-8d801d93fd29.jpg';

// React sets `muted` only as a property, so server HTML would lack the attribute iOS needs to
// autoplay. Rendering the element as markup keeps it.
export const neuralVideoMarkup = (className = 'art') =>
  `<video class="${className}" autoplay muted loop playsinline preload="auto" aria-hidden="true" poster="${NEURAL_POSTER}" src="${NEURAL_VIDEO}"></video>`;
