"use strict";

const screen = document.querySelector("#screen");
const listButton = document.querySelector("#days");
const announcement = document.querySelector("#announcement");
const smaller = document.querySelector("#smaller");
const larger = document.querySelector("#larger");
const aboutButton = document.querySelector("#about");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const root = document.documentElement;
const textSizes = [0.85, 0.95, 1, 1.15, 1.3, 1.5];
let textSize = Reader.textSize();
const finishedQuiz = 7;
let view = { kind: "today" };
let feedback;
let lastState;
let screenTransition;

function setTextSize(index) {
  textSize = index;
  root.style.setProperty("--text-scale", textSizes[index]);
  smaller.disabled = index === 0;
  larger.disabled = index === textSizes.length - 1;
}

function changeTextSize(step) {
  const index = textSize + step;
  Reader.saveTextSize(index);
  setTextSize(index);
}

smaller.addEventListener("click", () => changeTextSize(-1));
larger.addEventListener("click", () => changeTextSize(1));
setTextSize(textSize);

function state() {
  return JSON.parse(Reader.state());
}

function add(container, tag, value, className) {
  const element = document.createElement(tag);
  if (value) element.textContent = value;
  if (className) element.className = className;
  container.append(element);
  return element;
}

function button(container, label, action, className) {
  const element = add(container, "button", label, className);
  element.type = "button";
  element.addEventListener("click", action);
  return element;
}

function navigate(destination, message = "") {
  screenTransition?.cancel();
  view = destination;
  feedback = undefined;
  render();
  window.scrollTo(0, 0);
  screen.querySelector("h1")?.focus({ preventScroll: true });
  if (!reduceMotion.matches) {
    screenTransition = screen.animate([
      { opacity: 0, transform: "translateY(4px)" },
      { opacity: 1, transform: "translateY(0)" },
    ], { duration: window.experienceAppearance?.navigationMs ?? 180, easing: "cubic-bezier(.2, 0, 0, 1)" });
  }
  announcement.textContent = message;
}

window.openToday = () => navigate({ kind: "today" });
window.goBack = () => {
  if (view.kind === "today") return false;
  navigate(view.kind === "about" ? view.from : { kind: view.kind === "days" ? "today" : "days" });
  return true;
};
listButton.addEventListener("click", () => {
  if (view.kind === "days") window.openToday();
  else navigate({ kind: "days" });
});
aboutButton.addEventListener("click", () => {
  if (view.kind === "about") window.goBack();
  else navigate({ kind: "about", from: view });
});

function heading(label, title) {
  if (label) add(screen, "p", label, "meta");
  add(screen, "h1", title).tabIndex = -1;
}

function renderTopic(index, current) {
  const topic = topics[index];
  heading(`День ${index + 1} из ${topics.length}`, topic.title);
  add(screen, "p", topic.definition, "definition");
  const image = add(screen, "img", "", "cover");
  image.alt = topic.alt;
  image.width = 1536;
  image.height = 1024;
  image.addEventListener("error", () => { image.src = `day-${index + 1}.jpg`; }, { once: true });
  const format = window.previewIllustrationFormat ?? window.experienceAppearance?.format ?? "avif";
  image.src = `day-${index + 1}.${format}`;
  topic.body.forEach(paragraph => add(screen, "p", paragraph));
  const reflection = add(screen, "section", "", "reflection");
  add(reflection, "h2", "Вопрос для размышления");
  add(reflection, "p", topic.reflection);

  if (current) {
    button(screen, "Прочитано", () => {
      Reader.markRead();
      window.openToday();
    }, "primary");
  }
}

function renderQuiz(progress) {
  const questions = quizzes[progress.read];
  const index = questions.findIndex((_, position) => !(progress.passed & (1 << position)));
  const [question, choices, correct, hint] = questions[index];
  heading(`День ${progress.read + 1} · вопрос ${index + 1} из ${questions.length}`, question);
  const status = add(screen, "p", feedback?.hint ?? (index > 0 ? "Предыдущий ответ верный." : ""), "feedback");
  status.setAttribute("role", "status");
  choices.forEach((choice, position) => {
    const option = button(screen, choice, () => {
      if (position === correct) {
        Reader.acceptAnswer(index);
        navigate({ kind: "today" }, index === questions.length - 1 ? "Проверка пройдена." : "Верно.");
        return;
      }
      feedback = { position, hint };
      screen.querySelectorAll(".answer").forEach((answer, answerIndex) => {
        answer.setAttribute("aria-pressed", String(answerIndex === position));
      });
      status.textContent = hint;
    }, "answer");
    option.setAttribute("aria-pressed", String(feedback?.position === position));
  });
}

function renderDays(progress) {
  heading(`${progress.read} из ${topics.length} прочитано`, "Все темы");
  const list = add(screen, "ol", "", "day-list");
  topics.forEach((topic, index) => {
    const item = add(list, "li");
    const current = index === progress.read && progress.available;
    const read = index < progress.read;
    const unlocked = read || current;
    const needsQuiz = current && index > 0 && progress.passed !== finishedQuiz;
    const row = button(item, "", () => {
      if (current) window.openToday();
      else navigate({ kind: "topic", index });
    }, "day");
    row.disabled = !unlocked;
    const dot = add(row, "span", "", "day-dot");
    dot.dataset.tone = String(index + 1);
    dot.setAttribute("aria-hidden", "true");
    const label = add(row, "span", "", "day-text");
    add(label, "strong", topic.title);
    const dayLabel = unlocked ? `День ${index + 1}` : `На ${index + 1}-й день`;
    add(label, "span", needsQuiz ? `${dayLabel}. Сначала проверка` : dayLabel, "day-label");
  });
}

function renderReminderSettings(progress) {
  if (progress.read === topics.length || (progress.notifications && progress.exact)) return;
  const notice = add(screen, "section", "", "notice");
  const message = progress.notifications
    ? "Разреши точные напоминания в Android, чтобы получать их в 08:00 и 22:00."
    : "Разреши уведомления, чтобы получать напоминания о чтении в 08:00 и 22:00.";
  add(notice, "p", message);
  button(notice, progress.notifications ? "Разрешить точные напоминания" : "Включить уведомления",
    () => Reader.enableReminders());
}

function renderAbout() {
  heading("", "О приложении");
  const identity = add(screen, "div", "", "about-identity");
  const image = add(identity, "img", "", "about-icon");
  const aboutIcon = window.experienceAppearance?.aboutIcon ?? "28b";
  image.src = `about-${aboutIcon}.png`;
  image.alt = aboutIcon === "28c" ? "Портрет мужчины в очках на зелёном фоне" : "Портрет мужчины в очках на оранжевом фоне";
  const caption = add(identity, "div");
  add(caption, "strong", "Психология на день");
  add(caption, "p", `Версия ${Reader.appVersion()}`, "meta");
  for (const paragraph of window.experienceAppearance?.aboutParagraphs ?? aboutParagraphs) add(screen, "p", paragraph, "about-prose");
  button(screen, "Назад", window.goBack);
}

function render(progress = state()) {
  lastState = JSON.stringify(progress);
  screen.replaceChildren();
  listButton.textContent = view.kind === "days" ? "Сегодня" : "Все темы";
  aboutButton.setAttribute("aria-expanded", String(view.kind === "about"));
  if (view.kind === "topic") root.dataset.tone = String(view.index + 1);
  else if (view.kind === "today" && progress.available && progress.read < topics.length) {
    root.dataset.tone = String(progress.read + 1);
  } else delete root.dataset.tone;

  if (view.kind === "days") renderDays(progress);
  else if (view.kind === "about") renderAbout();
  else if (view.kind === "topic" && view.index < progress.read) renderTopic(view.index, false);
  else if (progress.read === topics.length) {
    heading("", "Все семь тем прочитаны");
    add(screen, "p", "К любому материалу можно вернуться из списка тем.");
    button(screen, "Перечитать темы", () => navigate({ kind: "days" }), "primary");
  } else if (!progress.available) {
    heading(`Прочитано ${progress.read} из ${topics.length}`, "Продолжим завтра");
    add(screen, "p", "Завтра откроется проверка по прочитанному. После неё станет доступна следующая тема.");
  } else if (progress.read > 0 && progress.passed !== finishedQuiz) renderQuiz(progress);
  else renderTopic(progress.read, true);
  if (view.kind === "today") renderReminderSettings(progress);
}

window.refreshReader = () => {
  const progress = state();
  if (JSON.stringify(progress) !== lastState) render(progress);
};

render();
if (Reader.showTipOnLaunch()) window.showStartupTip?.();
delete root.dataset.appLoading;
window.setInterval(window.refreshReader, 15_000);
