import { XMLParser } from 'fast-xml-parser';
import { podcast } from '../data/site';
import snapshot from '../data/episodes-snapshot.json';

export type Episode = {
  title: string;
  number?: number;
  date: string; // ISO
  link: string;
  audio?: string;
  image?: string;
  summary: string;
  seconds?: number;
};

const PODBEAN = 'https://holisticandspiritualaf.podbean.com';

// Snapshot of the feed (Oct 24, 2026) — used only if Podbean can't be reached at build time.
// Columns: title, episode number (0 = none), date, Podbean slug, duration in seconds.
const fallback: Episode[] = (snapshot as [string, number, string, string, number][]).map(([title, n, d, slug, s]) => ({
  title,
  number: n || undefined,
  date: `${d}T22:00:00Z`,
  link: `${PODBEAN}/e/${slug}/`,
  summary: '',
  seconds: s,
}));

let cache: Episode[] | null = null;
let showArtwork: string | undefined;

const strip = (html = '') =>
  String(html)
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#39;|&rsquo;/g, '’')
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();

const clip = (s: string, n: number) => (s.length <= n ? s : s.slice(0, s.lastIndexOf(' ', n)) + '…');

const toSeconds = (v: unknown): number | undefined => {
  if (v == null || v === '') return undefined;
  const parts = String(v).split(':').map(Number);
  if (parts.some(Number.isNaN)) return undefined;
  return parts.reduce((acc, p) => acc * 60 + p, 0);
};

export function parseFeed(xml: string): Episode[] {
  const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '', parseTagValue: false });
  const doc = parser.parse(xml);
  showArtwork = doc?.rss?.channel?.['itunes:image']?.href ?? doc?.rss?.channel?.image?.url;
  const items = ([] as any[]).concat(doc?.rss?.channel?.item ?? []);
  return items.map((it) => {
    const n = Number(it['itunes:episode']);
    return {
      title: strip(it.title),
      number: n > 0 ? n : undefined,
      date: new Date(it.pubDate).toISOString(),
      link: String(it.link || PODBEAN),
      audio: it.enclosure?.url,
      image: it['itunes:image']?.href,
      summary: clip(strip(it['itunes:summary'] || it.description), 300),
      seconds: toSeconds(it['itunes:duration']),
    };
  });
}

// Podbean can refuse or stall requests that don't look like a podcast app, so ask politely and try twice.
export async function fetchFeed(url = podcast.feedUrl, tries = 2): Promise<string> {
  let last: unknown;
  for (let i = 0; i < tries; i++) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 20000);
    try {
      const res = await fetch(url, {
        signal: ctrl.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; HolisticAndSpiritualAF-Site/1.0; +https://holisticandspiritualaf.com)',
          Accept: 'application/rss+xml, application/xml;q=0.9, */*;q=0.8',
        },
      });
      if (!res.ok) throw new Error(`Feed HTTP ${res.status}`);
      return await res.text();
    } catch (err) {
      last = err;
      if (i < tries - 1) await new Promise((r) => setTimeout(r, 2000));
    } finally {
      clearTimeout(t);
    }
  }
  throw last;
}

export async function getEpisodes(): Promise<Episode[]> {
  if (cache) return cache;
  try {
    cache = parseFeed(await fetchFeed());
    if (!cache.length) throw new Error('Feed had no items');
    console.log(`[podcast] Loaded ${cache.length} episodes from Podbean (newest: ${cache[0].title})`);
  } catch (err) {
    console.warn('[podcast] ⚠️ PODBEAN FEED UNAVAILABLE — using the October 2026 snapshot. The page will load fresh episodes in the browser instead. Reason:', (err as Error).message);
    cache = fallback;
  }
  return cache;
}

// The show cover from Podbean (updates on the site when you change it there); local copy as backup.
export async function getShowArtwork(): Promise<string> {
  await getEpisodes();
  return showArtwork ?? podcast.artwork;
}

export { episodeCount, formatDate, formatDuration, shortTitle, isSolo } from './podcast-format';

// The show cover from the most recently parsed feed (used by the live episodes function).
export const feedArtwork = () => showArtwork;
