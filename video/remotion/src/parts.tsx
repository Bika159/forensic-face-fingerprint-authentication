import React from 'react';
import {Img, staticFile} from 'remotion';
import {C, F} from './theme';

export const Grid: React.FC<{t: number}> = ({t}) => (
  <div style={{position: 'absolute', inset: -80,
    backgroundImage: `linear-gradient(${C.grid} 1.5px, transparent 1.5px), linear-gradient(90deg, ${C.grid} 1.5px, transparent 1.5px)`,
    backgroundSize: '80px 80px', transform: `translate(${(t * 6) % 80}px, ${(t * 3) % 80}px)`}} />
);

export const Vignette: React.FC = () => (
  <div style={{position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at 50% 42%, rgba(0,0,0,0) 45%, rgba(0,0,0,0.7) 100%)'}} />
);

export const Chip: React.FC<{color?: string; ink?: string; size?: number; style?: React.CSSProperties; children: React.ReactNode}> =
  ({color = C.yellow, ink = C.ink, size = 34, style, children}) => (
    <div style={{display: 'inline-block', background: color, color: ink, fontFamily: F.display, fontWeight: 700, fontSize: size,
      padding: `${size * 0.18}px ${size * 0.5}px`, borderRadius: size * 0.28, lineHeight: 1.25, whiteSpace: 'nowrap', ...style}}>{children}</div>
  );

export const Label: React.FC<{size?: number; color?: string; mono?: boolean; style?: React.CSSProperties; children: React.ReactNode}> =
  ({size = 30, color = C.line, mono, style, children}) => (
    <div style={{fontFamily: mono ? F.mono : F.display, fontWeight: mono ? 600 : 700, fontSize: size, color, whiteSpace: 'nowrap', ...style}}>{children}</div>
  );

export const Frame: React.FC<{w: number; h: number; style?: React.CSSProperties; children?: React.ReactNode; border?: string}> =
  ({w, h, style, children, border = C.line}) => (
    <div style={{position: 'relative', width: w, height: h, borderRadius: 18, border: `3px solid ${border}`, overflow: 'hidden',
      background: C.bgRaised, boxShadow: '0 30px 60px rgba(0,0,0,0.45)', ...style}}>{children}</div>
  );

export const Pic: React.FC<{src: string; style?: React.CSSProperties; pixel?: boolean}> = ({src, style, pixel}) => (
  <Img src={staticFile('img/' + src)} style={{width: '100%', height: '100%', objectFit: 'cover', imageRendering: pixel ? 'pixelated' : 'auto', ...style}} />
);

export const Person: React.FC<{color: string; size?: number}> = ({color, size = 64}) => (
  <svg width={size} height={size} viewBox="0 0 64 64">
    <circle cx="32" cy="22" r="12" fill="none" stroke={color} strokeWidth="4" />
    <path d="M10 60 C10 42 54 42 54 60" fill="none" stroke={color} strokeWidth="4" strokeLinecap="round" />
  </svg>
);

export const Check: React.FC<{size?: number; color?: string}> = ({size = 60, color = '#fff'}) => (
  <svg width={size} height={size} viewBox="0 0 24 24"><path d="M4 12.5l5 5L20 6.5" fill="none" stroke={color} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
);
export const Cross: React.FC<{size?: number; color?: string}> = ({size = 60, color = '#fff'}) => (
  <svg width={size} height={size} viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke={color} strokeWidth="3.2" strokeLinecap="round" /></svg>
);

export const Center: React.FC<{children: React.ReactNode; y?: number}> = ({children, y = 440}) => (
  <div style={{position: 'absolute', left: 0, right: 0, top: y, transform: 'translateY(-50%)', display: 'flex', justifyContent: 'center', alignItems: 'center'}}>{children}</div>
);
