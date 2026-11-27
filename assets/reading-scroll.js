"use strict";

function setupReadingScroll(screen, readRatio = () => .5) {
  const root = document.documentElement;
  let drag;
  let scrollFrame;

  function cancelGlide() {
    window.cancelAnimationFrame(scrollFrame);
    scrollFrame = undefined;
  }

  function scrollToOffset(offset) {
    const limit = root.scrollHeight - root.clientHeight;
    const next = Math.max(0, Math.min(offset, limit));
    window.scrollTo(0, next);
    return next;
  }

  screen.addEventListener("touchstart", event => {
    cancelGlide();
    if (event.touches.length !== 1) {
      drag = undefined;
      return;
    }
    const touch = event.touches[0];
    drag = {
      x: touch.clientX,
      y: touch.clientY,
      offset: window.scrollY,
      time: event.timeStamp,
      speed: 0,
      scrolling: false,
    };
  }, { passive: true });

  screen.addEventListener("touchmove", event => {
    if (!drag || event.touches.length !== 1) return;
    const touch = event.touches[0];
    const delta = drag.y - touch.clientY;
    if (!drag.scrolling) {
      if (Math.abs(delta) < 6 || Math.abs(delta) < Math.abs(drag.x - touch.clientX)) return;
      drag.scrolling = true;
    }
    if (event.cancelable) event.preventDefault();
    const step = delta * readRatio();
    const elapsed = Math.max(8, event.timeStamp - drag.time);
    drag.speed = Math.max(-1.3, Math.min(1.3, step / elapsed));
    drag.offset = scrollToOffset(drag.offset + step);
    drag.y = touch.clientY;
    drag.time = event.timeStamp;
  }, { passive: false });

  screen.addEventListener("touchend", event => {
    const release = drag;
    drag = undefined;
    if (!release?.scrolling || event.timeStamp - release.time > 100 || Math.abs(release.speed) < 0.025) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const began = performance.now();
    function glide(now) {
      const elapsed = now - began;
      const offset = release.offset + release.speed * 115 * (1 - Math.exp(-elapsed / 115));
      if (scrollToOffset(offset) === offset && elapsed < 300) scrollFrame = window.requestAnimationFrame(glide);
    }
    scrollFrame = window.requestAnimationFrame(glide);
  }, { passive: true });

  screen.addEventListener("touchcancel", () => { drag = undefined; }, { passive: true });
}
