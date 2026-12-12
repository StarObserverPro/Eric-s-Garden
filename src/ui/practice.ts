import { basketOrder, MAX_STAGE, type GameState } from "../game/model";
import { countCare } from "../game/arithmetic";
import {
  answer, deal, expression, operators, pickingProblem, ROUND_SIZE, withChoices, type Focus, type Question, type Range,
} from "../game/practice";
import {
  creditAnswer, emptyBook, flagForReview, loadBook, recordSolution, REWARD_INTERVAL, reviewQuestions, saveBook,
} from "../game/practice-book";
import { equation, feedbackArt } from "./arithmetic-art";
import { hudArtImage } from "./general-hud-art";
import { button, el, explanation, hintText, picture } from "./practice-visual";
import { fillPrompt } from "./prompt";
import "./practice.css";

const rangeLabels = new Map<Range, string>([["garden", "我的菜园"], [20, "20 以内"], [100, "100 以内"]]);
const focusLabels: Record<Focus, string> = {
  all: "混合", addSub: "加减", mulDiv: "乘除", steps: "两步题", "+": "+ 加法", "−": "− 减法", "×": "× 乘法", "÷": "÷ 除法",
};

function newAttempt() {
  return { hint: false, wrong: [] as number[], turns: 0, digits: "", solved: false, notice: "" };
}

function start(questions: Question[], review = false) {
  return { questions, review, index: 0, independent: [] as boolean[], attempt: newAttempt() };
}

export function mountPractice(getGarden: () => GameState) {
  const dialog = document.querySelector<HTMLDialogElement>("#practiceDialog")!;
  const page = document.querySelector<HTMLElement>("#practicePage")!;
  const sign = document.querySelector<HTMLButtonElement>("#practiceBtn")!;
  const choose = document.querySelector<HTMLButtonElement>("#choosePractice")!;
  const close = document.querySelector<HTMLButtonElement>("#closePractice")!;
  const stats = document.querySelector<HTMLButtonElement>("#statsPractice")!;
  const harvest = document.querySelector<HTMLButtonElement>("#harvestPractice")!;
  const reward = document.querySelector<HTMLDialogElement>("#flowerDialog")!;
  const headline = sign.querySelector("b")!;
  let book = loadBook(localStorage);
  let round = start([]);
  let paused: { round: ReturnType<typeof start>; id: string } | undefined;
  let context = "";
  let origin: HTMLButtonElement | undefined;
  let selecting = false;
  let speaking = false;

  function current() { return round.questions[round.index]; }
  function save() { saveBook(localStorage, book); }

  function saveResult(milestone: boolean) {
    save();
    if (!milestone) return;
    reward.querySelector("h2")!.textContent = `你已经答对 ${book.flowers} 道题啦！`;
    reward.showModal();
  }

  function liveStory(garden: GameState) {
    if (!garden.level) return;
    const problem = pickingProblem(garden);
    if (!problem) return;
    const id = `pick-${garden.level}-${problem.b}`;
    if (!book.credited.includes(id)) return { problem, id };
  }

  // Tool changes and camera movement do not shuffle the problem on the sign.
  function refresh() {
    const garden = getGarden();
    const key = JSON.stringify([garden.level, garden.round, basketOrder(garden).collected,
      countCare(garden.plots, MAX_STAGE).watered, garden.sharing?.placements]);
    if (!round.questions.length || (context !== key && book.settings.range === "garden" && !round.review)) {
      round = start(deal(garden, book.settings));
    }
    context = key;
    const story = liveStory(garden);
    sign.classList.toggle("story", !!story);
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
    sign.setAttribute("aria-label", `练口算，${preview}`);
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
      paused = { round, id: story.id };
      round = start([withChoices(story.problem, Math.random, 20)]);
    } else if (from) {
      from.closest("dialog")!.close();
      // These two explicitly labelled shortcuts always refer to this order.
      round = start(deal(getGarden(), { ...book.settings, range: "garden", focus: "all" }));
    } else if (!current()) {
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

  function summary() {
    const recap = el("section", "practice-summary");
    const total = round.questions.length;
    const earned = round.independent.filter(Boolean).length;
    const title = el("h3", "", earned === total ? "这一组全靠自己算对啦！" : `${total} 道题都算对啦！`);
    const flowers = el("div", "practice-blooms");
    for (let i = 0; i < total; i++) {
      const flower = el("i", "garden-bloom");
      flower.style.animationDelay = `${i * 80}ms`;
      flowers.append(flower);
    }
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
    recap.append(flowers, title, review, actions, notebook());
    page.append(recap);
  }

  function progress(p: Question) {
    const row = el("div", "practice-progress");
    const markers = el("div", "practice-markers");
    markers.setAttribute("aria-hidden", "true");
    round.questions.forEach((_, i) => {
      const bud = el("span", "");
      if (i < round.independent.length) bud.append(el("i", "garden-bloom"));
      else if (i === round.index) bud.append(feedbackArt("seed"));
      markers.append(bud);
    });
    row.append(el("b", "", p.source), markers, el("span", "", `${round.index + 1} / ${round.questions.length}`));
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
      render(".practice-next");
      saveResult(milestone);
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
    if (paused) return dialog.close();
    round.index++;
    round.attempt = newAttempt();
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
      feedback.append(feedbackArt("correct"), el("span", "", explanation(p)));
      const advance = button(paused ? "继续收菜" : round.index + 1 === round.questions.length ? "看看我的收获" : "下一题 →", "practice-primary practice-next", next);
      work.append(feedback, advance);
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
      const message = isDiv && turns ? `分了 ${turns} 轮，每篮 ${turns} 棵，还剩 ${p.a - turns * p.b} 棵。`
        : hint ? hintText(p) : pad ? "填好数字，再按确定。" : "选一个答案。";
      feedback.textContent = notice && hint ? `${notice} ${message}` : notice || message;
      if (notice) feedback.classList.add("try-again");
      work.append(tools, feedback, answers(p));
    }
    page.append(board, work);
  }

  function render(focus = "") {
    cancelSpeech();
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

  return { refresh, credit(id: string) {
    saveResult(creditAnswer(book, id));
  }, reset() {
    paused = undefined;
    book = emptyBook();
    round = start([]);
    save();
  } };
}
