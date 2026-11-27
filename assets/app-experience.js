"use strict";

(() => {
  const root = document.documentElement;
  const page = document.querySelector(".app-page");
  const screen = document.getElementById("screen");
  const dialog = document.getElementById("startup-tip");

  const appearance = applyExperienceAppearance(releaseExperience?.appearance);
  setupReadingScroll(screen, () => appearance.scrollPercent / 100);
  if (!releaseExperience) return;

  const runLaunch = createLaunchAnimation({ root, page, dialog, varyAnimationTime });
  const tips = appearance.startupTips ?? startupTips;
  window.showStartupTip = () => {
    if (appearance.autoLaunch && !dialog.open) {
      runLaunch({ ...releaseExperience.launch, jitter: appearance.jitter }, () => tips[Reader.nextTip(tips.length)], () => {});
    }
  };
  dialog.addEventListener("cancel", event => event.preventDefault());

  setupImageCamera({
    screen,
    readConfig: () => ({ ...releaseExperience.camera, jitter: appearance.jitter }),
    varyAnimationTime,
  });
})();
