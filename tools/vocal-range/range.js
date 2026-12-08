// 声域チェッカーの計算部分(DOM非依存)。ブラウザでは window.VocalRange、Node では module.exports。
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.VocalRange = api;
})(typeof self !== 'undefined' ? self : this, function () {
  const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  // カラオケ式表記の各区分(MIDIノート番号の範囲)
  const KARAOKE = [
    ['lowlow', 24, 35],
    ['low', 36, 47],
    ['mid1', 48, 59],
    ['mid2', 60, 68],
    ['hi', 69, 80],
    ['hihi', 81, 92],
    ['hihihi', 93, 104],
  ];
  const MIN_FREQ = 60;
  const MAX_FREQ = 1500;
  const YIN_THRESHOLD = 0.15;
  const MIN_SAMPLES = 20;

  function rms(buf) {
    if (!buf.length) return 0;
    let s = 0;
    for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i];
    return Math.sqrt(s / buf.length);
  }

  // YIN 法による基本周波数推定。検出できなければ null。
  function yin(buf, sampleRate) {
    if (rms(buf) < 1e-4) return null;
    const tauMin = Math.max(2, Math.floor(sampleRate / MAX_FREQ));
    const tauMax = Math.floor(sampleRate / MIN_FREQ);
    const W = buf.length - tauMax;
    if (W <= 0) return null;
    const cmnd = new Float32Array(tauMax + 1);
    cmnd[0] = 1;
    let running = 0;
    for (let tau = 1; tau <= tauMax; tau++) {
      let d = 0;
      for (let j = 0; j < W; j++) {
        const diff = buf[j] - buf[j + tau];
        d += diff * diff;
      }
      running += d;
      cmnd[tau] = running > 0 ? (d * tau) / running : 1;
    }
    let tau = -1;
    for (let t = tauMin; t <= tauMax; t++) {
      if (cmnd[t] < YIN_THRESHOLD) {
        while (t + 1 <= tauMax && cmnd[t + 1] < cmnd[t]) t++;
        tau = t;
        break;
      }
    }
    if (tau < 0) return null;
    let better = tau;
    if (tau > 1 && tau < tauMax) {
      const a = cmnd[tau - 1], b = cmnd[tau], c = cmnd[tau + 1];
      const denom = a - 2 * b + c;
      if (denom !== 0) better = tau + (a - c) / (2 * denom);
    }
    return sampleRate / better;
  }

  function freqToMidi(f) {
    return 69 + 12 * Math.log2(f / 440);
  }

  function midiToName(m) {
    m = Math.round(m);
    return NAMES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
  }

  function midiToKaraoke(m) {
    m = Math.round(m);
    const name = NAMES[((m % 12) + 12) % 12];
    for (const [prefix, lo, hi] of KARAOKE) {
      if (m >= lo && m <= hi) return prefix + name;
    }
    return midiToName(m);
  }

  // "A4" / "Bb3" / "hiA" / "mid1C#" などを MIDI 番号に。解釈できなければ null。
  function parseNote(s) {
    if (typeof s !== 'string') return null;
    s = s.trim();
    let m = /^([A-Ga-g])(#|b)?(-?\d)$/.exec(s);
    if (m) {
      const acc = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
      return 12 * (Number(m[3]) + 1) + PC[m[1].toUpperCase()] + acc;
    }
    m = /^(lowlow|low|mid1|mid2|hihihi|hihi|hi)([A-Ga-g])(#|b)?$/i.exec(s);
    if (!m) return null;
    const acc = m[3] === '#' ? 1 : m[3] === 'b' ? -1 : 0;
    const pc = (PC[m[2].toUpperCase()] + acc + 12) % 12;
    const band = KARAOKE.find(([p]) => p === m[1].toLowerCase());
    for (let x = band[1]; x <= band[2]; x++) if (x % 12 === pc) return x;
    return null;
  }

  function quantile(sorted, p) {
    return sorted[Math.floor(p * (sorted.length - 1))];
  }

  // 検出した音(MIDI番号)の列から音域を求める。少なすぎれば null。
  function analyzeRange(midis) {
    const xs = midis.filter(Number.isFinite).map(Math.round).sort((a, b) => a - b);
    if (xs.length < MIN_SAMPLES) return null;
    return {
      low: quantile(xs, 0.02),
      high: quantile(xs, 0.98),
      comfortLow: quantile(xs, 0.1),
      comfortHigh: quantile(xs, 0.9),
    };
  }

  // 曲の音域を楽な音域に収めるためのキー移動(半音単位、-12〜+12)。
  // over = 楽な音域からはみ出す半音数の合計。最小のものを、同点なら移動の小さいものを選ぶ。
  function bestKeyShift(songLow, songHigh, comfortLow, comfortHigh) {
    if (songLow > songHigh) [songLow, songHigh] = [songHigh, songLow];
    let best = null;
    for (let k = 0; k <= 12; k++) {
      for (const s of k === 0 ? [0] : [-k, k]) {
        const over = Math.max(0, comfortLow - (songLow + s)) + Math.max(0, songHigh + s - comfortHigh);
        if (!best || over < best.over) best = { shift: s, over };
      }
    }
    return best;
  }

  return { yin, rms, freqToMidi, midiToName, midiToKaraoke, parseNote, analyzeRange, bestKeyShift, MIN_SAMPLES };
});
