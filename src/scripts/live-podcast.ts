// Refreshes the podcast sections in the browser from /api/podcast (live Podbean feed),
// so new episodes and a new show cover appear without rebuilding the site.
// If the request fails, the page simply keeps what was built into it.
import type { Episode } from '../lib/podcast';
import { episodeCount, formatDate, formatDuration, shortTitle, isSolo } from '../lib/podcast-format';

export type LiveFeed = { artwork?: string; episodes: Episode[] };

let pending: Promise<LiveFeed | null> | null = null;
export function loadLive(): Promise<LiveFeed | null> {
  pending ??= fetch('/api/podcast', { headers: { Accept: 'application/json' } })
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => (d && Array.isArray(d.episodes) && d.episodes.length ? (d as LiveFeed) : null))
    .catch(() => null);
  return pending;
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, kids: (Node | string)[] = []) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids);
  return n;
};

const attr = <T extends Element>(n: T, k: string, v: string) => (n.setAttribute(k, v), n);

const heading = (e: Episode) => `${e.number ? `Ep. ${e.number}: ` : ''}${shortTitle(e.title)}`;

/** Fill a "latest episode" block marked with data-live-latest. */
export function fillLatest(root: HTMLElement, e: Episode, artwork: string | undefined) {
  const prefix = root.dataset.prefix ?? 'Latest episode';
  const q = (k: string) => root.querySelector<HTMLElement>(`[data-l="${k}"]`);
  const img = root.querySelector('img');
  const cover = e.image ?? artwork;
  if (img && cover) {
    img.src = cover;
    img.removeAttribute('srcset');
    img.alt = `Cover art for ${e.title}`;
  }
  const meta = q('meta');
  if (meta) meta.textContent = `${prefix} · ${formatDate(e.date)}${root.dataset.duration === 'yes' && e.seconds ? ` · ${formatDuration(e.seconds)}` : ''}`;
  const title = q('title');
  if (title) title.textContent = heading(e);
  const summary = q('summary');
  if (summary) {
    summary.textContent = e.summary;
    summary.hidden = !e.summary;
  }
  const action = q('action');
  if (action) {
    action.replaceChildren(
      e.audio
        ? el('div', { className: 'player' }, [attr(el('audio', { controls: true, preload: 'none', src: e.audio }), 'aria-label', `Play ${e.title}`)])
        : root.dataset.button === 'yes'
          ? el('div', {}, [el('a', { className: 'btn btn-gold', href: e.link, rel: 'noopener', textContent: 'Listen to the episode' })])
          : '',
    );
  }
  const notes = q('notes') as HTMLAnchorElement | null;
  if (notes) notes.href = e.link;
}

/** Rebuild the "All episodes" list (everything after the newest one). */
export function fillList(list: HTMLElement, eps: Episode[]) {
  list.replaceChildren(
    ...eps.map((e) => {
      const btns = el('div', { className: 'btns' });
      btns.style.cssText = 'gap: 18px; margin-top: 6px;';
      if (e.audio) {
        const play = el('button', { type: 'button', className: 'link-btn play', textContent: '▶ Play here' });
        play.dataset.src = e.audio;
        play.dataset.title = e.title;
        btns.append(play);
      }
      btns.append(el('a', { href: e.link, rel: 'noopener', textContent: 'Listen on Podbean →' }));
      const body = el('div', { className: 'stack' }, [
        el('p', { className: 'mute', textContent: `${e.number ? `Ep. ${e.number} · ` : ''}${formatDate(e.date)}${e.seconds ? ` · ${formatDuration(e.seconds)}` : ''}` }),
        el('h3', { textContent: shortTitle(e.title) }),
        ...(e.summary ? [el('p', { className: 'soft ep-sum', textContent: e.summary })] : []),
        btns,
      ]);
      body.style.gap = '6px';
      const li = el('li', { className: 'ep' }, [attr(el('div', { className: 'ep-num', textContent: String(e.number ?? '★') }), 'aria-hidden', 'true'), body]);
      li.dataset.kind = isSolo(e.title) ? 'solo' : 'guest';
      li.dataset.text = `${e.title} ${e.summary}`.toLowerCase();
      return li;
    }),
  );
}

/** Update every "N episodes" count marked with data-live-count. */
export function fillCounts(eps: Episode[]) {
  const n = String(episodeCount(eps));
  document.querySelectorAll<HTMLElement>('[data-live-count]').forEach((c) => (c.textContent = n));
}
