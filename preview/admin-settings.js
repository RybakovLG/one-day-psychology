"use strict";

function setupAdminSettings({ launchForm, cameraForm, load, save }) {
  const form = document.getElementById("appearance-form");
  const slot = document.getElementById("admin-slot");
  const name = document.getElementById("admin-name");
  const status = document.getElementById("admin-status");
  const loadButton = document.getElementById("admin-load");
  const activateButton = document.getElementById("admin-activate");
  let archive = load("admin-versions", { active: null, versions: [] });
  const initial = { ...appearanceDefaults, ...load("appearance", {}) };
  const fields = new Map();
  const aboutCopy = document.getElementById("admin-about-copy");
  const tipCopy = document.getElementById("admin-tip-copy");
  const tipCount = document.getElementById("admin-tip-count");
  aboutCopy.value = (initial.aboutParagraphs ?? aboutParagraphs).join("\n\n");
  tipCopy.value = (initial.startupTips ?? startupTips).join("\n");

  function field(parent, key, title, value, options) {
    const label = document.createElement("label");
    label.className = "setting-row";
    const caption = document.createElement("span");
    caption.textContent = title;
    const controls = document.createElement("span");
    controls.className = "setting-value";
    const input = document.createElement(options?.choices ? "select" : "input");
    input.name = key;
    if (options?.choices) {
      for (const [option, text] of options.choices) input.add(new Option(text, option));
      input.value = value;
    } else if (typeof value === "boolean") {
      input.type = "checkbox";
      input.checked = value;
    } else if (typeof value === "number") {
      input.type = "number";
      input.min = options.min;
      input.max = options.max;
      input.step = options.step ?? 1;
      input.value = value;
      input.required = true;
    } else {
      input.type = "color";
      input.value = value;
    }
    controls.append(input);
    if (options?.unit) controls.append(options.unit);
    label.append(caption, controls);
    parent.append(label);
    fields.set(key, input);
  }

  const reading = form.querySelector('[data-appearance="reading"]');
  for (const [key, title, min, max, unit, step] of [
    ["gutter", "Боковые поля", 0, 80, "px"], ["width", "Максимальная ширина текста", 280, 900, "px"],
    ["fontSize", "Базовый размер Literata", 12, 34, "px"], ["lineHeight", "Межстрочный интервал", 1, 3, "×", .01],
    ["paragraphGap", "Интервал между абзацами", 0, 5, "em", .01], ["sectionGap", "Отступ у крупных блоков", 0, 6, "em", .01],
    ["imageTop", "Отступ над иллюстрацией", 0, 100, "px"], ["imageBottom", "Отступ под иллюстрацией", 0, 100, "px"],
    ["navigationMs", "Длительность перехода экрана", 0, 2000, "мс"],
    ["scrollPercent", "Расстояние вертикального свайпа", 10, 100, "%"],
    ["jitter", "Разброс времени анимаций", 0, 75, "±%"],
  ]) field(reading, key, title, initial[key], { min, max, unit, step });
  for (const [key, title] of [
    ["autoLaunch", "Показывать заставку при запуске"], ["launchItalic", "Курсив на заставке"],
    ["aboutItalic", "Курсив в «О приложении»"], ["tonalText", "Подбирать оттенок текста к фону"],
  ]) field(reading, key, title, initial[key]);

  const images = form.querySelector('[data-appearance="images"]');
  field(images, "format", "Формат для APK", initial.format, { choices: [["avif", "AVIF"], ["webp", "WebP"], ["jpg", "JPEG"], ["png", "Исходный PNG"]] });
  field(images, "quality", "Качество сжатия", initial.quality, { min: 50, max: 100, unit: "из 100" });
  const iconOptions = { choices: [["28c", "28C · зелёный"], ["28b", "28B · оранжевый"]] };
  field(images, "launcherIcon", "Ярлык Android", initial.launcherIcon, iconOptions);
  field(images, "aboutIcon", "Портрет в «О приложении»", initial.aboutIcon, iconOptions);

  const themes = form.querySelector('[data-appearance="themes"]');
  field(themes, "maskEnabled", "Маска «Волна»", initial.maskEnabled);
  field(themes, "maskPercent", "Глубина изгибов", initial.maskPercent, { min: 0, max: 100, unit: "%" });
  const themeGrid = document.createElement("div");
  themeGrid.className = "theme-settings";
  themes.append(themeGrid);
  for (const [index, topic] of topics.entries()) {
    const group = document.createElement("fieldset");
    const title = document.createElement("legend");
    title.textContent = topic.title;
    group.append(title);
    themeGrid.append(group);
    const theme = initial.colors[index] ?? appearanceDefaults.colors[index];
    for (const [key, label] of [["background", "Фон"], ["accent", "Акцент"], ["surface", "Кнопки"]]) {
      field(group, `${index}.${key}`, label, theme[key]);
    }
    field(group, `${index}.top`, "Верхняя волна", theme.top, { min: 30, max: 75, unit: "%" });
    field(group, `${index}.bottom`, "Нижняя волна", theme.bottom, { min: 25, max: 68, unit: "%" });
  }

  function appearanceValues() {
    const values = {
      colors: appearanceDefaults.colors.map(() => ({})),
      aboutParagraphs: aboutCopy.value.split(/\n\s*\n/).map(text => text.trim()).filter(Boolean),
      startupTips: tipCopy.value.split(/\n/).map(text => text.trim()).filter(Boolean),
    };
    for (const [key, input] of fields) {
      const value = input.type === "checkbox" ? input.checked : input.type === "number" ? input.valueAsNumber : input.value;
      const [index, property] = key.split(".");
      if (property) values.colors[Number(index)][property] = value;
      else values[key] = value;
    }
    return values;
  }

  const fieldNumbers = source => Object.fromEntries([...source.querySelectorAll("input[name]")].map(input => [input.name, input.valueAsNumber]));

  function applyDraft() {
    const tips = tipCopy.value.split(/\n/).filter(text => text.trim());
    tipCount.textContent = `${tips.length} из 50 советов`;
    tipCopy.setCustomValidity(tips.length === 50 ? "" : "Для заставки нужно ровно 50 советов.");
    aboutCopy.setCustomValidity(aboutCopy.value.trim() ? "" : "Добавь текст для «О приложении».");
    if (!form.checkValidity()) return;
    const appearance = applyExperienceAppearance(appearanceValues());
    window.previewIllustrationFormat = appearance.format === "avif" && appearance.quality === 80 ? "avif" : "png";
    const example = document.getElementById("camera-example");
    const source = `day-1.${window.previewIllustrationFormat}`;
    if (example.getAttribute("src") !== source) example.src = source;
    save("appearance", appearance);
  }

  function installValues(preset) {
    for (const [source, values] of [[launchForm, preset.launch], [cameraForm, preset.camera]]) {
      for (const input of source.querySelectorAll("input[name]")) {
        if (Number.isFinite(values?.[input.name])) input.value = values[input.name];
        if (!input.validity.valid) input.value = input.defaultValue;
      }
      source.dispatchEvent(new Event("input", { bubbles: true }));
    }
    if (preset.appearance) {
      if (Array.isArray(preset.appearance.aboutParagraphs)) aboutCopy.value = preset.appearance.aboutParagraphs.join("\n\n");
      if (Array.isArray(preset.appearance.startupTips)) tipCopy.value = preset.appearance.startupTips.join("\n");
      for (const [key, input] of fields) {
        const [index, property] = key.split(".");
        const value = property ? preset.appearance.colors?.[index]?.[property] : preset.appearance[key];
        if (value === undefined) continue;
        if (input.type === "checkbox") input.checked = value === true;
        else {
          const previous = input.value;
          input.value = value;
          if (!input.value || !input.validity.valid) input.value = previous;
        }
      }
      applyDraft();
    }
  }

  const findVersion = id => archive.versions.find(item => item.id === id);
  function syncSlots() {
    const id = Number(slot.value);
    const current = findVersion(id);
    name.value = current?.name ?? `Версия ${id}`;
    loadButton.disabled = !current;
    activateButton.disabled = !current || id === archive.active;
    for (const option of slot.options) {
      const version = findVersion(Number(option.value));
      option.textContent = version ? `${option.value}. ${version.name}` : `${option.value}. Пусто`;
    }
    const active = findVersion(archive.active);
    status.textContent = active ? `Для сборки выбрана «${active.name}».` : "Сохранённых версий пока нет.";
  }

  function downloadArchive() {
    const file = new Blob([JSON.stringify(archive, null, 2) + "\n"], { type: "application/json" });
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = "one-day-psychology-admin.json";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function archiveForBuild(versions, active) {
    archive = { schema: 1, savedAt: new Date().toISOString(), active, versions };
    save("admin-versions", archive);
    syncSlots();
    downloadArchive();
  }

  document.getElementById("admin-save").addEventListener("click", () => {
    if (![launchForm, cameraForm, form].every(item => item.checkValidity())) {
      status.textContent = "Проверь значения в полях перед сохранением.";
      return;
    }
    const id = Number(slot.value);
    const version = {
      id, name: name.value.trim() || `Версия ${id}`,
      launch: fieldNumbers(launchForm), camera: fieldNumbers(cameraForm), appearance: appearanceValues(),
    };
    const versions = [...archive.versions.filter(item => item.id !== id), version].sort((a, b) => a.id - b.id);
    archiveForBuild(versions, id);
    status.textContent = `«${version.name}» сохранена для сборки. Файл отправлен в загрузки.`;
  });

  activateButton.addEventListener("click", () => {
    const version = findVersion(Number(slot.value));
    if (version) archiveForBuild(archive.versions, version.id);
  });

  document.getElementById("admin-import").addEventListener("change", async event => {
    const file = event.target.files[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (parsed.schema === 1 && Array.isArray(parsed.versions) && parsed.versions.length <= 3) {
        const active = parsed.versions.find(version => version.id === parsed.active);
        if (!active || !active.launch || !active.camera || !active.appearance ||
            !parsed.versions.every(version => [1, 2, 3].includes(version.id)) ||
            new Set(parsed.versions.map(version => version.id)).size !== parsed.versions.length) throw Error();
        archive = parsed;
        save("admin-versions", archive);
        slot.value = active.id;
        installValues(active);
        syncSlots();
      } else if (parsed.launch && parsed.camera) {
        installValues(parsed);
        status.textContent = "Настройки заставки и камеры загружены. Выбери слот и сохрани версию.";
      } else throw Error();
    } catch {
      status.textContent = "Не удалось прочитать файл настроек.";
    }
    event.target.value = "";
  });

  loadButton.addEventListener("click", () => {
    const current = findVersion(Number(slot.value));
    if (current) {
      installValues(current);
      status.textContent = `Поля заполнены из версии «${current.name}».`;
    }
  });
  slot.addEventListener("change", syncSlots);
  form.addEventListener("input", applyDraft);
  form.addEventListener("submit", event => event.preventDefault());
  if (archive.active) slot.value = archive.active;
  syncSlots();
  applyDraft();
}
