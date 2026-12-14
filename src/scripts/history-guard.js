// Classic and in the head so it runs before ClientRouter's module registers its
// own popstate listener: the first listener is the only one that can stop the
// rest. lightbox.ts sets the hook while the gallery is open, so a Back that only
// closes the lightbox is not replayed as a whole-page panel transition.
addEventListener('popstate', (event) => {
  if (window.__coleOwnPopstate?.(event)) event.stopImmediatePropagation();
});
