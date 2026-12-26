// One spoken answer, from "ready" to "finished".
// The colour of the whole screen says where you are, so it can be read from across a table:
// yellow is getting ready, green is speaking, white is looking back.
import { h, icon, clock, ask, say, bigness, device } from '../ui.js';
import { openMic, closeMic, stayAwake, Take, canRecord } from '../recorder.js';
import { liveWave } from '../wave.js';
import { tagName, blanks } from '../content.js';
import { setGround, setGuard } from '../shell.js';

const MODES = [['audio', 'mic', 'Sound'], ['video', 'video', 'Video'], ['none', 'mute', 'Not recorded']];
const PROBLEM = {
  denied: ['The microphone is blocked', 'Tap the icon beside the web address, open Permissions, and allow the microphone. Then try again.'],
  missing: ['No microphone found', 'Plug in a headset or use a phone, then try again.'],
  busy: ['Another app is using the microphone', 'Close that app or end the call, then try again.'],
  unsupported: ['This browser cannot record', 'Chrome, Brave, Firefox and Safari can. You can still practise here without a recording.'],
};
const buzz = ms => { try { navigator.vibrate?.(ms); } catch { /* not allowed */ } };

export const realQuestion = q => q.tag === 'All' ? 'Can you do it? Will you do it? Can we work with you?' : tagName(q.tag);

/**
 * @param {HTMLElement} root the page this flow takes over
 * @param {object} o
 *   question {text, tag}, title, mode 'audio'|'video'|'none', choose (may the user change the mode), think seconds,
 *   most seconds, target [from, to] seconds, openers (phrases to show), stepNote, plain (no hints: used for the baseline),
 *   onMode(mode), onDone(result), onLeave()
 */
export function speakFlow(root, o) {
  let mode = o.mode, stream = null, take = null, wake = null, timer = null, stopWave = null, live = false;
  const most = o.most || 120;

  function cleanUp() { clearInterval(timer); stopWave?.(); wake?.(); wake = null; if (take && !take.stopping) take.stop(); else if (!take) closeMic(stream); stream = null; setGuard(null); live = false; }
  async function leave() {
    if (live && !await ask({ title: 'Throw this take away?', text: 'You are still being timed.', choices: [{ label: 'Keep going', value: '', main: true }, { label: 'Throw it away', value: 'yes' }] })) return false;
    cleanUp(); return true;
  }
  const bar = (left, right) => h('header', { class: 'phase-bar' }, left, right);
  const closeButton = () => h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Close', onclick: async () => { if (await leave()) o.onLeave(); } }, icon('close'));
  const put = (name, ground, ...kids) => { setGround(ground); root.replaceChildren(h('div', { class: `phase ${name}` }, ...kids)); root.querySelector('h1')?.focus({ preventScroll: true }); scrollTo(0, 0); };
  const heading = small => h('h1', { class: `question ${small ? 'small' : bigness(o.question.text)}`, tabindex: -1 }, o.question.text);

  // ---------- ready ----------
  function ready(problem) {
    setGuard(null);
    const start = h('button', { type: 'button', class: 'btn big', onclick: () => begin(start) }, o.think ? `Start: ${o.think} seconds to think` : 'Start the clock');
    const choice = o.choose && h('fieldset', { class: 'modes' }, h('legend', { class: 'hidden' }, 'What to record'), MODES.map(([value, pic, label]) => h('label', {},
      h('input', { type: 'radio', name: 'mode', value, checked: value === mode, onchange: () => { mode = value; o.onMode?.(value); foot.replaceChildren(...promise()); } }), h('span', {}, icon(pic, 20), label))));
    const promise = () => [mode === 'none' ? 'Nothing is recorded. ' : `The recording stays on this ${device}. It is never uploaded. `, `One take, up to ${most === 120 ? 'two minutes' : clock(most)}.`];
    const foot = h('p', { class: 'fine' }, promise());
    put('ready', 'sky', bar(h('span', { class: 'phase-title' }, o.title), closeButton()),
      h('div', { class: 'phase-mid' }, heading(),
        !o.plain && h('p', { class: 'behind' }, h('span', {}, 'What they are really asking'), realQuestion(o.question)),
        o.openers && h('div', { class: 'openers' }, h('h2', {}, 'Your three starts'), h('ol', {}, o.openers.map(x => h('li', {}, blanks(x))))),
        o.note && h('p', { class: 'note' }, o.note)),
      h('div', { class: 'phase-end' }, problem && problemBox(problem), o.stepNote && h('p', { class: 'step-note' }, o.stepNote), !problem && choice, !problem && start, !problem && foot));
  }

  function problemBox(kind) {
    const [title, text] = PROBLEM[kind];
    return h('div', { class: 'problem', role: 'alert' }, h('h2', {}, title), h('p', {}, text),
      kind !== 'unsupported' && h('button', { type: 'button', class: 'btn big', onclick: e => begin(e.currentTarget) }, 'Try again'),
      h('button', { type: 'button', class: 'btn quiet', onclick: () => { mode = 'none'; begin(); } }, 'Speak without recording'),
      h('button', { type: 'button', class: 'btn quiet', onclick: typed }, 'Type the answer'));
  }

  async function begin(button) {
    if (button) { button.disabled = true; }
    if (mode !== 'none') {
      const r = await openMic({ video: mode === 'video' });
      if (!root.isConnected) { closeMic(r.stream); return; }
      if (r.problem) { ready(canRecord() ? r.problem : 'unsupported'); return; }
      stream = r.stream;
    }
    wake = await stayAwake();
    if (o.think) think(); else speak();
  }

  // ---------- think ----------
  function think() {
    setGuard(leave);
    const number = h('div', { class: 'count', 'aria-hidden': 'true' }, String(o.think)), end = performance.now() + o.think * 1000;
    const go = () => { clearInterval(timer); speak(); };
    put('think', 'sky', bar(h('span', { class: 'phase-title' }, 'Think'), closeButton()), h('div', { class: 'phase-mid' }, heading(), h('div', { class: 'count-box' }, number, h('p', {}, 'seconds to think'))),
      h('div', { class: 'phase-end' }, !o.plain && h('p', { class: 'fine lead' }, 'Choose your first sentence and your last one.'), h('button', { type: 'button', class: 'btn big', onclick: go }, 'Start speaking now')));
    say(`${o.think} seconds to think. ${o.question.text}`);
    timer = setInterval(() => { const left = Math.ceil((end - performance.now()) / 1000); if (left <= 0) go(); else if (number.textContent !== String(left)) number.textContent = String(left); }, 100);
  }

  // ---------- speak ----------
  function speak() {
    setGuard(leave); live = true; buzz(90);
    const recording = mode !== 'none' && stream;
    take = recording ? new Take(stream, { video: mode === 'video' }) : { started: performance.now(), stopping: true, get seconds() { return (performance.now() - this.started) / 1000; } };   // nothing to stop when nothing is recorded
    const time = h('div', { class: 'clock', role: 'timer' }, '0:00'), warn = h('p', { class: 'fine lead' }, 'Lost the thread? Pause, then carry on.');
    const film = mode === 'video' && recording && h('video', { class: 'mirror', muted: true, autoplay: true, playsinline: true }); if (film) { film.srcObject = stream; film.muted = true; }
    const canvas = recording && h('canvas', { class: `wave live${film ? ' low' : ''}`, 'aria-hidden': 'true' });
    const [from, to] = o.target || [], dot = h('i', { class: 'now' });
    const track = h('div', { class: 'stretch', 'aria-hidden': 'true' }, h('div', { class: 'rail' }, from && h('i', { class: 'zone', style: `left:${from / most * 100}%;width:${(to - from) / most * 100}%` }), dot),
      h('div', { class: 'rail-ends' }, from ? h('span', { style: `left:${from / most * 100}%` }, clock(from)) : null, from ? h('span', { style: `left:${to / most * 100}%` }, clock(to)) : null, h('span', { style: 'left:100%', class: 'last' }, clock(most))));
    let finishing = false;
    const finish = async () => { if (finishing) return; finishing = true; button.disabled = true; clearInterval(timer); await done(); };
    const button = h('button', { type: 'button', class: 'btn big stop', onclick: finish }, icon('stop', 22), 'I’ve finished');
    put(`speak${film ? ' with-film' : recording ? '' : ' unrecorded'}`, 'earth', bar(h('span', { class: 'phase-title' }, recording ? [h('i', { class: 'live-dot' }), 'Recording'] : 'Speak now. Not recorded.'), closeButton()),
      h('div', { class: 'phase-mid' }, heading(true), o.showOpeners && o.openers && h('ol', { class: 'openers-now' }, o.openers.map(x => h('li', {}, blanks(x)))), film, canvas, h('div', { class: 'clock-row' }, time, track)),
      h('div', { class: 'phase-end' }, !o.plain && warn, button));
    button.focus({ preventScroll: true }); say('Speak now.');
    if (recording) { take.onInterrupted = finish; take.start(); stopWave = liveWave(canvas, take); } else take.started = performance.now();
    timer = setInterval(() => {
      const t = take.seconds, text = clock(t); if (time.textContent !== text) time.textContent = text;
      dot.style.left = `${Math.min(100, t / most * 100)}%`;
      if (most - t <= 10 && !warn.dataset.end) { warn.dataset.end = 1; warn.textContent = 'Ten seconds left. Finish your sentence.'; }
      if (t >= most) { buzz([60, 60, 60]); finish(); }
    }, 100);
  }

  async function done() {
    const recording = take instanceof Take; let r;
    if (recording) r = { ...await take.stop(), mode }; else r = { seconds: take.seconds, mode: 'none', levels: null, blob: null };
    stopWave?.(); wake?.(); wake = null; stream = null; live = false; setGuard(null); buzz(40);
    const again = () => { take = null; ready(); };
    if (r.silent && r.seconds > 2) {
      if (!await ask({ title: 'The recording is silent', text: 'Something may be covering the microphone, or another app may be using it.', choices: [{ label: 'Try again', value: '', main: true }, { label: 'Keep it anyway', value: 'keep' }] })) return again();
    } else if (r.seconds < 3 && !r.interrupted) {
      if (!await ask({ title: 'That was under three seconds', choices: [{ label: 'Go back and speak', value: '', main: true }, { label: 'Keep it', value: 'keep' }] })) return again();
    }
    o.onDone(r);
  }

  // ---------- typed, when nothing can be recorded ----------
  function typed() {
    const t0 = performance.now(), box = h('textarea', { rows: 9, 'aria-label': 'Your answer', placeholder: 'Write it the way you would say it.' });
    put('typed', 'sheet', bar(h('span', { class: 'phase-title' }, 'Type your answer'), closeButton()), h('div', { class: 'phase-mid' }, heading(true), box),
      h('div', { class: 'phase-end' }, h('button', { type: 'button', class: 'btn big', onclick: () => { if (box.value.trim().length < 2) { box.focus(); return; } o.onDone({ typed: box.value.trim(), seconds: (performance.now() - t0) / 1000, mode: 'typed', blob: null, levels: null }); } }, 'I’ve finished'), h('p', { class: 'fine' }, 'Say it aloud once as well, if you can.')));
    box.focus();
  }

  ready();
  return { cleanUp };
}
