// Sound, made with the Web Audio API only — no audio files, no network. Short blips
// for a scan answer, a landing, a refuel and the mission's end. Silent until the
// player first interacts (browsers require a gesture before audio starts).

export function createSound() {
  let context = null;
  function ensure() {
    if (context !== null) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      context = null;
    }
    return context;
  }
  function beep(frequency, seconds, type, gainValue, when = 0) {
    const audio = ensure();
    if (audio === null) return;
    try {
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.type = type;
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, audio.currentTime + when);
      gain.gain.exponentialRampToValueAtTime(gainValue, audio.currentTime + when + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + when + seconds);
      oscillator.connect(gain);
      gain.connect(audio.destination);
      oscillator.start(audio.currentTime + when);
      oscillator.stop(audio.currentTime + when + seconds + 0.05);
    } catch {
      // Audio is decoration: a failure never breaks the game.
    }
  }
  return {
    /** Call on the first user gesture so later sounds are allowed. */
    unlock() {
      ensure();
    },
    scan() {
      beep(880, 0.18, 'sine', 0.12);
      beep(1320, 0.22, 'sine', 0.08, 0.09);
    },
    land() {
      beep(523, 0.16, 'triangle', 0.14);
      beep(784, 0.24, 'triangle', 0.12, 0.1);
    },
    refuel() {
      beep(392, 0.12, 'sine', 0.1);
      beep(523, 0.12, 'sine', 0.1, 0.08);
      beep(659, 0.2, 'sine', 0.1, 0.16);
    },
    win() {
      beep(523, 0.2, 'triangle', 0.14);
      beep(659, 0.2, 'triangle', 0.14, 0.15);
      beep(784, 0.2, 'triangle', 0.14, 0.3);
      beep(1047, 0.4, 'triangle', 0.14, 0.45);
    },
    lose() {
      beep(330, 0.3, 'sawtooth', 0.06);
      beep(220, 0.5, 'sawtooth', 0.06, 0.2);
    },
  };
}
