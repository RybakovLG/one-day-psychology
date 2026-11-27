"use strict";

function setupImageCamera({ screen, example, readConfig, varyAnimationTime }) {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = (value, low, high) => Math.max(low, Math.min(value, high));
  const mix = (from, to, progress) => from + (to - from) * progress;

  function easeBetween(start, end, time) {
    if (start === end) return Number(time >= end);
    const progress = clamp((time - start) / (end - start), 0, 1);
    return progress * progress * (3 - 2 * progress);
  }

  function driftAlongAxis(from, distance, minimum) {
    const forward = clamp(from + distance, minimum, 0);
    const reflected = clamp(from - distance, minimum, 0);
    return Math.abs(forward - from) >= Math.abs(reflected - from) ? forward : reflected;
  }

  function makeInteractive(image) {
    const button = document.createElement("button");
    button.className = "camera-cover";
    button.type = "button";
    button.setAttribute("aria-label", `Приблизить иллюстрацию. ${image.alt}`);
    const crop = document.createElement("span");
    crop.className = "camera-crop";
    image.classList.replace("cover", "camera-image");
    image.replaceWith(button);
    button.append(crop);
    crop.append(image);

    let animation;
    button.addEventListener("click", event => {
      const { scale, zoomTime, driftTime, distance, returnTime, leadIn = .5, tailOut = .5, jitter } = readConfig();
      if (reducedMotion.matches || scale === 1) return;
      const zoomEnd = varyAnimationTime(zoomTime * 1000, jitter);
      const panDuration = varyAnimationTime(driftTime * 1000, jitter);
      const returnDuration = varyAnimationTime(returnTime * 1000, jitter);
      const panStart = zoomEnd - Math.min(leadIn * 1000, zoomEnd, panDuration / 2);
      const panEnd = panStart + panDuration;
      const returnStart = panEnd - Math.min(tailOut * 1000, returnDuration, panDuration / 2);
      const duration = returnStart + returnDuration;
      if (!duration) return;

      const bounds = crop.getBoundingClientRect();
      const { width, height } = bounds;
      if (!width || !height) return;
      const x = event.detail ? clamp(event.clientX - bounds.left, 0, width) : width / 2;
      const y = event.detail ? clamp(event.clientY - bounds.top, 0, height) : height / 2;
      const minX = width * (1 - scale);
      const minY = height * (1 - scale);
      const zoomX = clamp(width / 2 - x * scale, minX, 0);
      const zoomY = clamp(height / 2 - y * scale, minY, 0);
      const angle = Math.random() * Math.PI * 2;
      const panX = driftAlongAxis(zoomX, Math.cos(angle) * distance, minX);
      const panY = driftAlongAxis(zoomY, Math.sin(angle) * distance, minY);
      const transform = getComputedStyle(image).transform;
      const current = transform === "none" ? new DOMMatrixReadOnly() : new DOMMatrixReadOnly(transform);
      animation?.cancel();

      // Sample the overlapping motions in one transform and keep the artwork inside its mask at every step.
      const steps = Math.min(240, Math.max(2, Math.ceil(duration / 24)));
      const moments = new Set([0, panStart, zoomEnd, returnStart, panEnd, duration]);
      for (let step = 1; step < steps; step++) moments.add(duration * step / steps);
      const frames = [...moments].sort((a, b) => a - b).map(time => {
        const zoom = easeBetween(0, zoomEnd, time);
        const pan = easeBetween(panStart, panEnd, time);
        const returning = easeBetween(returnStart, duration, time);
        const size = mix(mix(current.a, scale, zoom), 1, returning);
        const offsetX = mix(mix(current.e, zoomX, zoom) + (panX - zoomX) * pan, 0, returning);
        const offsetY = mix(mix(current.f, zoomY, zoom) + (panY - zoomY) * pan, 0, returning);
        const framedX = clamp(offsetX, width * (1 - size), 0);
        const framedY = clamp(offsetY, height * (1 - size), 0);
        return { transform: `translate(${framedX}px, ${framedY}px) scale(${size})`, offset: time / duration };
      });
      animation = image.animate(frames, { duration });
    });
  }

  if (example) makeInteractive(example);
  new MutationObserver(() => {
    const cover = screen.querySelector("img.cover");
    if (cover) makeInteractive(cover);
  }).observe(screen, { childList: true });
}
