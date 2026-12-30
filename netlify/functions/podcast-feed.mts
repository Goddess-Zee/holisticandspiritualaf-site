// Live podcast episodes for the website, straight from the Podbean feed.
// The Podcast page and the homepage call /api/podcast in the browser, so a new
// episode (and a new show cover) shows up within about 30 minutes of going live
// on Podbean — no rebuild needed. Netlify's CDN caches the answer so Podbean is
// asked at most about twice an hour.
import { fetchFeed, parseFeed, feedArtwork } from '../../src/lib/podcast';

export default async () => {
  try {
    const episodes = parseFeed(await fetchFeed());
    if (!episodes.length) throw new Error('Feed had no items');
    return new Response(JSON.stringify({ artwork: feedArtwork(), episodes }), {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, max-age=300',
        'Netlify-CDN-Cache-Control': 'public, durable, s-maxage=1800, stale-while-revalidate=86400',
      },
    });
  } catch (err) {
    console.warn('[podcast-feed] Podbean feed unavailable:', (err as Error).message);
    return new Response(JSON.stringify({ error: 'feed unavailable' }), {
      status: 502,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }
};

export const config = { path: '/api/podcast' };
