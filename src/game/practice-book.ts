import { JOURNEY_LENGTH, oldOrderIndex } from "./journey";
import { answer, extraProblem, factKey, focusGroups, operators, ROUND_SIZE, twoStepProblem, withChoices,
  type Fact, type Operator, type Settings } from "./practice";
import type { StorageLike } from "./model";

export const BOOK_KEY = "eric-garden-practice-v1";
const MAX_REVIEW = 24;
export const REWARD_INTERVAL = 10;
interface Tally { solved: number; first: number }
export interface PracticeBook {
  journeySize: number;
  settings: Settings;
  tally: Record<Operator, Tally>;
  review: Fact[];
  // v1 stored one flower per solved exercise. Keep the existing total on upgrade.
  flowers: number;
  credited: string[];
}

export function emptyBook(): PracticeBook {
  const tally = () => ({ solved: 0, first: 0 });
  return {
    journeySize: JOURNEY_LENGTH,
    settings: { range: "garden", focus: "all", input: "choice" },
    tally: { "+": tally(), "−": tally(), "×": tally(), "÷": tally() },
    review: [], flowers: 0, credited: [],
  };
}

function count(value: unknown): number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : 0;
}

function isCalculation(value: unknown): value is Fact {
  if (!value || typeof value !== "object") return false;
  const { a, op, b } = value as Fact;
  if (!operators.includes(op) || count(a) !== a || count(b) !== b || a > 99 || b > 99) return false;
  const result = answer({ a, op, b });
  if (!Number.isInteger(result) || result < 0 || result > 99) return false;
  if (op === "×") return a >= 2 && b >= 2 && a <= 9 && b <= 9;
  if (op === "÷") return b >= 2 && b <= 9 && result >= 2 && result <= 9;
  return true;
}

export function isFact(value: unknown): value is Fact {
  if (!isCalculation(value)) return false;
  const { a, op, b, first } = value;
  if (first === undefined) return true;
  if (!isCalculation(first)) return false;
  if (op === "÷" || op === "×") return first.op === (op === "÷" ? "+" : "−") && answer(first) === a;
  return (first.op === "×" || (op === "+" && first.op === "÷")) && answer(first) === b;
}

// Never persist prompts, answer choices or plot data. A missed fact becomes a
// fresh practice problem even if the garden has since advanced to another level.
export function loadBook(storage: StorageLike): PracticeBook {
  const book = emptyBook();
  try {
    const data = JSON.parse(storage.getItem(BOOK_KEY) ?? "{}") as Partial<PracticeBook>;
    const settings = data.settings;
    if (settings?.range === 20 || settings?.range === 100) book.settings.range = settings.range;
    if (typeof settings?.focus === "string" && Object.hasOwn(focusGroups, settings.focus)) book.settings.focus = settings.focus;
    if (settings?.input === "keypad") book.settings.input = "keypad";
    book.flowers = count(data.flowers);
    if (Array.isArray(data.credited)) {
      const seen = new Set<string>();
      for (const key of data.credited) {
        if (typeof key !== "string" || !/^(?:table-\d{1,2}-(?:target|collected)|share-\d{1,2}|sow-\d{1,2}|pick-\d{1,2}-(?:[1-9]|1[01])|grow-\d{1,2}-[1-3])$/.test(key)) continue;
        const parts = key.split("-");
        const level = Number(parts[1]);
        if (level >= JOURNEY_LENGTH || (data.journeySize === undefined && level >= 20)) continue;
        parts[1] = String(data.journeySize === undefined ? oldOrderIndex(level) : level);
        seen.add(parts.join("-"));
      }
      book.credited = [...seen];
    }
    for (const op of operators) {
      const solved = count(data.tally?.[op]?.solved);
      book.tally[op] = { solved, first: Math.min(solved, count(data.tally?.[op]?.first)) };
    }
    if (Array.isArray(data.review)) {
      for (const item of data.review.slice(-MAX_REVIEW)) if (isFact(item)) flagForReview(book, item);
    }
  } catch { /* An unavailable or corrupt notebook never blocks the garden. */ }
  return book;
}

export function saveBook(storage: StorageLike, book: PracticeBook): void {
  try { storage.setItem(BOOK_KEY, JSON.stringify(book)); } catch { /* Session-only practice. */ }
}

export function flagForReview(book: PracticeBook, { a, op, b, first }: Fact): void {
  const fact: Fact = { a, op, b };
  if (first) fact.first = { a: first.a, op: first.op, b: first.b };
  book.review = book.review.filter(old => factKey(old) !== factKey(fact));
  book.review.push(fact);
  if (book.review.length > MAX_REVIEW) book.review.shift();
}

// Fixed garden activities can be reopened. A fresh drill is a new attempt.
export function creditAnswer(book: PracticeBook, fixedId?: string): boolean {
  if (fixedId) {
    if (book.credited.includes(fixedId)) return false;
    book.credited.push(fixedId);
  }
  book.flowers++;
  return book.flowers % REWARD_INTERVAL === 0;
}

export function recordSolution(book: PracticeBook, fact: Fact, independent: boolean, fixedId?: string): boolean {
  if (fixedId && book.credited.includes(fixedId)) return false;
  const tally = book.tally[fact.op];
  tally.solved++;
  if (independent) {
    tally.first++;
    book.review = book.review.filter(old => factKey(old) !== factKey(fact));
  } else flagForReview(book, fact);
  return creditAnswer(book, fixedId);
}

export function reviewQuestions(book: PracticeBook, random = Math.random) {
  return book.review.slice(0, ROUND_SIZE).map(fact => withChoices(
    fact.first ? twoStepProblem(fact, "再练一次") : extraProblem(fact, "再练一次"), random));
}
