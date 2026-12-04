// The Short: images with slow pan and zoom, crossfades, a soft whoosh between slides,
// on-screen text, word-by-word captions and the cleaned voice-over. Colours follow .docs/image-style.md.
import React from 'react';
import { AbsoluteFill, Audio, Img, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';

const GREEN = '#0B6B43';
const OFFWHITE = '#F6F7F5';
const CHARCOAL = '#17201B';
const AMBER = '#E0A526';
const FONT = '"Noto Sans", "Noto Naskh Arabic", system-ui, sans-serif';
const FADE = 10;

// Four camera moves, used in turn so consecutive slides never move the same way.
const MOVES = [
  { s: [1.0, 1.12], x: [0, 0] },
  { s: [1.12, 1.0], x: [0, 0] },
  { s: [1.1, 1.1], x: [-45, 45] },
  { s: [1.1, 1.1], x: [45, -45] },
];

function Slide({ slide, index, frames, first }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const move = MOVES[index % MOVES.length];
  const t = Math.min(1, frame / Math.max(1, frames));
  const scale = interpolate(t, [0, 1], move.s);
  const x = interpolate(t, [0, 1], move.x);
  const opacity = first ? 1 : interpolate(frame, [0, FADE], [0, 1], { extrapolateRight: 'clamp' });
  const pop = spring({ frame: frame - 6, fps, config: { damping: 14, mass: 0.6 } });
  return (
    <AbsoluteFill style={{ opacity, backgroundColor: CHARCOAL, overflow: 'hidden' }}>
      {slide.imageUrl ? (
        <Img src={slide.imageUrl} style={{ width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${scale}) translateX(${x}px)` }} />
      ) : (
        <AbsoluteFill style={{ background: `linear-gradient(160deg, ${GREEN}, ${CHARCOAL})`, alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ color: OFFWHITE, opacity: 0.5, fontFamily: FONT, fontSize: 44, padding: 80, textAlign: 'center' }}>Slide {slide.n}: {slide.title}<br />(no image yet)</div>
        </AbsoluteFill>
      )}
      {slide.onScreen ? (
        <div dir="auto" style={{ position: 'absolute', top: 350, left: 70, right: 70, display: 'flex', justifyContent: 'center' }}>
          <div style={{ transform: `scale(${pop})`, background: GREEN, color: OFFWHITE, fontFamily: FONT, fontWeight: 800, fontSize: 70, lineHeight: 1.15, padding: '22px 36px', borderRadius: 18, textAlign: 'center', boxShadow: '0 10px 40px rgba(0,0,0,.35)' }}>
            {slide.onScreen}
          </div>
        </div>
      ) : null}
    </AbsoluteFill>
  );
}

// Words grouped into short caption lines: at most 4 words, broken at punctuation and pauses.
export function captionLines(words) {
  const lines = [];
  let line = [];
  words.forEach((w, i) => {
    line.push(w);
    const next = words[i + 1];
    if (line.length >= 4 || /[.,?!;:]$/.test(w.word) || !next || next.start - w.end > 0.45) {
      lines.push(line);
      line = [];
    }
  });
  return lines;
}

function Captions({ lines }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const line = lines.find((l) => t >= l[0].start - 0.05 && t <= l[l.length - 1].end + 0.15);
  if (!line) return null;
  return (
    <div dir="auto" style={{ position: 'absolute', top: 1190, left: 60, right: 60, textAlign: 'center', fontFamily: FONT, fontWeight: 800, fontSize: 66, lineHeight: 1.25, color: OFFWHITE, textShadow: '0 4px 18px rgba(0,0,0,.85), 0 0 3px rgba(0,0,0,.9)' }}>
      {line.map((w, i) => (
        <span key={i} style={{ color: t >= w.start && t <= w.end + 0.05 ? AMBER : OFFWHITE }}>{w.word.replace(/^[,.]+/, '')}{' '}</span>
      ))}
    </div>
  );
}

export function Short({ slides = [], words = [], audioUrl, sfxUrl, captions = true, watermark, fps = 30, durationInFrames }) {
  const lines = React.useMemo(() => captionLines(words), [words]);
  return (
    <AbsoluteFill style={{ backgroundColor: CHARCOAL }}>
      {slides.map((s, k) => {
        const from = Math.round(s.start * fps);
        const until = k + 1 < slides.length ? Math.round(slides[k + 1].start * fps) + FADE : durationInFrames;
        const frames = Math.max(1, until - from);
        return (
          <Sequence key={k} from={from} durationInFrames={frames} layout="none">
            <Slide slide={s} index={k} frames={frames} first={k === 0} />
          </Sequence>
        );
      })}
      {sfxUrl ? slides.slice(1).map((s, k) => (
        <Sequence key={`sfx${k}`} from={Math.max(0, Math.round(s.start * fps) - 8)} durationInFrames={24}>
          <Audio src={sfxUrl} volume={0.22} />
        </Sequence>
      )) : null}
      {watermark ? (
        <div style={{ position: 'absolute', top: 270, left: 70, fontFamily: FONT, fontWeight: 800, letterSpacing: 6, fontSize: 30, color: OFFWHITE, opacity: 0.85, textShadow: '0 2px 10px rgba(0,0,0,.6)' }}>
          <span style={{ color: AMBER }}>■</span> {watermark}
        </div>
      ) : null}
      {captions && lines.length ? <Captions lines={lines} /> : null}
      {audioUrl ? <Audio src={audioUrl} /> : null}
    </AbsoluteFill>
  );
}
