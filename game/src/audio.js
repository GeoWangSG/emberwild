// Tiny synthesised sound effects for Emberwild: every sound is an oscillator or a
// burst of filtered noise made by the Web Audio API at play time — no audio files, no
// network. Sounds start only after the player's first gesture, so autoplay rules are
// never a problem.
export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (!context) {
      try {
        context = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        context = null;
      }
    }
    if (context && context.state === 'suspended') context.resume();
    return context;
  }

  function tone(freq, duration, type, volume, slideTo) {
    const ac = ensure();
    if (!ac || muted) return;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + duration);
    gain.gain.setValueAtTime(volume || 0.12, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + duration);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + duration);
  }

  function noiseBurst(duration, volume, cutoff) {
    const ac = ensure();
    if (!ac || muted) return;
    const length = Math.floor(ac.sampleRate * duration);
    const buffer = ac.createBuffer(1, length, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ac.createBufferSource();
    source.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff || 1200;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(volume || 0.15, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    source.start();
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    chop() {
      noiseBurst(0.09, 0.2, 900);
      tone(180, 0.08, 'triangle', 0.1, 90);
    },
    pickup() {
      tone(660, 0.09, 'sine', 0.1, 990);
    },
    craft() {
      tone(523, 0.12, 'sine', 0.12);
      setTimeout(() => tone(784, 0.16, 'sine', 0.12), 90);
    },
    hit() {
      noiseBurst(0.12, 0.18, 700);
    },
    hurt() {
      tone(140, 0.25, 'sawtooth', 0.14, 70);
    },
    eat() {
      tone(440, 0.08, 'sine', 0.1, 660);
      setTimeout(() => tone(550, 0.08, 'sine', 0.08, 700), 80);
    },
    howl() {
      tone(620, 0.9, 'sine', 0.07, 380);
      setTimeout(() => tone(520, 0.7, 'sine', 0.05, 340), 350);
    },
    dawn() {
      tone(392, 0.2, 'sine', 0.1);
      setTimeout(() => tone(523, 0.2, 'sine', 0.1), 140);
      setTimeout(() => tone(659, 0.3, 'sine', 0.1), 280);
    },
    win() {
      [523, 659, 784, 1046].forEach((freq, i) => setTimeout(() => tone(freq, 0.25, 'sine', 0.12), i * 130));
    },
    deny() {
      tone(220, 0.12, 'square', 0.06, 180);
    },
  };
}
