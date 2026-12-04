// When each slide starts: match the script's narration to the words actually spoken.
const norm = (w) => w.toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]/gu, '');

// Longest common subsequence of two word lists; returns matched index pairs.
function lcs(a, b) {
  const n = a.length;
  const m = b.length;
  const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = a[i] && a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const pairs = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] && a[i] === b[j]) { pairs.push([i, j]); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }
  return pairs;
}

export function alignSlides(slides, words, duration) {
  const script = [];
  slides.forEach((s, k) => (s.narration.match(/\S+/g) || []).forEach((w) => script.push({ slide: k, w: norm(w) })));
  const spoken = words.map((w) => norm(w.word));
  const pairs = lcs(script.map((s) => s.w), spoken);

  const starts = slides.map(() => null);
  for (const [i, j] of pairs) {
    const k = script[i].slide;
    if (starts[k] === null) starts[k] = words[j].start;
  }
  starts[0] = 0;
  // Slides with no matched words sit between their neighbours, in proportion to their length.
  const lengths = slides.map((s) => Math.max(1, (s.narration.match(/\S+/g) || []).length));
  for (let k = 1; k < starts.length; k++) {
    if (starts[k] !== null && starts[k] > starts[k - 1]) continue;
    let next = k + 1;
    while (next < starts.length && (starts[next] === null || starts[next] <= starts[k - 1])) next++;
    const end = next < starts.length ? starts[next] : duration;
    const span = lengths.slice(k - 1, next).reduce((a, b) => a + b, 0);
    let t = starts[k - 1];
    for (let q = k; q < next; q++) {
      t += ((end - starts[k - 1]) * lengths[q - 1]) / span;
      starts[q] = t;
    }
    k = next - 1;
  }
  return starts.map((t) => +t.toFixed(2));
}
