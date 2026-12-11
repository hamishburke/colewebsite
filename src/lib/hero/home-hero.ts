import { HERO_ILLUSTRATIONS } from '~/lib/hero';
import { labValues, onLabChange } from '~/lib/lab/state';

/** When the float-in, rest and label blur-in have finished (HomeHero's CSS). */
const INTRO_MS = 3300;
/** How far the flower falls back and blurs over the first screen of scroll. */
const RECEDE_TO = 0.68;
const BLUR_TO_PX = 6;
/** Faded out by this fraction of the first screen, before the text reaches it. */
const FADE_BY = 0.8;
/** The flower the intro draws, so the rotation carries on from it. */
const INTRO_SKETCH = 'hero_5';

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => x * x * (3 - 2 * x);

let cleanup = () => {};
document.addEventListener('astro:before-swap', () => cleanup());

export function setupHomeHero() {
  cleanup();
  const hero = document.querySelector<HTMLElement>('[data-home-hero]');
  const stage = hero?.querySelector<HTMLElement>('[data-hero-stage]');
  if (!hero || !stage) return;
  const sketches = [...hero.querySelectorAll<HTMLElement>('.hero__sketch')];
  const controller = new AbortController();
  const { signal } = controller;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');

  // Scroll: pinned, falling back and blurring, then gone.
  let frame = 0;
  const draw = () => {
    frame = 0;
    if (motion.matches) {
      delete hero.dataset.live;
      for (const property of ['transform', 'filter', 'opacity', 'visibility'])
        stage.style.removeProperty(property);
      return;
    }
    hero.dataset.live = '';
    const progress = clamp01(scrollY / hero.offsetHeight);
    const eased = smooth(progress);
    stage.style.transform = `scale(${1 - (1 - RECEDE_TO) * eased})`;
    stage.style.filter = eased > 0 ? `blur(${BLUR_TO_PX * eased}px)` : '';
    stage.style.opacity = String(1 - smooth(clamp01(progress / FADE_BY)));
    stage.style.visibility = progress >= FADE_BY ? 'hidden' : '';
  };
  const scheduleDraw = () => {
    if (!frame) frame = requestAnimationFrame(draw);
  };
  addEventListener('scroll', scheduleDraw, { passive: true, signal });
  addEventListener('resize', scheduleDraw, { signal });
  motion.addEventListener('change', scheduleDraw, { signal });
  draw();

  // Rotation: once the flower has landed, it hands over to the sketches.
  const params = new URLSearchParams(location.search);
  const selected = HERO_ILLUSTRATIONS.findIndex(
    ({ id }) => id === params.get('illustration'),
  );
  const start = HERO_ILLUSTRATIONS.findIndex(({ id }) => id === INTRO_SKETCH);
  let current = selected >= 0 ? selected : Math.max(0, start);
  const show = () => {
    sketches.forEach((sketch, i) =>
      sketch.toggleAttribute('data-current', i === current),
    );
  };

  // Arriving from the gallery's "Show on the homepage" holds that illustration.
  const paused = selected >= 0;
  if (paused) {
    show();
    hero.dataset.rotating = '';
  }
  let timer: number | undefined;
  let inView = true;
  let landed = paused || !('play' in hero.dataset) || motion.matches;
  const schedule = () => {
    window.clearTimeout(timer);
    if (signal.aborted || paused || !landed) return;
    const { interval: normal, reducedInterval } = labValues();
    const interval = motion.matches ? reducedInterval : normal;
    if (document.hidden || !inView || sketches.length < 2) return;
    timer = window.setTimeout(() => {
      current = (current + 1) % sketches.length;
      show();
      hero.dataset.rotating = '';
      schedule();
    }, interval * 1000);
  };
  const landing = landed
    ? undefined
    : window.setTimeout(() => {
        landed = true;
        schedule();
      }, INTRO_MS);
  motion.addEventListener('change', schedule, { signal });
  document.addEventListener('visibilitychange', schedule, { signal });
  const visibility = new IntersectionObserver(([entry]) => {
    inView = entry?.isIntersecting ?? false;
    schedule();
  });
  visibility.observe(hero);
  const unsubscribe = onLabChange((_, changed) => {
    if (changed.includes('interval') || changed.includes('reducedInterval')) schedule();
  });

  cleanup = () => {
    window.clearTimeout(timer);
    window.clearTimeout(landing);
    cancelAnimationFrame(frame);
    controller.abort();
    visibility.disconnect();
    unsubscribe();
  };
  schedule();
}
