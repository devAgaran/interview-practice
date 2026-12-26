// Guards for the rules the content must follow. Run with: node --test
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs'; import { join, relative } from 'node:path'; import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url)), read = f => readFileSync(join(root, f), 'utf8'), json = f => JSON.parse(read(f));
const walk = d => readdirSync(d).flatMap(f => f.startsWith('.') || f === 'node_modules' ? [] : statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [relative(root, join(d, f))]);
const bank = json('content/questions.json'), day1 = json('content/baseline.json'), rubric = json('content/rubric.json'), lines = json('content/daily-lines.json').lines, topics = readdirSync(join(root, 'content/topics')), files = walk(root);

test('the six day 1 questions never appear in practice, even reworded', () => {
  const words = t => new Set(t.toLowerCase().match(/[a-z]+/g).filter(w => w.length > 3 && !['tell', 'about', 'time', 'what', 'your', 'with', 'someone'].includes(w)));
  for (const b of day1.questions) for (const q of bank.questions) { const x = words(b.text), y = words(q.text), same = [...x].filter(w => y.has(w)).length; assert.ok(same < 2, `${b.id} and ${q.id} are too close: “${q.text}”`); }
  assert.equal(day1.questions.length, 6); for (const t of ['Q1', 'Q2', 'Q3']) assert.equal(day1.questions.filter(q => q.tag === t).length, 2);
});
test('every question has its own id, one trust question, and a known field', () => {
  assert.equal(new Set(bank.questions.map(q => q.id)).size, bank.questions.length); const known = ['any', ...bank.fields.map(f => f.id)];
  for (const q of bank.questions) { assert.ok(['All', 'Q1', 'Q2', 'Q3'].includes(q.tag), q.id); assert.ok(known.includes(q.field), q.id); if (q.approach) assert.ok(topics.some(t => t.startsWith(q.topic)), `${q.id} has a method but its topic is not written`); }
});
test('the score sheet has a 1, a 3 and a 5 for each trust question', () => {
  assert.deepEqual(rubric.scale.map(x => x.score), [1, 3, 5]); for (const t of ['Q1', 'Q2', 'Q3']) assert.deepEqual(Object.keys(rubric.questions[t].answers), ['1', '3', '5']);
});
test('every daily line has a wording, a name and a page to check it against', () => {
  for (const l of lines) { assert.ok(l.en && l.from && l.src.startsWith('https://'), l.from); for (const x of l.ta || []) { assert.equal(x, x.normalize('NFC')); assert.match(x, /^[\u0B80-\u0BFF .,]+$/); } }
});
test('a topic has its parts, names its sources, and carries no private notes', () => {
  for (const f of topics) { const t = read(`content/topics/${f}`); for (const part of ['What the interviewer', 'The method', 'Phrases', 'A weak answer', 'Common mistakes', 'Drill', 'Self-check', 'Connected', 'Sources']) assert.match(t, new RegExp(`^## ${part}`, 'm'), `${f}: ${part}`); assert.doesNotMatch(t, /^## Notes for/m); assert.match(t, /invented for this site/); }
});
test('the site never talks to another server', () => {
  for (const f of files.filter(f => /^js\/(?!vendor)/.test(f) && f.endsWith('.js'))) assert.doesNotMatch(read(f).replaceAll('http://www.w3.org/2000/svg', ''), /https?:\/\//, f);
});
test('the offline list holds every file the site needs, and both version numbers agree', () => {
  const sw = read('sw.js'), list = [...sw.slice(sw.indexOf('const FILES'), sw.indexOf('];')).matchAll(/'([^']+)'/g)].map(m => m[1]).filter(f => f !== './');
  for (const f of list) assert.ok(existsSync(join(root, f)), `listed but missing: ${f}`);
  for (const f of files.filter(f => /^(js|content|css|fonts)\//.test(f) && /\.(js|json|md|css|woff2)$/.test(f) && !f.includes('LICENSE'))) assert.ok(list.includes(f), `not saved for offline use: ${f}`);
  assert.equal(sw.match(/interview-practice-([\d.]+)'/)[1], read('js/version.js').match(/VERSION = '([\d.]+)'/)[1]);
});
test('every address is relative, so the site works under /interview-practice/', () => {
  for (const m of read('index.html').matchAll(/(?:src|href)="([^"]+)"/g)) assert.doesNotMatch(m[1], /^\/|^https?:/, m[1]);
});
