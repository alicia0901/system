const test = require('node:test');
const assert = require('node:assert');
const R = require('./range.js');

function sine(freq, sr, n) {
  const b = new Float32Array(n);
  for (let i = 0; i < n; i++) b[i] = 0.5 * Math.sin(2 * Math.PI * freq * i / sr);
  return b;
}

test('yin detects sine frequencies', () => {
  for (const f of [82.4, 110, 220, 440, 880]) {
    const got = R.yin(sine(f, 44100, 4096), 44100);
    assert.ok(got && Math.abs(got - f) / f < 0.01, `${f} -> ${got}`);
  }
});

test('yin returns null for silence and noise', () => {
  assert.strictEqual(R.yin(new Float32Array(4096), 44100), null);
  const noise = new Float32Array(4096).map(() => Math.random() * 2 - 1);
  assert.strictEqual(R.yin(noise, 44100), null);
});

test('rms', () => {
  assert.strictEqual(R.rms(new Float32Array(10)), 0);
  assert.ok(Math.abs(R.rms(sine(440, 44100, 44100)) - 0.5 / Math.SQRT2) < 1e-3);
});

test('freqToMidi', () => {
  assert.strictEqual(R.freqToMidi(440), 69);
  assert.ok(Math.abs(R.freqToMidi(261.63) - 60) < 0.01);
});

test('note names', () => {
  assert.strictEqual(R.midiToName(60), 'C4');
  assert.strictEqual(R.midiToName(70), 'A#4');
  assert.strictEqual(R.midiToKaraoke(48), 'mid1C');
  assert.strictEqual(R.midiToKaraoke(59), 'mid1B');
  assert.strictEqual(R.midiToKaraoke(60), 'mid2C');
  assert.strictEqual(R.midiToKaraoke(68), 'mid2G#');
  assert.strictEqual(R.midiToKaraoke(69), 'hiA');
  assert.strictEqual(R.midiToKaraoke(72), 'hiC');
  assert.strictEqual(R.midiToKaraoke(81), 'hihiA');
  assert.strictEqual(R.midiToKaraoke(43), 'lowG');
  assert.strictEqual(R.midiToKaraoke(35), 'lowlowB');
});

test('parseNote round trips and rejects junk', () => {
  for (let m = 30; m <= 95; m++) {
    assert.strictEqual(R.parseNote(R.midiToName(m)), m);
    assert.strictEqual(R.parseNote(R.midiToKaraoke(m)), m);
  }
  assert.strictEqual(R.parseNote(' hia '), 69);
  assert.strictEqual(R.parseNote('Bb3'), 58);
  assert.strictEqual(R.parseNote('hiZ'), null);
  assert.strictEqual(R.parseNote(''), null);
  assert.strictEqual(R.parseNote('mid2A'), null); // mid2 ends at G#
});

test('analyzeRange trims outliers and needs enough samples', () => {
  assert.strictEqual(R.analyzeRange([60, 61, 62]), null);
  const xs = [];
  for (let i = 0; i < 100; i++) xs.push(55 + (i % 13)); // 55..67
  xs.push(20, 100); // outliers
  const r = R.analyzeRange(xs);
  assert.strictEqual(r.low, 55);
  assert.strictEqual(r.high, 67);
  assert.ok(r.comfortLow >= 55 && r.comfortLow <= 57);
  assert.ok(r.comfortHigh >= 65 && r.comfortHigh <= 67);
});

test('bestKeyShift', () => {
  assert.deepStrictEqual(R.bestKeyShift(50, 60, 50, 60), { shift: 0, over: 0 });
  assert.deepStrictEqual(R.bestKeyShift(55, 65, 50, 60), { shift: -5, over: 0 });
  assert.deepStrictEqual(R.bestKeyShift(65, 55, 50, 60), { shift: -5, over: 0 }); // swapped input
  assert.deepStrictEqual(R.bestKeyShift(40, 64, 50, 60), { shift: 0, over: 14 }); // too wide: smallest |shift| among minimum overflow
});
