// Runs before first paint, straight after the hero's markup, so the flower never
// flashes assembled before it floats in. Classic and external because the CSP is
// script-src 'self'. The window flag survives client-side navigation but not a
// reload, so the intro plays on a fresh load or refresh and nowhere else.
(() => {
  const hero = document.querySelector('[data-home-hero]');
  if (!hero || window.__coleHeroIntroPlayed) return;
  if (new URLSearchParams(location.search).has('illustration')) return;
  window.__coleHeroIntroPlayed = true;
  hero.dataset.play = '';
})();
