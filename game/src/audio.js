// VOID CHART — sound: everything is synthesized with WebAudio, so the game
// ships no audio files and makes no network request. Silence until the
// player first interacts, as browsers require.

let ctx = null;
let muted = false;
let thrustNode = null;

/** Create (or resume) the audio context on the first user gesture. */
export function ensureAudio() {
  if (!ctx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
    } catch {
      return;
    }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

/** Toggle the mute; returns the new muted state. */
export function toggleMute() {
  muted = !muted;
  if (muted) stopThrust();
  return muted;
}

/** A short synthesized tone: `freq` Hz, `seconds` long, `type` wave. */
function blip(freq, seconds, type = 'sine', gain = 0.12, when = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
  osc.connect(amp);
  amp.connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + seconds + 0.05);
}

/** The scan ping: a sonar-like two-note answer. */
export function playScan() {
  blip(880, 0.18, 'sine', 0.1);
  blip(1320, 0.3, 'sine', 0.08, 0.12);
}

/** The discovery chime: three notes climbing when a survey lands. */
export function playDiscovery() {
  blip(523, 0.16, 'triangle', 0.12);
  blip(659, 0.16, 'triangle', 0.12, 0.12);
  blip(784, 0.32, 'triangle', 0.14, 0.24);
}

/** A dull thud for an asteroid strike. */
export function playHit() {
  blip(90, 0.25, 'square', 0.16);
  blip(55, 0.3, 'sawtooth', 0.1, 0.05);
}

/** The docking clunk when a survey starts. */
export function playDock() {
  blip(220, 0.12, 'triangle', 0.12);
  blip(330, 0.14, 'triangle', 0.1, 0.1);
}

/** A low warning swell for the solar flare. */
export function playFlare() {
  blip(196, 0.6, 'sawtooth', 0.07);
  blip(147, 0.8, 'sawtooth', 0.06, 0.3);
}

/** A soft engine hum while thrusting; call every frame, it self-manages. */
export function setThrustSound(on) {
  if (!ctx || muted) {
    stopThrust();
    return;
  }
  if (on && !thrustNode) {
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    const filt = ctx.createBiquadFilter();
    osc.type = 'sawtooth';
    osc.frequency.value = 52;
    filt.type = 'lowpass';
    filt.frequency.value = 240;
    amp.gain.value = 0.045;
    osc.connect(filt);
    filt.connect(amp);
    amp.connect(ctx.destination);
    osc.start();
    thrustNode = { osc, amp };
  } else if (!on && thrustNode) {
    stopThrust();
  }
}

function stopThrust() {
  if (!thrustNode) return;
  try {
    thrustNode.amp.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
    thrustNode.osc.stop(ctx.currentTime + 0.2);
  } catch {
    // The context may already be gone; silence is silence.
  }
  thrustNode = null;
}
