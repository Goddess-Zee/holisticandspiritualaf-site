// Sends old .html addresses to the clean ones: /about.html -> /about, /index.html -> /
// This is an edge function, not a _redirects rule, because Netlify serves /about from
// about.html, so a forced redirect rule could loop. Here only the address the visitor
// asked for is checked, and the clean address never matches.
export default (request: Request) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') return;
  const url = new URL(request.url);
  if (!url.pathname.endsWith('.html')) return;
  url.pathname = url.pathname.replace(/\.html$/, '').replace(/\/index$/, '/');
  return new Response(null, { status: 301, headers: { Location: url.href } });
};

export const config = { path: '/*.html' };
