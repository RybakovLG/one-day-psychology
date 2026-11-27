"use strict";

function setupLaunchSettings({ form, load, save, onRun }) {
  const phases = [
    ["background", "Появление фона", 1],
    ["reveal", "Появление текста", 2],
    ["approach", "Медленное приближение", 7],
    ["hold", "Продолжение приближения", 2],
    ["fly", "Пролёт и исчезновение текста", 1],
    ["gap", "Пауза перед интерфейсом", .5],
    ["arrival", "Появление интерфейса", 2],
  ];
  const typography = [
    ["typeSize", "Размер текста", 22, "px", 1, 1],
    ["typeWidth", "Максимальная ширина текста", 23, "ch", 1, 1],
    ["horizontalPadding", "Боковые поля", 12, "px", 0, 1],
    ["typeLineHeight", "Межстрочный интервал", 1.48, "×", .5, .01],
    ["tipX", "Начальное смещение по горизонтали", 0, "px", null, 1],
    ["tipY", "Начальное смещение по вертикали", 0, "px", null, 1],
  ];
  const motion = [
    ["startScale", "Масштаб текста в начале", 100, "%", 1, .1],
    ["approachScale", "Масштаб после медленного приближения", 105, "%", 1, .1],
    ["approachX", "Смещение при приближении по горизонтали", 0, "px", null, 1],
    ["approachY", "Смещение при приближении по вертикали", 0, "px", null, 1],
    ["flyScale", "Масштаб текста в конце пролёта", 260, "%", 1, .1],
    ["flyX", "Смещение в конце пролёта по горизонтали", 0, "px", null, 1],
    ["flyY", "Смещение в конце пролёта по вертикали", 0, "px", null, 1],
    ["pageScale", "Начальный масштаб интерфейса", 98.5, "%", 1, .1],
    ["pageX", "Начальное смещение интерфейса по горизонтали", 0, "px", null, 1],
    ["pageY", "Начальное смещение интерфейса по вертикали", 12, "px", null, 1],
  ];
  const fields = new Map();
  const ranges = new Map();
  const numberFormat = new Intl.NumberFormat("ru", { maximumFractionDigits: 2 });
  const totalLabel = document.createElement("output");
  const stored = load("launch-settings", {});

  function addFields(selector, definitions, showRange = false) {
    const fieldset = form.querySelector(selector);
    for (const [key, label, defaultValue, unit = "с", min = 0, step = .01] of definitions) {
      const row = document.createElement("label");
      row.className = "setting-row";
      const name = document.createElement("span");
      name.textContent = label;
      if (showRange) {
        const range = document.createElement("small");
        range.className = "setting-range";
        ranges.set(key, range);
        name.append(range);
      }
      const value = document.createElement("span");
      value.className = "setting-value";
      const input = document.createElement("input");
      input.type = "number";
      input.name = key;
      input.inputMode = "decimal";
      input.step = step;
      if (min !== null) input.min = min;
      input.required = true;
      input.defaultValue = defaultValue;
      if (Number.isFinite(stored[key])) input.value = stored[key];
      if (!input.validity.valid) input.value = defaultValue;
      fields.set(key, input);
      value.append(input, unit);
      row.append(name, value);
      fieldset.append(row);
    }
  }

  function values() {
    return Object.fromEntries([...fields].map(([key, input]) => [key, input.valueAsNumber]));
  }

  function updateRanges() {
    let elapsed = 0;
    for (const [key] of phases) {
      const duration = fields.get(key).valueAsNumber;
      if (!Number.isFinite(duration) || duration < 0) {
        elapsed = NaN;
      }
      const end = elapsed + duration;
      ranges.get(key).textContent = Number.isFinite(end)
        ? `${numberFormat.format(elapsed)}–${numberFormat.format(end)} с`
        : "";
      elapsed = end;
    }
    totalLabel.textContent = Number.isFinite(elapsed) ? `${numberFormat.format(elapsed)} с` : "—";
  }

  addFields("[data-launch-times]", phases, true);
  addFields("[data-launch-type]", typography);
  addFields("[data-launch-motion]", motion);
  const totalRow = document.createElement("div");
  totalRow.className = "setting-total";
  totalRow.append("Всего по настройкам", totalLabel);
  form.querySelector("[data-launch-times]").append(totalRow);
  updateRanges();

  form.addEventListener("input", () => {
    updateRanges();
    if (form.checkValidity()) save("launch-settings", values());
  });
  form.addEventListener("reset", event => {
    event.preventDefault();
    for (const input of fields.values()) input.value = input.defaultValue;
    updateRanges();
    save("launch-settings", values());
  });
  form.addEventListener("submit", event => {
    event.preventDefault();
    save("launch-settings", values());
    onRun();
  });

  return values;
}
