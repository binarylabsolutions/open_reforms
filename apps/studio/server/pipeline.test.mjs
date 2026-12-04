import assert from 'node:assert/strict';
import { test } from 'node:test';
import { alignSlides } from './align.mjs';
import { autoRemoved, keepSegments, mapWords } from './audio.mjs';
import { parseSlides } from './script.mjs';

const SCRIPT = `# T: presentation

## Slide 1: Hook

![Slide 1](images/01.png)

**Image prompt:** A bus.

**On screen:** Buses pay?

**Narration:** Buses can pay for themselves.

## Slide 2: Problem

**Image prompt:** A depot
at dawn.

**Narration:** Today they lose money
every day.
`;

const w = (i, word, start, end) => ({ i, word, start, end });
const TRANSCRIPT = {
  duration: 6,
  segments: [{ start: 0, end: 2.0, text: 'Buses can pay for themselves.' }, { start: 3.5, end: 6, text: 'Today they lose money every day.' }],
  words: [w(0, 'Buses', 0.1, 0.4), w(1, 'can', 0.45, 0.6), w(2, 'um', 0.7, 0.9), w(3, 'pay', 1.0, 1.2), w(4, 'for', 1.25, 1.4), w(5, 'themselves.', 1.45, 2.0),
    w(6, 'Today', 3.5, 3.8), w(7, 'they', 3.85, 4.0), w(8, 'lose', 4.05, 4.3), w(9, 'money', 4.35, 4.7), w(10, 'every', 4.75, 5.0), w(11, 'day.', 5.05, 5.4)],
};
const PACING = { maxPause: 0.45, keepPause: 0.22, sentencePause: 0.4 };

test('slides parse, multi-line fields join', () => {
  const s = parseSlides(SCRIPT);
  assert.equal(s.length, 2);
  assert.equal(s[0].onScreen, 'Buses pay?');
  assert.equal(s[1].imagePrompt, 'A depot at dawn.');
  assert.equal(s[1].narration, 'Today they lose money every day.');
});

test('fillers are found', () => {
  assert.deepEqual(autoRemoved(TRANSCRIPT.words), [2]);
});

test('cuts remove the filler and shorten the long pause', () => {
  const segs = keepSegments(TRANSCRIPT, [2], PACING);
  assert.equal(segs.length, 3);
  // The filler (0.7-0.9) is outside every kept segment.
  assert.ok(segs.every(([s, e]) => e <= 0.7 || s >= 0.9));
  const { words, duration } = mapWords(TRANSCRIPT, [2], segs);
  assert.equal(words.length, 11);
  assert.ok(duration < 6 - 1.2, `duration ${duration}`);
  for (let k = 1; k < words.length; k++) assert.ok(words[k].start >= words[k - 1].start);
});

test('slides align to spoken words', () => {
  const segs = keepSegments(TRANSCRIPT, [2], PACING);
  const { words, duration } = mapWords(TRANSCRIPT, [2], segs);
  const starts = alignSlides(parseSlides(SCRIPT), words, duration);
  assert.equal(starts[0], 0);
  assert.equal(starts[1], +words[5].start.toFixed(2));
});

test('a slide nobody said sits between its neighbours', () => {
  const slides = [{ narration: 'a b' }, { narration: 'x y z' }, { narration: 'c d' }];
  const words = [w(0, 'a', 0, 0.2), w(1, 'b', 0.3, 0.5), w(2, 'c', 3, 3.2), w(3, 'd', 3.3, 3.5)];
  const starts = alignSlides(slides, words, 4);
  assert.ok(starts[1] > 0 && starts[1] < 3, String(starts));
  assert.equal(starts[2], 3);
});
