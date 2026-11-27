"use strict";

const appearanceDefaults = {
  gutter: 10, width: 620, fontSize: 16, lineHeight: 1.75, paragraphGap: 1.4, sectionGap: 2,
  imageTop: 28, imageBottom: 30, navigationMs: 180, scrollPercent: 50, jitter: 25,
  launchItalic: true, aboutItalic: true, tonalText: true, autoLaunch: true,
  maskEnabled: true, maskPercent: 50, format: "avif", quality: 80, launcherIcon: "28c", aboutIcon: "28b",
  colors: [
    { background: "#f4f8ff", accent: "#28578a", surface: "#e2edf9", top: 59, bottom: 30 },
    { background: "#f8f6ee", accent: "#76521e", surface: "#f0e8d4", top: 38, bottom: 62 },
    { background: "#f0f8f3", accent: "#2b614a", surface: "#e1efe6", top: 70, bottom: 47 },
    { background: "#f0f6fb", accent: "#285c76", surface: "#e0edf5", top: 47, bottom: 25 },
    { background: "#fbf5ee", accent: "#854b29", surface: "#f4e7d7", top: 65, bottom: 56 },
    { background: "#eff7f8", accent: "#28616b", surface: "#dfedf0", top: 52, bottom: 41 },
    { background: "#f1f5ff", accent: "#3c527f", surface: "#e3ebfa", top: 44, bottom: 68 },
  ],
};

function applyExperienceAppearance(config = {}) {
  const appearance = { ...appearanceDefaults, ...config };
  window.experienceAppearance = appearance;
  const root = document.documentElement;
  const properties = {
    "app-gutter": `${appearance.gutter}px`, "app-width": `${appearance.width}px`,
    "body-font-size": `${appearance.fontSize}px`, "body-line-height": appearance.lineHeight,
    "paragraph-gap": `${appearance.paragraphGap}em`, "section-gap": `${appearance.sectionGap}em`,
    "image-top": `${appearance.imageTop}px`, "image-bottom": `${appearance.imageBottom}px`,
    "mask-amplitude": appearance.maskPercent / 50,
    "launch-type-style": appearance.launchItalic ? "italic" : "normal",
    "about-type-style": appearance.aboutItalic ? "italic" : "normal",
  };
  for (const [name, value] of Object.entries(properties)) root.style.setProperty(`--${name}`, value);
  root.toggleAttribute("data-mask-off", !appearance.maskEnabled);
  root.toggleAttribute("data-neutral-text", !appearance.tonalText);
  for (const [index, theme] of appearance.colors.entries()) {
    const day = index + 1;
    for (const name of ["background", "accent", "surface"]) root.style.setProperty(`--day-${day}-${name}`, theme[name]);
    root.style.setProperty(`--day-${day}-top`, `${theme.top}%`);
    root.style.setProperty(`--day-${day}-bottom`, `${theme.bottom}%`);
  }
  for (const [name, value] of Object.entries(appearance.colors[0])) {
    const property = { background: "sky", accent: "sky-accent", surface: "sky-surface" }[name];
    if (property) root.style.setProperty(`--${property}`, value);
  }
  return appearance;
}
