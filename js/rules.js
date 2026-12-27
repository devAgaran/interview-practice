// The rules of the practice system, with no screen code, so they can be tested on their own.

export const TAGS = ['Q1', 'Q2', 'Q3'];
export const pad = n => String(n).padStart(2, '0');

/** The day on the user's own clock, as YYYY-MM-DD. Never use toISOString for this: it is UTC. */
export const localDay = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const dayToDate = day => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m - 1, d); };
export const daysBetween = (a, b) => Math.round((dayToDate(b) - dayToDate(a)) / 864e5);
export const addDays = (day, n) => { const d = dayToDate(day); d.setDate(d.getDate() + n); return localDay(d); };

/** Questions this person should get: their fields, and career-switch questions only if they are switching. */
export function pool(bank, me) {
  return bank.questions.filter(q =>
    (q.field === 'any' || me.fields.includes(q.field)) && (q.who !== 'switcher' || me.switching));
}

/** How many times each question has been answered. */
export function counts(sessions) {
  const n = {};
  for (const s of sessions) n[s.q] = (n[s.q] || 0) + 1;
  return n;
}

/** Today's question: the one asked least often in the daily drill, in the order of the bank. It stays the same all day. */
export function todaysQuestion(bank, state, day) {
  const mine = pool(bank, state.me);
  if (state.today?.day === day) { const q = mine.find(x => x.id === state.today.q); if (q) return q; }
  const asked = {};
  for (const s of state.sessions) if (s.kind === 'daily') asked[s.q] = (asked[s.q] || 0) + 1;
  return mine.reduce((best, q) => (asked[q.id] || 0) < (asked[best.id] || 0) ? q : best, mine[0]);
}

export const doneToday = (state, day) => state.sessions.find(s => s.kind === 'daily' && s.day === day) || null;

/** Total days with at least one answer. Missing a day never takes anything away. */
export const practiceDays = state => new Set([...state.sessions.map(s => s.day),
  ...state.baselines.flatMap(r => Object.values(r.answers).filter(a => a.source === 'app').map(a => a.day))]).size;

export const lineFor = (lines, state, day) => {
  const n = daysBetween(localDay(new Date(state.made)), day);
  return lines[((n % lines.length) + lines.length) % lines.length];
};

/** A shoot on the tree is new (copper) for a week after the first answer, then green for good. */
export function shoot(sessions, qid, day) {
  const first = sessions.filter(s => s.q === qid).map(s => s.day).sort()[0];
  if (!first) return 'bud';
  return daysBetween(first, day) < 7 ? 'new' : 'green';
}

const yes = s => (s.checks || []).filter(c => c === true).length;
/** Steady: at least two of the three checks are yes, and the score did not fall. */
const steady = (s, before) => yes(s) >= 2 && !(before && s.score && before.score && s.score < before.score);

/**
 * The pressure ladder: up after two steady answers in a row at this step, down one after a bad one,
 * never back to step 1. "Bad" is no yes at all, or a score two points lower than the last one.
 * It only ever suggests. The user decides.
 */
export function ladderAdvice(state, top = 3) {
  const here = state.sessions.filter(s => s.kind === 'practice' && s.step === state.step && s.checks?.every(c => c !== null) && s.at > (state.stepSince || ''));
  const a = here.at(-1), b = here.at(-2), c = here.at(-3);
  if (!a) return null;
  if (state.step > 2 && (yes(a) === 0 || (b?.score && a.score && a.score <= b.score - 2))) return 'down';
  if (b && state.step < top && steady(a, b) && steady(b, c)) return 'up';
  return null;
}

/** An All answer gives evidence for all three questions, so its score counts for each. */
export function scoresByQuestion(state) {
  const out = { Q1: [], Q2: [], Q3: [] };
  for (const s of state.sessions) if (s.score) for (const t of s.tag === 'All' ? TAGS : [s.tag]) out[t]?.push(s);
  return out;
}

export const mean = xs => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;

/** Totals of one baseline run: the average for each trust question, the yes count and the restarts. */
export function baselineTotals(questions, run) {
  const by = {}; let yesCount = 0, checked = 0, restarts = 0;
  for (const t of TAGS) by[t] = mean(questions.filter(q => q.tag === t).map(q => run.answers[q.id]?.score).filter(Boolean));
  for (const q of questions) {
    const a = run.answers[q.id]; if (!a) continue;
    for (const c of a.checks || []) if (c !== null) { checked++; if (c) yesCount++; }
    restarts += a.restarts || 0;
  }
  const known = TAGS.filter(t => by[t] !== null);
  const low = Math.min(...known.map(t => by[t]));
  const lowest = known.filter(t => by[t] === low);
  return { by, yes: yesCount, checked, restarts, lowest: lowest.length === known.length && known.length > 1 ? [] : lowest };
}

/** Is version a later than version b? 0.10 comes after 0.9. */
export function laterVersion(a, b) {
  const x = a.split('.').map(Number), y = b.split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
}

/** Join two saved copies. Nothing is lost: answers are matched by id, and the newer version of each wins. */
export function mergeStates(mine, theirs) {
  const byId = new Map();
  for (const s of [...theirs.sessions, ...mine.sessions]) {
    const old = byId.get(s.id);
    if (!old || (s.edited || s.at) >= (old.edited || old.at)) byId.set(s.id, s);
  }
  const runs = new Map();
  for (const r of [...theirs.baselines, ...mine.baselines]) {
    const old = runs.get(r.id);
    if (!old || Object.keys(r.answers).length >= Object.keys(old.answers).length) runs.set(r.id, r);
  }
  return {
    ...theirs, ...mine,
    made: mine.made < theirs.made ? mine.made : theirs.made,
    me: { switching: mine.me.switching || theirs.me.switching, fields: [...new Set([...mine.me.fields, ...theirs.me.fields])], video: mine.me.video },
    step: Math.max(mine.step, theirs.step),
    topics: { ...theirs.topics, ...mine.topics },
    sessions: [...byId.values()].sort((a, b) => a.at < b.at ? -1 : 1),
    baselines: [...runs.values()].sort((a, b) => a.started < b.started ? -1 : 1),
  };
}
