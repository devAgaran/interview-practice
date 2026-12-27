// Run with: node --test
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import * as R from '../js/rules.js';
const bank = JSON.parse(readFileSync(new URL('../content/questions.json', import.meta.url))), day1 = JSON.parse(readFileSync(new URL('../content/baseline.json', import.meta.url)));
const me = { switching: false, fields: [] }, blank = () => ({ me, step: 2, stepSince: null, today: null, sessions: [], baselines: [], topics: {}, made: '2026-12-27T04:00:00.000Z' });
let n = 0; const say = (q, day, o = {}) => ({ id: `x${++n}`, kind: 'daily', q, tag: bank.questions.find(x => x.id === q).tag, day, at: `${day}T08:00:00.000Z`, checks: [true, true, true], score: null, step: 2, ...o });

test('days are counted on the user’s own clock, across months and years', () => {
  assert.equal(R.addDays('2026-12-27', 30), '2027-01-26'); assert.equal(R.daysBetween('2026-12-27', '2027-01-26'), 30); assert.equal(R.addDays('2028-02-28', 1), '2028-02-29');
});
test('field and career-switch questions stay out until they are asked for', () => {
  const ids = m => R.pool(bank, m).map(q => q.id);
  assert.ok(!ids(me).some(x => x === 'S8' || x.startsWith('D'))); assert.ok(ids({ switching: true, fields: ['data-centre'] }).includes('S8')); assert.equal(ids({ switching: true, fields: ['data-centre'] }).length, bank.questions.length);
});
test('the daily drill gives every question once before any comes twice, and keeps one question all day', () => {
  const s = blank(), seen = []; let day = '2026-12-27';
  for (let i = 0; i < R.pool(bank, me).length; i++) { const q = R.todaysQuestion(bank, s, day); s.today = { day, q: q.id }; assert.equal(R.todaysQuestion(bank, s, day).id, q.id); seen.push(q.id); s.sessions.push(say(q.id, day)); assert.equal(R.todaysQuestion(bank, s, day).id, q.id); day = R.addDays(day, 1); }
  assert.equal(new Set(seen).size, seen.length); assert.equal(seen[0], '3.1-1');
});
test('a missed day takes nothing away', () => {
  const s = blank(); s.sessions = [say('S1', '2026-12-01'), say('S2', '2026-12-01'), say('S3', '2026-12-20')]; assert.equal(R.practiceDays(s), 2);
});
test('a shoot is new for seven days, then green for good', () => {
  const a = [say('S1', '2026-12-01')]; assert.equal(R.shoot([], 'S1', '2026-12-01'), 'bud'); assert.equal(R.shoot(a, 'S1', '2026-12-07'), 'new'); assert.equal(R.shoot(a, 'S1', '2026-12-08'), 'green');
  assert.equal(R.shoot([...a, say('S1', '2026-12-20')], 'S1', '2026-12-21'), 'green');
});
test('the ladder: up after two steady answers, down after a bad one, never back to step 1', () => {
  const p = (checks, score, step = 2) => say('S1', '2026-12-27', { kind: 'practice', checks, score, step }), yes = [true, true, false], no = [false, false, false], at = (step, ...a) => R.ladderAdvice({ ...blank(), step, sessions: a });
  assert.equal(at(2, p(yes)), null); assert.equal(at(2, p(yes), p(yes)), 'up'); assert.equal(at(3, p(yes, 3, 3), p(yes, 3, 3)), null); assert.equal(at(3, p(no, null, 3)), 'down'); assert.equal(at(2, p(no)), null); assert.equal(at(2, p(yes, 4), p(yes, 3)), null); assert.equal(at(3, p(yes, 4, 3), p(yes, 2, 3)), 'down');
});
test('day 1 totals, and no lowest question when all three are equal', () => {
  const run = scores => ({ answers: Object.fromEntries(day1.questions.map((q, i) => [q.id, { score: scores[i], checks: [true, false, true], restarts: 1 }])) });
  const t = R.baselineTotals(day1.questions, run([3, 5, 2, 1, 3, 4])); assert.deepEqual(t.by, { Q1: 4, Q2: 1.5, Q3: 3.5 }); assert.deepEqual([t.yes, t.checked, t.restarts], [12, 18, 6]); assert.deepEqual(t.lowest, ['Q2']);
  assert.deepEqual(R.baselineTotals(day1.questions, run([3, 3, 3, 3, 3, 3])).lowest, []);
});
test('0.10 comes after 0.9, and a version is never later than itself', () => {
  assert.ok(R.laterVersion('0.10', '0.9')); assert.ok(R.laterVersion('1.0', '0.12')); assert.ok(!R.laterVersion('0.2', '0.2')); assert.ok(!R.laterVersion('0.2', '0.10')); assert.ok(R.laterVersion('0.2.1', '0.2'));
});
test('joining two saved copies loses nothing and doubles nothing', () => {
  const a = blank(), b = blank(), shared = say('S1', '2026-12-01'); a.sessions = [shared, say('S2', '2026-12-03')]; b.sessions = [{ ...shared, score: 4, edited: '2026-12-02T08:00:00.000Z' }, say('S3', '2026-12-02')]; b.me = { switching: true, fields: ['data-centre'] };
  const m = R.mergeStates(a, b); assert.deepEqual(m.sessions.map(x => x.q), ['S1', 'S3', 'S2']); assert.equal(m.sessions[0].score, 4); assert.equal(m.me.switching, true); assert.deepEqual(R.mergeStates(m, b).sessions.length, 3);
});
