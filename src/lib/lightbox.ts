/**
 * Opens the illustration lightbox in place and gives it a real URL.
 *
 * Each /illustrations/<n> is also a prerendered page with the lightbox open, so
 * a shared or indexed link works without this script. On the grid, the script
 * swaps the card's navigation for a pushState: a ClientRouter navigation would
 * play the panel transition and reset the scroll for what is only an overlay.
 * Back from a lightbox entry lands on the grid's own entry, which carries
 * ClientRouter state, so ClientRouter would replay the whole page with the panel
 * transition and drop focus on the body. src/scripts/history-guard.js listens
 * ahead of ClientRouter and hands every move within the gallery to this module.
 */
declare global {
  interface Window {
    __coleOwnPopstate?: (event: PopStateEvent) => boolean;
  }
}
let cleanup = () => {};
document.addEventListener('astro:before-swap', () => cleanup());

const slugFrom = (path: string) => /^\/illustrations\/([^/]+)\/?$/.exec(path)?.[1];

export function setupLightbox() {
  cleanup();
  const root = document.querySelector<HTMLElement>('[data-illustrations]');
  if (!root) return;
  const box = root.querySelector<HTMLElement>('[data-lightbox]')!;
  const drawing = box.querySelector<HTMLElement>('[data-lightbox-drawing]')!;
  const number = box.querySelector<HTMLElement>('[data-lightbox-number]')!;
  const home = box.querySelector<HTMLAnchorElement>('[data-lightbox-home]')!;
  const close = box.querySelector<HTMLAnchorElement>('[data-lightbox-close]')!;
  const steps = [...box.querySelectorAll<HTMLAnchorElement>('[data-lightbox-step]')];
  const cards = [...root.querySelectorAll<HTMLAnchorElement>('[data-illustration]')];
  // aria-modal only tells assistive tech; without inert, Tab walks out of the
  // open lightbox into the grid hidden behind it.
  const behind = [...root.children].filter((child) => child !== box) as HTMLElement[];
  const setBehind = (inert: boolean) => behind.forEach((el) => (el.inert = inert));
  const controller = new AbortController();
  const { signal } = controller;
  // Whether the open lightbox has a grid entry behind it in this tab's history.
  let pushed = false;
  let opener: HTMLElement | null = null;

  const show = (slug: string | undefined) => {
    const index = cards.findIndex((card) => card.dataset.illustration === slug);
    if (index < 0) {
      box.hidden = true;
      setBehind(false);
      document.documentElement.style.overflow = '';
      opener?.focus({ preventScroll: true });
      return;
    }
    const card = cards[index]!;
    const art = card.querySelector<HTMLElement>('.illustrations__drawing')!;
    drawing.style.setProperty(
      '--illustration-url',
      art.style.getPropertyValue('--illustration-url'),
    );
    number.textContent = card.querySelector('.illustrations__number')!.textContent;
    home.href = `/?illustration=${slug}`;
    steps.forEach((step) => {
      const target =
        cards[(index + Number(step.dataset.lightboxStep) + cards.length) % cards.length]!;
      step.href = target.href;
    });
    box.setAttribute('aria-label', card.getAttribute('aria-label') ?? 'Illustration');
    box.hidden = false;
    setBehind(true);
    document.documentElement.style.overflow = 'hidden';
    close.focus({ preventScroll: true });
  };

  const go = (href: string, replace: boolean) => {
    const url = new URL(href, location.href);
    if (replace) history.replaceState(null, '', url);
    else history.pushState(null, '', url);
    show(slugFrom(url.pathname));
  };

  const shut = () => {
    if (pushed) {
      pushed = false;
      history.back();
    } else go('/illustrations', true);
  };

  root.addEventListener(
    'click',
    (event) => {
      if (
        event.defaultPrevented ||
        event.button ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const link = event.target instanceof Element ? event.target.closest('a') : null;
      if (!link) return;
      if (link.matches('[data-illustration]')) {
        opener = link;
        pushed = true;
        go(link.href, false);
      } else if (link.matches('[data-lightbox-step]')) go(link.href, true);
      else if (link.matches('[data-lightbox-close]')) shut();
      else return;
      // Capture phase, before ClientRouter's own listener sees the click.
      event.preventDefault();
      event.stopPropagation();
    },
    { capture: true, signal },
  );
  document.addEventListener(
    'keydown',
    (event) => {
      if (box.hidden) return;
      if (event.key === 'Escape') shut();
      else if (event.key === 'ArrowLeft') steps[0]?.click();
      else if (event.key === 'ArrowRight') steps[1]?.click();
    },
    { signal },
  );
  window.__coleOwnPopstate = () => {
    const slug = slugFrom(location.pathname);
    if (!slug && location.pathname.replace(/\/$/, '') !== '/illustrations') return false;
    if (!slug) pushed = false;
    show(slug);
    return true;
  };

  show(slugFrom(location.pathname));
  cleanup = () => {
    controller.abort();
    delete window.__coleOwnPopstate;
    document.documentElement.style.overflow = '';
  };
}
