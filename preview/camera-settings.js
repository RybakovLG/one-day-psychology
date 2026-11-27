"use strict";

function setupCameraSettings({ form, load, save }) {
  const settingsKey = "image-camera";
  const fields = [
    ["scale", "Масштаб приближения", 1.4, "×", 1, .01],
    ["zoomTime", "Время приближения", .65, "с", 0, .01],
    ["driftTime", "Время движения камеры", 2, "с", 0, .01],
    ["distance", "Расстояние движения камеры", 42, "px", 0, 1],
    ["returnTime", "Время возврата", .75, "с", 0, .01],
    ["leadIn", "Начало движения до полного зума", .5, "с", 0, .01],
    ["tailOut", "Движение после начала отдаления", .5, "с", 0, .01],
  ];
  const saved = load(settingsKey, {});
  const fieldset = form.querySelector("fieldset");
  const inputs = new Map();
  for (const [key, label, initial, unit, min, step] of fields) {
    const row = document.createElement("label");
    row.className = "setting-row";
    const value = document.createElement("span");
    value.className = "setting-value";
    const input = document.createElement("input");
    input.name = key;
    input.type = "number";
    input.inputMode = "decimal";
    input.min = min;
    input.step = step;
    input.required = true;
    input.defaultValue = initial;
    if (Number.isFinite(saved[key])) input.value = saved[key];
    if (!input.validity.valid) input.value = input.defaultValue;
    inputs.set(key, input);
    value.append(input, unit);
    row.append(label, value);
    fieldset.append(row);
  }

  const readValues = () => Object.fromEntries([...inputs].map(([key, input]) => [key, input.valueAsNumber]));
  let config = readValues();
  function updateSettings() {
    config = readValues();
    save(settingsKey, config);
  }
  form.addEventListener("submit", event => event.preventDefault());
  form.addEventListener("input", () => {
    if (form.checkValidity()) updateSettings();
  });
  form.addEventListener("reset", event => {
    event.preventDefault();
    for (const input of inputs.values()) input.value = input.defaultValue;
    updateSettings();
  });

  return () => config;
}
