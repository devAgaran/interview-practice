// Microphone and camera. The stream is opened on a tap, before the thinking time starts,
// so the permission question never eats into the countdown.
export const TICK = 50;            // one level reading every 50 ms
const AUDIO = ['audio/webm;codecs=opus', 'audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/ogg;codecs=opus'];
const VIDEO = ['video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4'];

const pick = list => typeof MediaRecorder === 'undefined' ? null : list.find(t => MediaRecorder.isTypeSupported(t)) || '';
export const canRecord = () => !!(navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined');

/** @returns {Promise<{stream?: MediaStream, problem?: 'denied'|'missing'|'busy'|'unsupported'}>} */
export async function openMic({ video = false } = {}) {
  if (!canRecord()) return { problem: 'unsupported' };
  // Echo cancelling puts many Android phones into call mode, with telephone-quality sound. It is not needed here.
  const audio = { echoCancellation: false, noiseSuppression: true, autoGainControl: true };
  try {
    return { stream: await navigator.mediaDevices.getUserMedia({ audio, video: video ? { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } } : false }) };
  } catch (e) {
    const n = e?.name;
    return { problem: n === 'NotFoundError' || n === 'OverconstrainedError' ? 'missing' : n === 'NotReadableError' || n === 'AbortError' ? 'busy' : 'denied' };
  }
}
export const closeMic = stream => stream?.getTracks().forEach(t => t.stop());

/** Keep the screen on. Without this most phones go dark in the middle of an answer. */
export async function stayAwake() {
  let lock = null, off = false;
  const get = async () => { try { if (!off && document.visibilityState === 'visible') lock = await navigator.wakeLock?.request('screen'); } catch { /* battery saver, or not offered */ } };
  const again = () => { if (document.visibilityState === 'visible') get(); };
  document.addEventListener('visibilitychange', again); await get();
  return () => { off = true; document.removeEventListener('visibilitychange', again); lock?.release?.().catch(() => {}); };
}

/** Loudness as 0 to 1. Zero is a quiet room, one is a loud voice close to the phone. */
export const loudness = rms => Math.min(1, Math.max(0, (20 * Math.log10(rms + 1e-7) + 58) / 48));

/** Records one take. The length comes from our own clock, because some browsers write no length into the file. */
export class Take {
  constructor(stream, { video = false } = {}) {
    this.stream = stream; this.video = video; this.levels = []; this.chunks = []; this.started = 0; this.peak = 0;
    this.type = pick(video ? VIDEO : AUDIO);
    this.mr = new MediaRecorder(stream, { ...(this.type ? { mimeType: this.type } : {}), audioBitsPerSecond: 64000, ...(video ? { videoBitsPerSecond: 900000 } : {}) });
    this.mr.ondataavailable = e => { if (e.data?.size) this.chunks.push(e.data); };
    this.ended = new Promise(ok => { this.mr.onstop = () => ok(); this.mr.onerror = () => ok(); });
    // A phone call or an unplugged headset ends the track. Keep what was said up to then.
    for (const t of stream.getTracks()) t.addEventListener('ended', () => { if (!this.stopping) { this.interrupted = true; this.onInterrupted?.(); } });
    const AC = window.AudioContext || window.webkitAudioContext;
    try { this.ctx = new AC(); this.an = this.ctx.createAnalyser(); this.an.fftSize = 2048; this.buf = new Float32Array(2048); this.ctx.createMediaStreamSource(stream).connect(this.an); this.ctx.resume?.(); } catch { this.an = null; }
  }
  start() { this.mr.start(); this.started = performance.now(); this.listen(); }   // in one piece, so newer browsers write the length
  get seconds() { return this.started ? ((this.finished || performance.now()) - this.started) / 1000 : 0; }
  listen() {
    let top = 0;
    const read = () => {
      if (this.finished) return;
      if (this.an) { this.an.getFloatTimeDomainData(this.buf); let s = 0; for (const v of this.buf) s += v * v; top = Math.max(top, loudness(Math.sqrt(s / this.buf.length))); }
      const due = Math.floor((performance.now() - this.started) / TICK);
      if (this.levels.length < due) { while (this.levels.length < due) this.levels.push(Math.round(top * 255)); this.peak = Math.max(this.peak, top); top = 0; }
      this.raf = requestAnimationFrame(read);
    };
    read();
  }
  async stop() {
    if (this.stopping) return this.result; this.stopping = true; this.finished = performance.now(); cancelAnimationFrame(this.raf);
    this.result = (async () => {
      if (this.mr.state !== 'inactive') this.mr.stop();
      await Promise.race([this.ended, new Promise(r => setTimeout(r, 4000))]);
      closeMic(this.stream); this.ctx?.close?.().catch(() => {});
      const type = (this.mr.mimeType || this.type || (this.video ? 'video/webm' : 'audio/webm')).split(';')[0];
      return { blob: new Blob(this.chunks, { type }), type, seconds: (this.finished - this.started) / 1000, levels: Uint8Array.from(this.levels), silent: !!this.an && this.peak < .16, interrupted: !!this.interrupted };
    })();
    return this.result;
  }
}

const EXT = { 'audio/webm': 'webm', 'video/webm': 'webm', 'audio/mp4': 'm4a', 'video/mp4': 'mp4', 'audio/ogg': 'ogg', 'audio/mpeg': 'mp3', 'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/x-m4a': 'm4a', 'audio/aac': 'aac' };
export const extension = type => EXT[(type || '').split(';')[0]] || 'webm';

/** Length and loudness of a recording made outside the site, such as with the phone's own recorder. */
export async function readFile(file) {
  const AC = window.AudioContext || window.webkitAudioContext; const ctx = new AC();
  try {
    const b = await ctx.decodeAudioData(await file.arrayBuffer()), d = b.getChannelData(0), step = Math.round(b.sampleRate * TICK / 1000), out = [];
    for (let i = 0; i < d.length; i += step) { let s = 0, n = 0; for (let j = i; j < Math.min(d.length, i + step); j += 2) { s += d[j] * d[j]; n++; } out.push(Math.round(loudness(Math.sqrt(s / Math.max(1, n))) * 255)); }
    return { seconds: b.duration, levels: Uint8Array.from(out) };
  } catch { return null; } finally { ctx.close?.().catch(() => {}); }
}
