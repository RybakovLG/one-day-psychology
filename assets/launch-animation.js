"use strict";

function varyAnimationTime(milliseconds, percent = 25) {
  return Math.round(milliseconds * (1 + (Math.random() * 2 - 1) * percent / 100));
}

function createLaunchAnimation({ root, page, dialog, varyAnimationTime }) {
  const stages = ["background", "reveal", "approach", "hold", "fly", "gap", "arrival"];
  return (config, chooseTip, onFinish) => {
    let elapsed = 0;
    const times = Object.fromEntries(stages.map(key => {
      const nominal = Math.round(config[key] * 1000);
      elapsed += key === "gap" ? nominal : varyAnimationTime(nominal, config.jitter);
      return [key, elapsed];
    }));
    const duration = times.arrival;
    if (!duration) {
      onFinish();
      return;
    }

    const text = dialog.querySelector(".startup-text");
    text.textContent = chooseTip();
    text.hidden = false;
    dialog.style.setProperty("--tip-size", `${config.typeSize}px`);
    dialog.style.setProperty("--tip-width", `${config.typeWidth}ch`);
    dialog.style.setProperty("--tip-padding", `${config.horizontalPadding}px`);
    dialog.style.setProperty("--tip-line-height", config.typeLineHeight);
    root.dataset.launchActive = "";
    dialog.showModal();

    const animations = [];
    const finish = () => {
      dialog.close();
      delete root.dataset.launchActive;
      for (const animation of animations) animation.cancel();
      onFinish();
    };
    const transform = (x, y, percent) => `translate(${x}px, ${y}px) scale(${percent / 100})`;
    const initialTip = transform(config.tipX, config.tipY, config.startScale);
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const gentle = transform(config.tipX + config.approachX, config.tipY + config.approachY, config.approachScale);
      const fly = transform(config.tipX + config.flyX, config.tipY + config.flyY, config.flyScale);
      const initialPage = transform(config.pageX, config.pageY, config.pageScale);
      const flyEasing = "cubic-bezier(.55, .02, .82, .42)";
      const addAnimation = (node, frames) => {
        const keyframes = frames.map(({ time, ...frame }) => ({ ...frame, offset: time / duration }));
        const animation = node.animate(keyframes, { duration, fill: "both" });
        animations.push(animation);
        return animation;
      };
      addAnimation(dialog.querySelector(".launch-backdrop"), [
        { time: 0, opacity: 1 },
        { time: times.background, opacity: 0 },
        { time: duration, opacity: 0 },
      ]);
      addAnimation(text, [
        { time: 0, opacity: 0 },
        { time: times.background, opacity: 0 },
        { time: times.reveal, opacity: 1 },
        { time: times.hold, opacity: 1, easing: flyEasing },
        { time: times.fly, opacity: 0 },
        { time: duration, opacity: 0 },
      ]);
      addAnimation(text, [
        { time: 0, transform: initialTip },
        { time: times.background, transform: initialTip },
        { time: times.hold, transform: gentle, easing: flyEasing },
        { time: times.fly, transform: fly },
        { time: duration, transform: fly },
      ]);
      const arrival = addAnimation(page, [
        { time: 0, opacity: 0, transform: initialPage },
        { time: times.gap, opacity: 0, transform: initialPage, easing: "cubic-bezier(.2, .65, .35, 1)" },
        { time: duration, opacity: 1, transform: transform(0, 0, 100) },
      ]);
      arrival.onfinish = finish;
    } else {
      if (times.gap > times.fly) {
        window.setTimeout(() => { text.hidden = true; }, duration - (times.gap - times.fly));
      }
      window.setTimeout(finish, duration);
    }
  };
}
