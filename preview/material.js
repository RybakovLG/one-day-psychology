"use strict";

(() => {
  const storagePrefix = "psychology-material-preview/";
  const fallbackStore = new Map();
  const root = document.documentElement;
  const screen = document.getElementById("screen");
  const screenPicker = document.getElementById("preview-screen");
  const dialog = document.getElementById("startup-tip");
  const header = document.querySelector(".app-page > header");
  const settingsPage = document.getElementById("admin-settings");
  const form = document.getElementById("launch-form");
  const cameraForm = document.getElementById("camera-form");
  let scene = "startup";
  let progress;

  function load(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem(storagePrefix + key)) ?? fallback;
    } catch {
      return fallbackStore.get(key) ?? fallback;
    }
  }

  function save(key, value) {
    try {
      localStorage.setItem(storagePrefix + key, JSON.stringify(value));
    } catch {
      fallbackStore.set(key, value);
    }
  }

  function today() {
    const date = new Date();
    return date.getFullYear() * 10_000 + (date.getMonth() + 1) * 100 + date.getDate();
  }

  function canRead() {
    return progress.read < topics.length && (progress.lastDay === null || today() > progress.lastDay);
  }

  function saveProgress() {
    if (scene === "startup" || scene === "today") save("progress", progress);
  }

  function chooseTip() {
    const tips = window.experienceAppearance.startupTips ?? startupTips;
    const seen = new Set(load("seen-tips", []));
    let available = tips.map((_, index) => index).filter(index => !seen.has(index));
    if (!available.length) {
      seen.clear();
      available = tips.map((_, index) => index);
    }
    const index = available[Math.floor(Math.random() * available.length)];
    seen.add(index);
    save("seen-tips", [...seen]);
    return tips[index];
  }

  const launchSettings = setupLaunchSettings({
    form,
    load,
    save,
    onRun() {
      screenPicker.value = "startup";
      showScene(true);
    },
  });
  const runLaunch = createLaunchAnimation({ root, page: document.querySelector(".app-page"), dialog, varyAnimationTime });
  const cameraValues = setupCameraSettings({ form: cameraForm, load, save });
  setupImageCamera({
    screen,
    example: document.getElementById("camera-example"),
    readConfig: () => ({ ...cameraValues(), jitter: window.experienceAppearance.jitter }),
    varyAnimationTime,
  });

  setupAdminSettings({ launchForm: form, cameraForm, load, save });

  function showScene(forceLaunch = false) {
    scene = screenPicker.value;
    const invalidLaunch = scene === "startup" && !form.checkValidity();
    if (invalidLaunch) screenPicker.value = scene = "admin";
    const configuring = scene === "admin";
    root.toggleAttribute("data-admin-view", configuring);
    header.hidden = screen.hidden = configuring;
    settingsPage.hidden = !configuring;
    if (configuring) {
      delete root.dataset.previewLoading;
      delete root.dataset.tone;
      window.scrollTo(0, 0);
      if (invalidLaunch) form.reportValidity();
      return;
    }

    const initialProgress = { read: 0, passed: 0, lastDay: null };
    if (scene === "startup" || scene === "today") progress = load("progress", initialProgress);
    else progress = { ...initialProgress, read: scene === "reading" ? 0 : 1 };
    window.openToday();
    if (scene === "topics") document.getElementById("days").click();
    if (scene === "about") document.getElementById("about").click();
    const finishLaunch = () => {
      screenPicker.value = "today";
      scene = "today";
    };
    if (scene === "startup" && (forceLaunch || window.experienceAppearance.autoLaunch)) {
      runLaunch({ ...launchSettings(), jitter: window.experienceAppearance.jitter }, chooseTip, finishLaunch);
    } else if (scene === "startup") finishLaunch();
    else document.activeElement?.blur();
    delete root.dataset.previewLoading;
  }

  progress = load("progress", { read: 0, passed: 0, lastDay: null });
  window.Reader = {
    state: () => JSON.stringify({ ...progress, available: canRead(), notifications: true, exact: true }),
    textSize: () => load("text-size", 2),
    saveTextSize: index => save("text-size", index),
    showTipOnLaunch: () => false,
    appVersion: () => "1.6",
    acceptAnswer(index) {
      progress.passed |= 1 << index;
      saveProgress();
    },
    markRead() {
      if (!canRead() || (progress.read > 0 && progress.passed !== 7)) return false;
      progress.read++;
      progress.passed = 0;
      progress.lastDay = today();
      saveProgress();
      return true;
    },
  };

  dialog.addEventListener("cancel", event => event.preventDefault());
  screenPicker.addEventListener("change", () => showScene(true));
  document.addEventListener("DOMContentLoaded", () => {
    const requestedScene = new URLSearchParams(location.search).get("screen");
    const initialScene = ["timing", "camera"].includes(requestedScene) ? "admin" : requestedScene;
    if ([...screenPicker.options].some(option => option.value === initialScene)) screenPicker.value = initialScene;
    showScene();
    if (requestedScene === "camera") document.getElementById("camera-settings").scrollIntoView();
  });

  setupReadingScroll(screen, () => window.experienceAppearance.scrollPercent / 100);
})();
