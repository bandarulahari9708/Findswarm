/**
 * Resolves relative or localhost upload URLs against the active request origin
 * so static assets work identically on localhost and Vercel production.
 */

export function getRequestBaseUrl(req) {
  const proto = req.headers['x-forwarded-proto']?.split(',')[0] || req.protocol || 'http';
  const host = req.headers['x-forwarded-host']?.split(',')[0] || req.get('host');
  return `${proto}://${host}`;
}

export function rewriteUploadUrl(url, baseUrl) {
  if (!url || !baseUrl) return url;
  return url.replace(/^http:\/\/localhost:5000\/uploads\//, `${baseUrl}/uploads/`);
}

export function withResolvedUrls(state, baseUrl) {
  return {
    ...state,
    lostItems: state.lostItems.map((i) => ({ ...i, imageUrl: rewriteUploadUrl(i.imageUrl, baseUrl) })),
    foundItems: state.foundItems.map((i) => ({ ...i, imageUrl: rewriteUploadUrl(i.imageUrl, baseUrl) })),
    matches: state.matches.map((m) => ({
      ...m,
      lostImageUrl: rewriteUploadUrl(m.lostImageUrl, baseUrl),
      foundImageUrl: rewriteUploadUrl(m.foundImageUrl, baseUrl),
    })),
  };
}
