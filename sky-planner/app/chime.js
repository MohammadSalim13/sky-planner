// A soft bell for the end of a session or a break: a few tones that ring and fade, made here so there is no sound file.
const TONES = { work: [[659.3, 0], [987.8, 0.16], [1318.5, 0.32]], rest: [[523.3, 0], [784, 0.18]] }; // up and bright for a finished session, two low ones for a break
let context;

function ring(phase) {
  context ??= new AudioContext();
  const start = context.currentTime + 0.03;
  for (const [pitch, delay] of TONES[phase === "work" ? "work" : "rest"]) {
    for (const [part, loud, length] of [[1, 0.16, 2.2], [2.76, 0.035, 0.9]]) { // a bell sings one note, and a high one that dies away sooner
      const tone = context.createOscillator();
      const volume = context.createGain();
      tone.frequency.value = pitch * part;
      volume.gain.setValueAtTime(0.0001, start + delay);
      volume.gain.exponentialRampToValueAtTime(loud, start + delay + 0.012);
      volume.gain.exponentialRampToValueAtTime(0.0001, start + delay + length);
      tone.connect(volume).connect(context.destination);
      tone.start(start + delay);
      tone.stop(start + delay + length + 0.05);
    }
  }
}
// Chrome lets a page make a sound only after you have touched it, and with more than one planner open only one rings.
export function chime(phase) {
  if (!navigator.userActivation?.hasBeenActive) return;
  navigator.locks.request("sky:chime", { ifAvailable: true }, async (lock) => {
    if (!lock) return;
    ring(phase);
    await new Promise((done) => setTimeout(done, 3000));
  }).catch(() => { /* no sound card: the message on screen is enough */ });
}
