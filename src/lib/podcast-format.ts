// Pure display helpers, shared by the build and the browser (no feed or XML code here).
import type { Episode } from './podcast';

export const episodeCount = (eps: Episode[]) => eps.reduce((m, e) => Math.max(m, e.number ?? 0), 0) || eps.length;

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'America/New_York' });

export const formatDuration = (s?: number) => {
  if (!s) return '';
  const h = Math.floor(s / 3600);
  const m = Math.round((s % 3600) / 60);
  return h ? `${h} hr ${m} min` : `${m || 1} min`;
};

export const shortTitle = (t: string) =>
  t
    .replace(/^(ep\.?|episode)\s*[:;.]?\s*\d+\s*[:.\-–]?\s*/i, '')
    .replace(/\s*(w\/|with)\s*Goddess Zee\s*$/i, '')
    .replace(/^[”"]|[”"]$/g, '')
    .trim();

export const isSolo = (t: string) => /goddess zee\s*$/i.test(t.trim());
