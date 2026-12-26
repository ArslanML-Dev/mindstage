/** A voice on this device for a language. null: there is none. undefined: the browser hasn't listed its voices yet. */
export function voiceFor(lang: string) {
  const all = window.speechSynthesis.getVoices();
  return all.length ? all.find((v) => v.lang.replace("_", "-").toLowerCase().startsWith(lang)) ?? null : undefined;
}

/**
 * Reads text aloud and reports which character it has reached, so a picture can follow the voice. Some voices never
 * report it; then the place is estimated from the speaking rate. Returns a function that stops it.
 */
export function speak(text: string, o: { lang: string; rate?: number; voice?: SpeechSynthesisVoice; onAt?: (char: number) => void; onEnd: () => void }) {
  const synth = window.speechSynthesis, u = new SpeechSynthesisUtterance(text);
  let guess: ReturnType<typeof setInterval> | undefined, stopped = false;
  u.lang = o.lang;
  u.rate = o.rate ?? 1;
  if (o.voice) u.voice = o.voice;
  u.onstart = () => { const from = Date.now(); guess = setInterval(() => o.onAt?.(((Date.now() - from) / 1000) * 14 * u.rate), 250); };
  u.onboundary = (e) => { clearInterval(guess); if (!stopped) o.onAt?.(e.charIndex); };
  u.onend = () => { clearInterval(guess); if (!stopped) o.onEnd(); };
  synth.cancel();
  synth.speak(u);
  return () => { stopped = true; clearInterval(guess); synth.cancel(); };
}
