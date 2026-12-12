import { tierAt } from "../game/journey";
import { basketOrder, canAdvance, nextOrder, LEVEL_GOAL, LEVELS, MAX_STAGE, type GameState } from "../game/model";
import { growthProblem } from "../game/growth-problems";
import { countCare } from "../game/arithmetic";
import {
  answer, deal, expression, operators, pickingProblem, ROUND_SIZE, withChoices, type Focus, type Question, type Range,
} from "../game/practice";
import {
  creditAnswer, emptyBook, flagForReview, type PracticeBook, recordSolution, REWARD_INTERVAL, reviewQuestions, saveBook,
} from "../game/practice-book";
import { equation, feedbackArt } from "./arithmetic-art";
import { hudArtImage } from "./general-hud-art";
import { button, el, explanation, hintText, picture } from "./practice-visual";
import { fillPrompt } from "./prompt";
import "./practice.css";

const rangeLabels = new Map<Range, string>([["garden", "我的菜园"], [20, "20 以内"], [100, "99 以内"]]);
const focusLabels: Record<Focus, string> = {
  all: "混合", addSub: "加减", mulDiv: "乘除", steps: "两步题", "+": "+ 加法", "−": "− 减法", "×": "× 乘法", "÷": "÷ 除法",
};

function newAttempt() {
  return { hint: false, wrong: [] as number[], turns: 0, digits: "", solved: false, notice: "" };
}

function start(questions: Question[], review = false) {
  return { questions, review, index: 0, independent: [] as boolean[], attempt: newAttempt() };
}

function levelStars(state: GameState) {
  return Array.from({ length: LEVEL_GOAL }, (_, index) => {
    const star = el("span", index < state.levelCorrect ? "earned" : "pending");
    star.append(hudArtImage("reward-star"));
    return star;
  });
}

export function mountPractice(
  getGarden: () => GameState, book: PracticeBook, onCorrect: () => void, advance: () => void, grow: () => void,
) {
  const dialog = document.querySelector<HTMLDialogElement>("#practiceDialog")!;
  const page = document.querySelector<HTMLElement>("#practicePage")!;
  const sign = document.querySelector<HTMLButtonElement>("#practiceBtn")!;
  const choose = document.querySelector<HTMLButtonElement>("#choosePractice")!;
  const close = document.querySelector<HTMLButtonElement>("#closePractice")!;
  const stats = document.querySelector<HTMLButtonElement>("#statsPractice")!;
  const harvest = document.querySelector<HTMLButtonElement>("#harvestPractice")!;
  const reward = document.querySelector<HTMLDialogElement>("#flowerDialog")!;
  const headline = sign.querySelector("b")!;
  const meter = dialog.querySelector<HTMLElement>(".level-meter b")!;
  let level = getGarden().level;
  let round = start([]);
  let paused: { round: ReturnType<typeof start>; id: string; growth: boolean } | undefined;
  let context = "";
  let origin: HTMLButtonElement | undefined;
  let selecting = false;
  let speaking = false;

  function current() { return round.questions[round.index]; }
  function save() { saveBook(localStorage, book); }

  function saveResult(milestone: boolean, afterCredit?: () => void) {
    save();
    onCorrect();
    afterCredit?.();
    if (!milestone) return;
    reward.querySelector("h2")!.textContent = `你已经答对 ${book.flowers} 道题啦！`;
    reward.showModal();
  }

  function liveStory(garden: GameState) {
    if (!garden.level) return;
    const growth = growthProblem(garden);
    const problem = growth ?? pickingProblem(garden);
    if (!problem) return;
    const id = growth ? `grow-${garden.level}-${garden.round}` : `pick-${garden.level}-${problem.b}`;
    if (!book.credited.includes(id)) return { problem, id, growth: !!growth };
  }

  // Tool changes and camera movement do not shuffle the problem on the sign.
  function refresh() {
    const garden = getGarden();
    const key = JSON.stringify([garden.level, garden.round, basketOrder(garden).collected,
      countCare(garden.plots, MAX_STAGE).watered, garden.sharing?.placements]);
    if (level !== garden.level || !round.questions.length || (context !== key && book.settings.range === "garden" && !round.review)) {
      level = garden.level;
      round = start(deal(garden, book.settings, Math.random, !context && !!garden.levelCorrect));
    }
    context = key;
    sign.querySelector(".sign-stars")!.replaceChildren(...levelStars(garden));
    sign.querySelector(".go span")!.textContent = garden.levelCorrect || garden.completed ? "继续答题" : "去答题";
    const story = liveStory(garden);
    sign.classList.toggle("story", !!story);
    sign.classList.toggle("growth", !!story?.growth);
    sign.querySelector(".math-note")!.textContent = story?.growth ? "长大前算一算" : "数学闯关";
    if (story) {
      fillPrompt(headline, story.problem.prompt);
      sign.removeAttribute("aria-label");
      return;
    }
    const p = current();
    const preview = !p ? "再来一组" : round.attempt.solved ? "答对啦！"
      : garden.level ? "英文应用题" : `${expression(p).join(" ")} = ?`;
    headline.removeAttribute("lang");
    headline.classList.remove("word-problem");
    headline.textContent = preview;
    sign.classList.toggle("is-long", !!p?.first);
    sign.setAttribute("aria-label", `数学闯关，本关已答对 ${garden.levelCorrect} / ${LEVEL_GOAL} 题，${preview}`);
  }

  function cancelSpeech() {
    if (speaking) window.speechSynthesis.cancel();
    speaking = false;
  }

  function open(from?: HTMLButtonElement) {
    if (dialog.open) return;
    origin = from;
    const story = !from && liveStory(getGarden());
    if (story) {
      paused = { round, id: story.id, growth: story.growth };
      round = start([withChoices(story.problem, Math.random, [12, 20, 50, 99][tierAt(getGarden().level)])]);
    } else if (from) {
      from.closest("dialog")!.close();
      // These two explicitly labelled shortcuts always refer to this order.
      round = start(deal(getGarden(), { ...book.settings, range: "garden", focus: "all" }));
    } else if (current() && round.attempt.solved) {
      round.index++;
      round.attempt = newAttempt();
    }
    if (!current()) {
      round = start(deal(getGarden(), book.settings, Math.random, true));
    }
    selecting = false;
    dialog.showModal();
    render();
  }

  sign.addEventListener("click", () => open());
  stats.addEventListener("click", () => open(stats));
  harvest.addEventListener("click", () => open(harvest));
  close.addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => {
    cancelSpeech();
    const growNow = paused?.growth && round.attempt.solved;
    if (paused) {
      round = paused.round;
      paused = undefined;
    }
    if (origin) {
      origin.closest("dialog")!.showModal();
      origin.focus({ preventScroll: true });
      origin = undefined;
      round = start([]);
    } else sign.focus({ preventScroll: true });
    if (growNow) grow();
    refresh();
  });
  choose.addEventListener("click", () => { selecting = !selecting; render(); });
  dialog.addEventListener("cancel", event => {
    if (selecting) { event.preventDefault(); selecting = false; render(); }
  });

  function practiceAgain(review = false) {
    paused = undefined;
    round = review ? start(reviewQuestions(book), true)
      : start(deal(getGarden(), book.settings, Math.random, true));
    selecting = false;
    render();
  }

  function settingsPage() {
    const draft = { ...book.settings };
    const mode = el("section", "practice-settings");
    function picker<T extends string | number>(title: string, labels: Map<T, string>, selected: T, change: (t: T) => void) {
      const group = el("div", "practice-options");
      group.setAttribute("role", "group");
      group.setAttribute("aria-label", title);
      for (const [id, text] of labels) {
        const option = button(text, "practice-option", () => {
          change(id);
          for (const child of group.children) child.setAttribute("aria-pressed", String(child === option));
        });
        option.dataset.value = String(id);
        option.setAttribute("aria-pressed", String(id === selected));
        group.append(option);
      }
      mode.append(el("h3", "", title), group);
    }
    picker("用哪里的数？", rangeLabels, draft.range, v => draft.range = v);
    picker("练哪一种？", new Map(Object.entries(focusLabels) as [Focus, string][]), draft.focus, v => draft.focus = v);
    picker("怎么答？", new Map([["choice", "选答案"], ["keypad", "自己填"]]), draft.input, v => draft.input = v);
    const startButton = button(`开始 ${ROUND_SIZE} 题`, "practice-primary", () => {
      book.settings = draft;
      save();
      practiceAgain();
    });
    mode.append(startButton, notebook());
    page.append(mode);
  }

  function notebook() {
    const box = el("section", "practice-notes");
    const title = el("div", "practice-notes-title");
    title.append(el("h3", "", "口算小本本"), el("span", "", "独立答对 / 做完"));
    const results = el("div", "practice-tally");
    for (const op of operators) {
      const { solved, first } = book.tally[op];
      const cell = el("span", "");
      cell.append(el("b", "", op), document.createTextNode(solved ? `${first} / ${solved}` : "—"));
      results.append(cell);
    }
    const left = REWARD_INTERVAL - book.flowers % REWARD_INTERVAL;
    const progress = el("p", "reward-progress", `已答对 ${book.flowers} 题，再答对 ${left} 题就能找妈妈要小红花啦！`);
    box.append(title, results, progress);
    if (book.review.length) {
      const retry = button(`再练一练 · ${Math.min(book.review.length, ROUND_SIZE)} 题`, "practice-retry", () => practiceAgain(true));
      retry.prepend(feedbackArt("retry"));
      box.append(retry);
    }
    return box;
  }

  function nextLevelButton() {
    const last = getGarden().level === LEVELS.length - 1;
    const next = nextOrder(getGarden());
    return button(last ? "完成闯关 →" : next === getGarden().level + 1 ? "下一关 →" : `去第 ${next + 1} 关`, "math-advance", () => {
      if (!canAdvance(getGarden())) return;
      paused = undefined;
      origin = undefined;
      dialog.close();
      advance();
    });
  }

  function summary() {
    const recap = el("section", "practice-summary");
    const total = round.questions.length;
    const earned = round.independent.filter(Boolean).length;
    const title = el("h3", "", earned === total ? "这一组全靠自己算对啦！" : `${total} 道题都算对啦！`);
    const stars = el("div", "summary-stars");
    stars.append(...levelStars(getGarden()));
    const review = el("div", "practice-facts");
    round.questions.forEach((p, i) => {
      const line = el("div", "");
      line.append(feedbackArt(round.independent[i] ? "correct" : "seed"),
        el("b", "", `${expression(p).join(" ")} = ${answer(p)}`),
        el("span", "", round.independent[i] ? "自己算对" : "再练一练"));
      review.append(line);
    });
    const next = button("再来 5 题", "practice-primary", () => practiceAgain());
    const back = button(origin === harvest ? "回到菜篮" : origin === stats ? "回到表格" : "回到菜园", "practice-option", () => dialog.close());
    const actions = el("div", "practice-summary-actions");
    actions.append(back, next);
    recap.append(stars, title);
    if (canAdvance(getGarden())) recap.append(nextLevelButton());
    else if (!getGarden().completed && !basketOrder(getGarden()).complete) {
      recap.append(el("p", "", getGarden().planted ? "收齐这篮菜后，再做一道收获题吧！" : "回菜园播种吧，收齐后还有收获题！"));
      back.classList.add("practice-primary");
      next.classList.remove("practice-primary");
      next.classList.add("practice-option");
    }
    recap.append(review, actions, notebook());
    page.append(recap);
  }

  function progress(p: Question) {
    const row = el("div", "practice-progress");
    const markers = el("div", "practice-markers");
    markers.setAttribute("aria-hidden", "true");
    const garden = getGarden();
    markers.append(...levelStars(garden));
    const status = garden.completed ? "已通关" : `答对 ${garden.levelCorrect} / ${LEVEL_GOAL}`;
    row.append(el("b", "", `第 ${garden.level + 1} 关`), markers, el("span", "", status));
    row.title = `${p.source} · 本组第 ${round.index + 1} 题`;
    return row;
  }

  function help() {
    const p = current()!;
    round.attempt.hint = true;
    if (!p.first && p.op === "÷" && round.attempt.turns < answer(p)) round.attempt.turns++;
    round.attempt.notice = "";
    render(".practice-hint");
  }

  function submit(value: number) {
    const p = current();
    const attempt = round.attempt;
    if (!p || selecting || attempt.solved) return;
    if (value === answer(p)) {
      attempt.solved = true;
      const independent = !attempt.wrong.length && !attempt.hint;
      round.independent.push(independent);
      const milestone = recordSolution(book, p, independent, paused?.id);
      saveResult(milestone, () => render(canAdvance(getGarden()) ? ".math-advance" : paused ? ".garden-resume" : ".practice-next"));
    } else {
      flagForReview(book, p);
      save();
      if (!attempt.wrong.includes(value)) attempt.wrong.push(value);
      attempt.digits = "";
      attempt.notice = `${value} ${value < answer(p) ? "小了" : "大了"}，再试一次。`;
      if (attempt.wrong.length > 1 && p.op !== "÷") {
        attempt.hint = true;
        attempt.notice = "";
      }
      render(".practice-task");
    }
  }

  function typeDigit(key: string) {
    const a = round.attempt;
    if (book.settings.input === "choice") {
      book.settings.input = "keypad";
      save();
    }
    a.digits = key === "⌫" ? a.digits.slice(0, -1) : (a.digits + key).replace(/^0+(?=\d)/, "").slice(0, 3);
    a.notice = "";
    render(`[data-key="${key}"]`);
  }

  function answers(p: Question) {
    const pad = book.settings.input === "keypad";
    const options = el("div", pad ? "practice-keypad" : "practice-choices");
    if (pad) {
      for (const key of "123456789⌫0") {
        const k = button(key, "practice-key", () => typeDigit(key));
        k.dataset.key = key;
        if (key === "⌫") k.setAttribute("aria-label", "删除一位");
        options.append(k);
      }
      const ok = button("确定", "practice-primary", () => submit(Number(round.attempt.digits)));
      ok.disabled = !round.attempt.digits;
      options.append(ok);
    } else {
      for (const n of p.choices) {
        const choice = button(String(n), "practice-choice", () => submit(n));
        choice.disabled = round.attempt.wrong.includes(n);
        options.append(choice);
      }
    }
    return options;
  }

  function readAloud(p: Question, target: HTMLElement) {
    const fallback = () => { if (target.isConnected) target.textContent = "暂时读不了题，可以点提示。"; };
    if (!("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) return fallback();
    const voice = new SpeechSynthesisUtterance(p.prompt);
    voice.lang = "en-US";
    voice.rate = 0.84;
    voice.onerror = event => {
      if (event.error !== "canceled" && event.error !== "interrupted") fallback();
    };
    try {
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(voice);
      speaking = true;
    } catch { fallback(); }
  }

  function next() {
    if (!round.attempt.solved) return;
    if (paused) {
      // Going on to extra practice after solving a growth question still grows the plants.
      const growth = paused.growth;
      round = paused.round;
      paused = undefined;
      if (growth) grow();
      if (!current()) return practiceAgain();
    }
    if (round.attempt.solved) {
      round.index++;
      round.attempt = newAttempt();
    }
    render();
  }

  function task(p: Question) {
    const { solved, hint, turns, notice, digits } = round.attempt;
    const board = el("div", "practice-board");
    const title = el("h3", "practice-task");
    fillPrompt(title, p.prompt);
    title.tabIndex = -1;
    const pad = book.settings.input === "keypad";
    const result = solved ? answer(p) : pad && digits ? Number(digits) : "?";
    if (p.first) board.classList.add("two-step");
    const feedback = el("p", "practice-feedback");
    feedback.setAttribute("role", "status");
    board.append(progress(p), title);
    if (getGarden().level === 0 || hint || solved) {
      board.append(picture(p, hint, solved, turns), equation([...expression(p), "=", result], "practice-equation"));
    } else {
      const blank = el("output", "story-answer", String(result));
      blank.setAttribute("aria-label", "我的答案");
      board.append(blank);
    }
    const work = el("div", "practice-work");
    if (solved) {
      board.classList.add("is-solved");
      const point = el("span", "answer-point", "+1");
      point.prepend(hudArtImage("reward-star", "answer-star"));
      feedback.append(point, el("span", "", explanation(p)));
      const advance = button(!paused && round.index + 1 === round.questions.length ? "本组小结" : "下一题", "practice-primary practice-next", next);
      work.append(feedback);
      if (canAdvance(getGarden())) {
        const actions = el("div", "advance-actions");
        actions.append(advance, nextLevelButton());
        work.append(actions);
      } else if (paused || (!origin && !getGarden().completed && !basketOrder(getGarden()).complete && getGarden().levelCorrect >= LEVEL_GOAL)) {
        const actions = el("div", "advance-actions");
        const label = paused?.growth ? "长大" : paused ? "继续收菜" : getGarden().planted ? "回菜园" : "去播种";
        const back = button(label, "practice-primary garden-resume", () => dialog.close());
        actions.append(advance, back);
        work.append(actions);
      } else work.append(advance);
    } else {
      const tools = el("div", "practice-tools");
      const read = button("听题", "practice-read", () => readAloud(p, feedback));
      read.prepend(hudArtImage("utility-speak"));
      const isDiv = !p.first && p.op === "÷";
      const helpBtn = button(isDiv ? "分一轮" : p.first ? "拆开算" : "看提示", "practice-hint", help);
      helpBtn.prepend(isDiv ? feedbackArt("basket") : hudArtImage("learning-hint"));
      helpBtn.disabled = isDiv ? turns === answer(p) : hint;
      const toggle = button(pad ? "选答案" : "自己填", "practice-toggle", () => {
        book.settings.input = pad ? "choice" : "keypad";
        round.attempt.digits = "";
        save();
        render(".practice-toggle");
      });
      tools.append(read, helpBtn, toggle);
      const message = isDiv && turns ? p.perTurn?.(turns) ?? `分了 ${turns} 轮，每篮 ${turns} 棵，还剩 ${p.a - turns * p.b} 棵。`
        : hint ? hintText(p) : pad ? "填好数字，再按确定。" : "选一个答案。";
      feedback.textContent = notice && hint ? `${notice} ${message}` : notice || message;
      if (notice) feedback.classList.add("try-again");
      work.append(tools, feedback, answers(p));
    }
    page.append(board, work);
  }

  function render(focus = "") {
    cancelSpeech();
    meter.textContent = String(getGarden().stars);
    dialog.dataset.mode = paused?.growth ? "grow" : paused ? "pick" : "practice";
    choose.hidden = !!paused;
    choose.textContent = selecting ? "返回" : "选题";
    page.replaceChildren();
    const p = current();
    page.classList.toggle("is-task", !!p && !selecting);
    if (selecting) settingsPage();
    else if (!p) summary();
    else task(p);
    const target = focus && page.querySelector<HTMLElement>(focus);
    const fallback = page.querySelector<HTMLElement>("h3")!;
    fallback.tabIndex = -1;
    (target && !target.matches(":disabled") ? target : fallback).focus({ preventScroll: true });
    dialog.scrollTop = 0;
  }

  dialog.addEventListener("keydown", event => {
    if (selecting || !current() || event.ctrlKey || event.altKey || event.metaKey) return;
    if ((event.key === "Enter" || event.key === " ") && event.repeat) { event.preventDefault(); return; }
    if (round.attempt.solved) return;
    if (/^[0-9]$/.test(event.key)) {
      event.preventDefault();
      typeDigit(event.key);
    } else if (book.settings.input === "keypad") {
      if (event.key === "Backspace") {
        event.preventDefault();
        typeDigit("⌫");
      } else if (event.key === "Enter" && (event.target as Element).closest(".practice-keypad,.practice-task")
          && (round.attempt.digits || !(event.target as Element).matches(".practice-key"))) {
        event.preventDefault();
        if (round.attempt.digits) submit(Number(round.attempt.digits));
      }
    }
  });

  function offerStory(phase: "grow" | "pick") {
    const story = liveStory(getGarden());
    if (!story || story.growth !== (phase === "grow")) return false;
    open();
    return true;
  }

  return { refresh, offerStory, credit(id: string) {
    if (book.credited.includes(id)) return false;
    saveResult(creditAnswer(book, id));
    return true;
  }, reset() {
    paused = undefined;
    context = "";
    book = emptyBook();
    round = start([]);
    save();
  } };
}
