import type Lenis from 'lenis';

/** Sections with data-snap come to rest centred on the screen. Shorter windows than
 *  this may not fit a section, so nothing there may pull the page. Matches site.css. */
const MIN_HEIGHT = 480;
const WHEEL_GAP_MS = 120;
const SCROLL_KEYS = new Set([
  'ArrowDown',
  'ArrowUp',
  'PageDown',
  'PageUp',
  'Home',
  'End',
  ' ',
]);
const clamp = (min: number, x: number, max: number) => Math.min(max, Math.max(min, x));

/**
 * Where a scroll that began at `from` and stopped at `y` should come to rest. A move
 * past `threshold` of the way to the next point carries on to it; snapping to the
 * nearest instead would drag a single wheel notch back.
 */
export function snapTarget(
  points: readonly number[],
  y: number,
  from: number,
  threshold: number,
): number | undefined {
  const after = points.findIndex((point) => point >= y);
  if (after <= 0) return after === 0 ? points[0] : points.at(-1);
  const a = points[after - 1]!;
  const b = points[after]!;
  const progress = (y - a) / (b - a);
  if (y >= from) return progress > threshold ? b : a;
  return 1 - progress > threshold ? a : b;
}

const snapPoints = (limit: number) =>
  [...document.querySelectorAll<HTMLElement>('[data-snap]')].map((section) => {
    const box = section.getBoundingClientRect();
    return Math.round(
      clamp(0, box.top + scrollY + (box.height - innerHeight) / 2, limit),
    );
  });

/**
 * Snapping for wheels, trackpads and keys, on top of Lenis. Touch screens use CSS
 * scroll-snap (site.css), which joins on to the browser's own momentum; the two
 * cannot be combined, because CSS would snap every frame Lenis draws. Dragging the
 * scrollbar is left alone.
 */
export function attachSnap(engine: Lenis): () => void {
  const controller = new AbortController();
  const { signal } = controller;
  let gesture: 'wheel' | 'key' | null = null;
  let from = 0;
  let timer: number | undefined;
  let settling: number | undefined;
  let keyAt = -Infinity;
  let direction = 0;
  let snappingUntil = 0;
  let velocity = 0;
  let lastY = scrollY;
  let lastTime = 0;
  let resting = -1;

  const settle = () => {
    const kind = gesture;
    gesture = null;
    if (!kind || innerHeight < MIN_HEIGHT) return;
    const target = snapTarget(
      snapPoints(engine.limit),
      kind === 'wheel' ? engine.targetScroll : scrollY,
      from,
      kind === 'wheel' ? 0.08 : 0.01,
    );
    if (target === undefined) return;
    const distance = target - engine.animatedScroll;
    if (Math.abs(distance) < 1) return;
    const now = performance.now();
    const seconds = clamp(0.5, 0.45 + Math.abs(distance) / 1600, 1.1);
    // Leaves at the speed the page is already moving, so the snap reads as the end
    // of the visitor's scroll rather than a second movement.
    const speed = now - lastTime < 50 ? velocity : 0;
    const start = clamp(0, (speed * seconds * 1000) / distance, 3);
    from = target;
    direction = Math.sign(distance);
    snappingUntil = now + seconds * 1000;
    engine.scrollTo(target, {
      duration: seconds,
      easing: (t) => start * t * (1 - t) ** 2 + t * t * (3 - 2 * t),
    });
  };
  const wait = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(settle, WHEEL_GAP_MS);
  };

  engine.options.virtualScroll = ({ deltaY, event }) => {
    if (
      !event.type.includes('wheel') ||
      event.ctrlKey ||
      !deltaY ||
      (event.target instanceof Element && event.target.closest('[data-lenis-prevent]')) ||
      !document.querySelector('[data-snap]')
    )
      return true;
    const snapping = performance.now() < snappingUntil;
    if (snapping && Math.sign(deltaY) === direction) {
      // The rest of the same flick, which would otherwise skip a section.
      if (event.cancelable) event.preventDefault();
      return false;
    }
    if (!gesture && !snapping) from = scrollY;
    // A trackpad's last few pixels of momentum should not hold the snap up.
    if (!gesture || Math.abs(deltaY) >= 4) wait();
    gesture = 'wheel';
    snappingUntil = 0;
    return true;
  };

  const measure = () => {
    resting = snapPoints(engine.limit).findIndex(
      (point) => Math.abs(point - scrollY) < 2,
    );
  };
  addEventListener(
    'scroll',
    () => {
      const now = performance.now();
      if (now > lastTime) velocity = (scrollY - lastY) / (now - lastTime);
      lastY = scrollY;
      lastTime = now;
      if (!gesture && now > snappingUntil && now - keyAt < 300) gesture = 'key';
      if (gesture === 'key') wait();
      window.clearTimeout(settling);
      settling = window.setTimeout(measure, 200);
    },
    { passive: true, signal },
  );
  addEventListener(
    'keydown',
    (event) => {
      if (!SCROLL_KEYS.has(event.key)) return;
      if (
        event.target instanceof Element &&
        event.target.closest('input, textarea, select, [data-lenis-prevent]')
      )
        return;
      if (!gesture) from = scrollY;
      keyAt = performance.now();
    },
    { signal },
  );
  // A link that scrolls the page itself wins over a snap still waiting to start.
  addEventListener(
    'click',
    (event) => {
      if (!(event.target instanceof Element) || !event.target.closest('a')) return;
      window.clearTimeout(timer);
      gesture = null;
      snappingUntil = 0;
    },
    { capture: true, signal },
  );
  // The sections are sized by the window, so a centred one would drift off centre.
  addEventListener(
    'resize',
    () => {
      if (resting < 0 || innerHeight < MIN_HEIGHT) return;
      engine.resize();
      const point = snapPoints(engine.limit)[resting];
      if (point !== undefined) engine.scrollTo(point, { immediate: true, force: true });
    },
    { signal },
  );
  measure();

  return () => {
    controller.abort();
    window.clearTimeout(timer);
    window.clearTimeout(settling);
  };
}
