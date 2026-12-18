import {loadFont as loadReadex} from '@remotion/google-fonts/ReadexPro';
import {loadFont as loadMono} from '@remotion/google-fonts/IBMPlexMono';
import {Easing, interpolate} from 'remotion';

const readex = loadReadex('normal', {weights: ['500', '700'], subsets: ['arabic', 'latin']});
const mono = loadMono('normal', {weights: ['500', '600'], subsets: ['latin']});

// Rehla-style dark palette
export const C = {
  bg: '#141416',
  bgRaised: '#1e1e22',
  grid: 'rgba(255,255,255,0.06)',
  line: '#e9e9ee',
  muted: '#9a9aa6',
  yellow: '#f6c731',
  red: '#d93b3b',
  green: '#2fae66',
  blue: '#4a90e2',
  ink: '#141416',
};
export const F = {
  display: `${readex.fontFamily}, Tahoma, sans-serif`,
  mono: `${mono.fontFamily}, Consolas, monospace`,
};
export const FPS = 30;
export const W = 1920;
export const H = 1080;
export const sec = (s: number) => Math.round(s * FPS);

const EASE = Easing.bezier(0.22, 1, 0.36, 1);
/** 0 -> 1 between seconds a and a+d (relative to the scene), eased */
export const prog = (t: number, a: number, d = 0.6) =>
  interpolate(t, [a, a + d], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: EASE});
/** style for elements that fade up from blurred to sharp */
export const rise = (t: number, a: number, d = 0.6, dy = 24) => {
  const p = prog(t, a, d);
  return {opacity: p, transform: `translateY(${(1 - p) * dy}px)`, filter: `blur(${(1 - p) * 8}px)`};
};
