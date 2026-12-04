import React from 'react';
import { Composition, registerRoot } from 'remotion';
import { Short } from './Short.jsx';

// 1080x1920 vertical; the real length comes from the props the server sends.
function Root() {
  return (
    <Composition
      id="Short"
      component={Short}
      width={1080}
      height={1920}
      fps={30}
      durationInFrames={300}
      defaultProps={{ slides: [], words: [], fps: 30, durationInFrames: 300, captions: true }}
      calculateMetadata={({ props }) => ({ durationInFrames: Math.max(1, props.durationInFrames), fps: props.fps || 30 })}
    />
  );
}

registerRoot(Root);
