import { LAB_ENABLED } from '~/lib/lab/controls';

const SEEN_KEY = 'cole-hero-flash';
const VISIBLE_MS = 80;

/**
 * Cole's near-subliminal "break it!": one flash per visitor, ever, at a moment they
 * cannot predict. `?breakit` replays it on dev and test builds.
 */
export function setupHeroFlash(
  hero: HTMLElement,
  watching: () => boolean,
  signal: AbortSignal,
) {
  const flash = hero.querySelector<HTMLElement>('[data-hero-flash]');
  if (!flash) return;
  const replay = LAB_ENABLED && new URLSearchParams(location.search).has('breakit');
  // Without storage nothing could stop a second showing, so there is no first.
  const claim = () => {
    if (replay) return true;
    try {
      if (localStorage.getItem(SEEN_KEY)) return false;
      localStorage.setItem(SEEN_KEY, '1');
      return localStorage.getItem(SEEN_KEY) === '1';
    } catch {
      return false;
    }
  };
  const attempt = () => {
    if (!watching()) {
      timer = window.setTimeout(attempt, 2000);
      return;
    }
    if (!claim()) return;
    // Counted from the frame it is drawn in: a timer could end before a busy page
    // had painted it at all, and the visitor's only showing would be lost.
    requestAnimationFrame((start) => {
      flash.dataset.on = '';
      const hide = (now: number) => {
        if (now - start < VISIBLE_MS) requestAnimationFrame(hide);
        else delete flash.dataset.on;
      };
      requestAnimationFrame(hide);
    });
  };
  let timer = window.setTimeout(attempt, 4000 + Math.random() * 5000);
  signal.addEventListener('abort', () => window.clearTimeout(timer));
}
