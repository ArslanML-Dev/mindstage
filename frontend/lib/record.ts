import { api } from "./api";

const RATE = 16000, LONGEST_MS = 18_000, QUIET_MS = 1600;
/** Can this browser record sound? Asked before the listening button promises anything. */
export const canRecord = () => !!navigator.mediaDevices?.getUserMedia && "MediaRecorder" in window;

/** 16-bit mono WAV, which the server can read whatever the browser recorded in. */
function wav(sound: Float32Array): Blob {
  const view = new DataView(new ArrayBuffer(44 + sound.length * 2));
  const write = (at: number, s: string) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  write(0, "RIFF"); view.setUint32(4, 36 + sound.length * 2, true); write(8, "WAVEfmt ");
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true); view.setUint32(24, RATE, true);
  view.setUint32(28, RATE * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  write(36, "data"); view.setUint32(40, sound.length * 2, true);
  sound.forEach((v, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 0x7fff, true));
  return new Blob([view], { type: "audio/wav" });
}

/** Records until `stop` is called, the person goes quiet or 18 seconds pass. null: nothing was said. */
export async function record(onStop: (stop: () => void) => void): Promise<Blob | null> {
  const mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }), ctx = new AudioContext();
  try {
    const rec = new MediaRecorder(mic), parts: Blob[] = [], meter = ctx.createAnalyser(), level = new Float32Array(1024);
    meter.fftSize = 1024;
    ctx.createMediaStreamSource(mic).connect(meter);
    rec.ondataavailable = (e) => parts.push(e.data);
    const ended = new Promise((done) => { rec.onstop = done; }), stop = () => { if (rec.state !== "inactive") rec.stop(); };
    let spoke = false, last = Date.now();
    const listen = setInterval(() => {
      meter.getFloatTimeDomainData(level);
      if (Math.hypot(...level) / Math.sqrt(level.length) > 0.015) { spoke = true; last = Date.now(); }
      else if (spoke && Date.now() - last > QUIET_MS) stop();
    }, 100), limit = setTimeout(stop, LONGEST_MS);
    rec.start();
    onStop(stop);
    await ended;
    clearInterval(listen);
    clearTimeout(limit);
    if (!spoke) return null;
    const whole = await ctx.decodeAudioData(await new Blob(parts, { type: rec.mimeType }).arrayBuffer());
    const flat = new OfflineAudioContext(1, Math.ceil(whole.duration * RATE), RATE), source = flat.createBufferSource();
    source.buffer = whole;
    source.connect(flat.destination);
    source.start();
    return wav((await flat.startRendering()).getChannelData(0));
  } finally {
    mic.getTracks().forEach((t) => t.stop());
    void ctx.close();
  }
}

/** The words in a recording, written down by the server. `lang` is a code such as "ta". */
export const writeDown = (sound: Blob, lang: string) => api<{ text: string }>(`/api/hear?lang=${lang}`, { method: "POST", headers: { "Content-Type": "audio/wav" }, body: sound, timeoutMs: 40_000 }).then((r) => r.text);
