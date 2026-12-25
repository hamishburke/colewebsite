import { SKETCH_LOOKAHEAD } from '~/lib/hero';
import { setupHeroFlash } from '~/lib/hero/flash';
import type { LabKey } from '~/lib/lab/controls';
import { labValues, onLabChange } from '~/lib/lab/state';

/** Lab values the CSS sequence reads; changing one replays it. */
const INTRO_KEYS: readonly LabKey[] = [
  'introLength',
  'introDistance',
  'introBlur',
  'introStagger',
  'introHold',
];

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => x * x * (3 - 2 * x);

/**
 * When HomeHero's CSS sequence ends: the last piece (index 9) starts 0.15s plus
 * nine staggers in and takes 1.9s, all stretched by the length.
 */
function introMs() {
  const { introLength, introStagger, introHold } = labValues();
  return ((0.15 + 1.9) * 1000 + 9 * introStagger) * introLength + introHold * 1000;
}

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
  // Phones and tablets. A blur whose radius changes is redrawn across the whole
  // screen every frame, and so is each new sketch; iOS Safari drops frames on
  // both mid-scroll. There the drawing only shrinks and fades, and holds still.
  const touch = matchMedia('(hover: none)');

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
    const { recedeTo, scrollBlur, fadeBy } = labValues();
    hero.dataset.live = '';
    const progress = clamp01(scrollY / hero.offsetHeight);
    const eased = smooth(progress);
    stage.style.transform = `scale(${1 - (1 - recedeTo) * eased})`;
    stage.style.filter =
      !touch.matches && eased > 0 && scrollBlur > 0
        ? `blur(${scrollBlur * eased}px)`
        : '';
    stage.style.opacity = String(1 - smooth(clamp01(progress / fadeBy)));
    stage.style.visibility = progress >= fadeBy ? 'hidden' : '';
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
  // Links made before the sketches moved to Contentful say hero_3, not 3.
  const wanted = params.get('illustration')?.replace(/^hero_/, '');
  const selected = sketches.findIndex((sketch) => sketch.dataset.sketch === wanted);
  // The first sketch in Cole's order takes over from the flower.
  const first = 0;
  let current = selected >= 0 ? selected : first;
  // A sketch is masked and fetched a few turns before it is due, and the
  // rotation waits on one that has not arrived rather than flash a blank frame.
  const ready = new Set<number>();
  const warm = (from: number) => {
    for (let step = 0; step <= SKETCH_LOOKAHEAD && step < sketches.length; step++) {
      const i = (from + step) % sketches.length;
      const sketch = sketches[i]!;
      const url = sketch.dataset.art;
      if (!url || sketch.dataset.warm !== undefined) continue;
      sketch.dataset.warm = '';
      sketch.style.setProperty('--hero-art', `url("${url}")`);
      const image = new Image();
      // The mask fetches in CORS mode; matching it lets both share one request.
      image.crossOrigin = 'anonymous';
      image.onload = image.onerror = () => {
        ready.add(i);
        if (waiting) schedule();
      };
      image.src = url;
    }
  };
  let waiting = false;
  const show = () => {
    sketches.forEach((sketch, i) =>
      sketch.toggleAttribute('data-current', i === current),
    );
    warm(current);
  };

  warm(current);

  // Arriving from the gallery's "Show on the homepage" holds that illustration
  // until the visitor presses play.
  let paused = selected >= 0;
  if (paused) {
    show();
    hero.dataset.rotating = '';
    hero.dataset.held = '';
  }
  let timer: number | undefined;
  let landing: number | undefined;
  let inView = true;
  let landed = paused || !('play' in hero.dataset) || motion.matches;
  const schedule = () => {
    window.clearTimeout(timer);
    if (signal.aborted || paused || !landed) return;
    const { interval: normal, reducedInterval } = labValues();
    const interval = motion.matches ? reducedInterval : normal;
    if (document.hidden || !inView || sketches.length < 2) return;
    timer = window.setTimeout(() => {
      const next = (current + 1) % sketches.length;
      waiting = !ready.has(next);
      if (waiting) return;
      current = next;
      show();
      hero.dataset.rotating = '';
      schedule();
    }, interval * 1000);
  };
  const land = () => {
    window.clearTimeout(landing);
    landing = window.setTimeout(() => {
      landed = true;
      schedule();
    }, introMs());
  };
  if (!landed) land();

  hero.querySelector('[data-hero-play]')?.addEventListener(
    'click',
    () => {
      paused = false;
      delete hero.dataset.held;
      // Otherwise a refresh would hold the same sketch again.
      const url = new URL(location.href);
      url.searchParams.delete('illustration');
      history.replaceState(history.state, '', url);
      schedule();
    },
    { signal },
  );

  setupHeroFlash(
    hero,
    () =>
      landed &&
      !paused &&
      !motion.matches &&
      !document.hidden &&
      scrollY < hero.offsetHeight * 0.1,
    signal,
  );

  // The lab replays the intro on any change to it, once the slider settles.
  let replaying: number | undefined;
  const replay = () => {
    if (paused || motion.matches) return;
    window.clearTimeout(timer);
    landed = false;
    current = first;
    delete hero.dataset.rotating;
    sketches.forEach((sketch) => sketch.removeAttribute('data-current'));
    delete hero.dataset.play;
    void hero.offsetWidth; // restart the CSS animations
    hero.dataset.play = '';
    land();
  };

  motion.addEventListener('change', schedule, { signal });
  document.addEventListener('visibilitychange', schedule, { signal });
  const visibility = new IntersectionObserver(([entry]) => {
    inView = entry?.isIntersecting ?? false;
    schedule();
  });
  visibility.observe(hero);
  const unsubscribe = onLabChange((_, changed) => {
    if (changed.includes('interval') || changed.includes('reducedInterval')) schedule();
    if (changed.some((key) => ['recedeTo', 'scrollBlur', 'fadeBy'].includes(key)))
      scheduleDraw();
    if (changed.some((key) => INTRO_KEYS.includes(key))) {
      window.clearTimeout(replaying);
      replaying = window.setTimeout(replay, 300);
    }
  });

  cleanup = () => {
    window.clearTimeout(timer);
    window.clearTimeout(landing);
    window.clearTimeout(replaying);
    cancelAnimationFrame(frame);
    controller.abort();
    visibility.disconnect();
    unsubscribe();
  };
  addEventListener(
    'scroll',
    () => {
      // Restarts the wait, so the next sketch comes once the page is still.
      if (touch.matches) schedule();
    },
    { passive: true, signal },
  );
  schedule();
}
