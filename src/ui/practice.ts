import { mountDiorama } from "../render/diorama";
import type { MarketLoad } from "../render/market-model";
import { basketOrder, canAdvance, nextOrder, LEVEL_GOAL, LEVELS, type GameState } from "../game/model";
import {
  answer, deal, expression, operators, ROUND_SIZE, type Focus, type Question, type Range,
} from "../game/practice";
import {
  loadOrders, MARKET_KEY, marketRound, newAttempt, openErrand, replayNumber, resetErrands, saveErrand,
  saveOrders, startRound, swapErrand, untouched, type ErrandDeck, type Phase,
} from "../game/farm-errands";
import {
  creditAnswer, emptyBook, flagForReview, type PracticeBook, recordSolution, REWARD_INTERVAL, reviewQuestions, saveBook,
} from "../game/practice-book";
import { cropArt, equation, feedbackArt } from "./arithmetic-art";
import { hudArtImage } from "./general-hud-art";
import { button, el, explanation, hintText, picture } from "./practice-visual";
import { fillPrompt } from "./prompt";
import "./practice.css";

const rangeLabels = new Map<Range, string>([["garden", "我的菜园"], [20, "20 以内"], [100, "99 以内"]]);
const focusLabels: Record<Focus, string> = {
  all: "混合", addSub: "加减", mulDiv: "乘除", steps: "两步题", "+": "+ 加法", "−": "− 减法", "×": "× 乘法", "÷": "÷ 除法",
};

function deliveries(questions: Question[], count: number) {
  return questions.map((q, i) => {
    const packet = el("span", i < count ? "packed" : "waiting");
    packet.append(feedbackArt("basket"));
    if (i < count) packet.append(cropArt(q.crop ?? "carrot"));
    return packet;
  });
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
  onMarketCorrect: () => void,
) {
  const dialog = document.querySelector<HTMLDialogElement>("#practiceDialog")!;
  const page = document.querySelector<HTMLElement>("#practicePage")!;
  const heading = document.querySelector<HTMLElement>("#practiceHeading")!;
  const choose = document.querySelector<HTMLButtonElement>("#choosePractice")!;
  const close = document.querySelector<HTMLButtonElement>("#closePractice")!;
  const stats = document.querySelector<HTMLButtonElement>("#statsPractice")!;
  const harvest = document.querySelector<HTMLButtonElement>("#harvestPractice")!;
  const reward = document.querySelector<HTMLDialogElement>("#flowerDialog")!;
  const meter = dialog.querySelector<HTMLElement>(".level-meter b")!;
  let round = startRound([]);
  let errand: ErrandDeck | undefined;
  let reloaded = (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined)?.type === "reload";
  let leaveMarket: (() => void) | undefined;
  let orders = loadOrders(localStorage);
  let redealOrders = reloaded && !!orders && untouched(orders);
  let origin: HTMLButtonElement | undefined;
  let selecting = false;
  let speaking = false;
  let stall: ReturnType<typeof mountDiorama> | undefined;
  let booth: HTMLElement | undefined;
  let load: MarketLoad | undefined;

  function foldStall() {
    stall?.dispose();
    stall = undefined;
    booth = undefined;
  }

  function moveGoods(delta:number) {
    const q = current();
    if (!q || !leaveMarket || !dialog.open || selecting || round.attempt.solved) return;
    const n = Math.min(99, Math.max(0, Number(round.attempt.digits)+delta));
    round.attempt.digits = String(n);
    round.attempt.notice = "";
    render();
  }

  function refreshStall() {
    const q = current();
    if (!leaveMarket || !q || selecting || !booth?.isConnected) {
      foldStall();
      return;
    }
    load = { question:q, count:round.attempt.solved ? answer(q) : Math.min(99,Number(round.attempt.digits)),
      size:round.questions.length, completed:round.independent.length, solved:round.attempt.solved };
    if (stall) stall.update();
    else {
      const host = booth;
      stall = mountDiorama(host,async () => {
        const { makeMarketModel } = await import("../render/market-model");
        return makeMarketModel(() => load!, moveGoods);
      });
    }
  }

  function preferences() { return round.settings ?? book.settings; }
  function current() { return round.questions[round.index]; }
  function save() { saveBook(localStorage, book); }

  function saveResult(milestone: boolean, afterCredit?: () => void) {
    save();
    if (leaveMarket) onMarketCorrect();
    else onCorrect();
    afterCredit?.();
    if (!milestone) return;
    reward.querySelector("h2")!.textContent = `你已经答对 ${book.flowers} 道题啦！`;
    reward.showModal();
  }

  function refresh() {
    meter.textContent = String(getGarden().stars);
  }

  function cancelSpeech() {
    if (speaking) window.speechSynthesis.cancel();
    speaking = false;
  }

  function begin() {
    selecting = false;
    dialog.showModal();
    render();
  }

  function offerStory(phase: Phase) {
    if (dialog.open) return true;
    const story = openErrand(getGarden(), phase, localStorage, reloaded);
    if (!story || book.credited.includes(story.deck.id)) return false;
    reloaded = false;
    errand = story.deck;
    round = story.round;
    begin();
    return true;
  }

  // The stall has its own delivery run. Returning to a saved run restores
  // the same choices, any typed digits and already packed baskets.
  function market(exit: () => void) {
    if (dialog.open) return;
    leaveMarket = exit;
    round = orders && !redealOrders && orders.index < orders.questions.length
      ? orders : marketRound(getGarden().level, orders?.settings ?? book.settings, !!orders || !!replayNumber(localStorage),
        undefined, orders?.questions[0]);
    redealOrders = false;
    begin();
  }

  function extra(from: HTMLButtonElement) {
    if (dialog.open) return;
    origin = from;
    from.closest("dialog")!.close();
    round = startRound(deal(getGarden(), { ...book.settings, range: "garden", focus: "all" }));
    begin();
  }

  stats.addEventListener("click", () => extra(stats));
  harvest.addEventListener("click", () => extra(harvest));
  close.addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => {
    cancelSpeech();
    foldStall();
    const exit = leaveMarket;
    const action = errand;
    const apply = action && action.phase !== "pick" && round.attempt.solved;
    leaveMarket = undefined;
    errand = undefined;
    round = startRound([]);
    if (origin) {
      origin.closest("dialog")!.showModal();
      origin.focus({ preventScroll: true });
      origin = undefined;
    } else if (exit) exit();
    else if (action) {
      if (apply) grow();
      document.getElementById("growBtn")?.focus({ preventScroll: true });
    }
    refresh();
  });
  choose.addEventListener("click", () => {
    if (errand) {
      if (round.attempt.solved || errand.pool.length < 2) return;
      round = swapErrand(errand);
    } else selecting = !selecting;
    render();
  });
  dialog.addEventListener("cancel", event => {
    if (selecting) { event.preventDefault(); selecting = false; render(); }
  });

  function practiceAgain(review = false) {
    const retry = review ? reviewQuestions(book) : undefined;
    round = leaveMarket ? marketRound(getGarden().level, preferences(), true, retry, round.questions[0])
      : retry ? startRound(retry, true) : startRound(deal(getGarden(), book.settings, Math.random, true));
    selecting = false;
    render();
  }

  function settingsPage() {
    const draft = { ...preferences() };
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
    const startButton = button(leaveMarket ? `接 ${ROUND_SIZE} 份新订单` : `开始 ${ROUND_SIZE} 题`, "practice-primary", () => {
      Object.assign(preferences(), draft);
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
    stars.append(...(leaveMarket ? deliveries(round.questions, round.independent.length) : levelStars(getGarden())));
    if (leaveMarket) {
      stars.classList.add("market-crates");
      title.textContent = `装好 ${total} 份货，送到集市啦！`;
    }
    const review = el("div", "practice-facts");
    round.questions.forEach((p, i) => {
      const line = el("div", "");
      line.append(feedbackArt(round.independent[i] ? "correct" : "seed"),
        el("b", "", `${expression(p).join(" ")} = ${answer(p)}`),
        el("span", "", round.independent[i] ? "自己算对" : "再练一练"));
      review.append(line);
    });
    const next = button(leaveMarket ? "再接 5 单" : "再来 5 题", "practice-primary", () => practiceAgain());
    const back = button(leaveMarket ? "回到全景" : origin === harvest ? "回到菜篮" : origin === stats ? "回到表格" : "回到菜园", "practice-option", () => dialog.close());
    const actions = el("div", "practice-summary-actions");
    actions.append(back, next);
    recap.append(stars, title);
    if (!leaveMarket && canAdvance(getGarden())) recap.append(nextLevelButton());
    else if (!leaveMarket && !getGarden().completed && !basketOrder(getGarden()).complete) {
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
    if (leaveMarket) {
      const n = round.independent.length;
      markers.classList.add("market-crates");
      markers.append(...deliveries(round.questions, n));
      row.append(el("b", "", "集市"), markers, el("span", "", `已装 ${n} / ${round.questions.length}`));
      row.title = `装第 ${round.index + 1} 份货`;
      return row;
    }
    markers.append(...levelStars(garden));
    const status = garden.completed ? "已通关" : `答对 ${garden.levelCorrect} / ${LEVEL_GOAL}`;
    row.append(el("b", "", `第 ${garden.level + 1} 关`), markers, el("span", "", status));
    row.title = `${p.source} · 本组第 ${round.index + 1} 题`;
    return row;
  }

  let showStallFor:Question|undefined;
  function help() {
    showStallFor=undefined;
    const p = current()!;
    round.attempt.hint = true;
    if (!p.first && p.op === "÷" && round.attempt.turns < answer(p)) round.attempt.turns++;
    round.attempt.notice = "";
    render(".practice-hint");
  }

  function submit(value: number) {
    const p = current();
    const attempt = round.attempt;
    if (!p || selecting || attempt.solved || (errand && book.credited.includes(errand.id))) return;
    if (value === answer(p)) {
      attempt.solved = true;
      const independent = !attempt.wrong.length && !attempt.hint;
      round.independent.push(independent);
      const milestone = recordSolution(book, p, independent, errand?.id);
      saveResult(milestone, () => render(errand ? ".garden-resume" : !leaveMarket && canAdvance(getGarden()) ? ".math-advance" : ".practice-next"));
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
    if (preferences().input === "choice") {
      preferences().input = "keypad";
      save();
    }
    a.digits = key === "⌫" ? a.digits.slice(0, -1) : (a.digits + key).replace(/^0+(?=\d)/, "").slice(0, leaveMarket ? 2 : 3);
    a.notice = "";
    render(`[data-key="${key}"]`);
  }

  function answers(p: Question) {
    const pad = preferences().input === "keypad";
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
    const pad = preferences().input === "keypad";
    const result = solved ? answer(p) : (pad || leaveMarket) && digits ? Number(digits) : "?";
    if (p.first) board.classList.add("two-step");
    const feedback = el("p", "practice-feedback");
    feedback.setAttribute("role", "status");
    board.append(progress(p), title);
    if (leaveMarket && !document.querySelector<HTMLInputElement>("#simple")?.checked) {
      booth ??= el("div", "market-stage");
      booth.setAttribute("aria-label","集市摊位，点菜筐加一个，点秤取回一个，拖动旋转");
      board.append(booth);
      if (hint && !solved) {
        board.classList.add("open-hint");
        // On a short screen the diagram and the stall share their space.
        // The same WebGL scene and basket order survive the switch.
        const toggle = button("", "market-swap", () => {
          showStallFor = showStallFor===p ? undefined : p;
          chooseView();
        });
        function chooseView() {
          const show = showStallFor===p;
          board.classList.toggle("show-stall",show);
          toggle.textContent = show ? "看图" : "看摊位";
        }
        chooseView();
        board.querySelector(".practice-progress b")!.after(toggle);
      }
    }
    if ((leaveMarket ? round.guided : getGarden().level === 0) || hint || solved) {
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
      work.append(feedback);
      if (errand) {
        const label = { sow: "播种", grow: "长大", pick: "继续收菜" }[errand.phase];
        work.append(button(label, "practice-primary garden-resume", () => dialog.close()));
      } else {
        const last = round.index + 1 === round.questions.length;
        const advance = button(leaveMarket ? (last ? "送货" : "接下一单") : last ? "本组小结" : "下一题",
          "practice-primary practice-next", next);
        if (!leaveMarket && canAdvance(getGarden())) {
          const actions = el("div", "advance-actions");
          actions.append(advance, nextLevelButton());
          work.append(actions);
        } else work.append(advance);
      }
    } else {
      const tools = el("div", "practice-tools");
      const read = button("听题", "practice-read", () => readAloud(p, feedback));
      read.prepend(hudArtImage("utility-speak"));
      const isDiv = !p.first && p.op === "÷";
      const helpBtn = button(isDiv ? "分一轮" : p.first ? "拆开算" : "看提示", "practice-hint", help);
      helpBtn.prepend(isDiv ? feedbackArt("basket") : hudArtImage("learning-hint"));
      helpBtn.disabled = isDiv ? turns === answer(p) : hint;
      const toggle = button(pad ? "选答案" : "自己填", "practice-toggle", () => {
        preferences().input = pad ? "choice" : "keypad";
        round.attempt.digits = "";
        save();
        render(".practice-toggle");
      });
      tools.append(read, helpBtn, toggle);
      const message = isDiv && turns ? p.perTurn?.(turns) ?? `分了 ${turns} 轮，每篮 ${turns} 棵，还剩 ${p.a - turns * p.b} 棵。`
        : hint ? hintText(p) : pad ? "填好数字，再按确定。"
        : leaveMarket ? "选对数量，装好这一篮。" : "选一个答案。";
      if (leaveMarket && booth && !hint && !notice) {
        feedback.append(el("span","market-instructions","点筐加一个，点秤取回。也可以直接答。"),
          el("span","market-backup",message));
      } else feedback.textContent = notice && hint ? `${notice} ${message}` : notice || message;
      if (notice) feedback.classList.add("try-again");
      work.append(tools, feedback);
      if (leaveMarket && !pad && digits) {
        const send = button(`按 ${digits} 装货`, "practice-primary market-serve", () => submit(Number(digits)));
        work.append(send);
      }
      work.append(answers(p));
    }
    page.append(board, work);
  }

  function render(focus = "") {
    cancelSpeech();
    refresh();
    if (leaveMarket) {
      orders = round;
      saveOrders(localStorage, orders);
    } else if (errand) saveErrand(localStorage, errand, round);
    dialog.dataset.mode = leaveMarket ? "market" : errand?.phase ?? "practice";
    heading.textContent = leaveMarket ? "集市装货" : errand ? { sow: "准备播种", grow: "照料菜苗", pick: "收菜装篮" }[errand.phase] : "菜园口算";
    close.setAttribute("aria-label", leaveMarket ? "回到全景，保留装货进度" : "退出答题");
    choose.hidden = !!errand && (round.attempt.solved || errand.pool.length < 2);
    choose.textContent = errand ? "换一题" : selecting ? "返回" : "选题";
    page.replaceChildren();
    const p = current();
    page.classList.toggle("is-task", !!p && !selecting);
    if (selecting) settingsPage();
    else if (!p) summary();
    else task(p);
    refreshStall();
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
    } else if (preferences().input === "keypad") {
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

  return { refresh, offerStory, market, credit(id: string) {
    if (book.credited.includes(id)) return false;
    saveResult(creditAnswer(book, id));
    return true;
  }, reset() {
    errand = undefined;
    orders = undefined;
    Object.assign(book, emptyBook());
    round = startRound([]);
    localStorage.removeItem(MARKET_KEY);
    resetErrands(localStorage);
    save();
  } };
}
