import React from 'react';
import {Composition} from 'remotion';
import {Main, TOTAL_FRAMES} from './Main';
import {FPS, W, H} from './theme';

export const RemotionRoot: React.FC = () => (
  <Composition id="ForensicExplainer" component={Main} durationInFrames={TOTAL_FRAMES} fps={FPS} width={W} height={H} />
);
